// server/utils/turn.js
// Generates RFC 8489-compliant short-lived TURN credentials using HMAC-SHA1.
//
// How it works:
//   username = "<expiry_timestamp>:<userId>"
//   credential = Base64( HMAC-SHA1( turnSecret, username ) )
//
// coturn verifies these automatically when `use-auth-secret` + `static-auth-secret`
// are configured. Credentials expire at <expiry_timestamp> (unix seconds).

import { createHmac } from 'crypto'

/**
 * Generate a time-limited TURN credential pair for a user.
 *
 * @param {string|number} userId   - Used as the credential identity suffix.
 * @param {number}        ttl      - Credential lifetime in seconds (default: 3600).
 * @returns {{ username: string, credential: string, ttl: number }}
 */
export const generateTurnCredentials = (userId, ttl = 3600) => {
  const cfg = useRuntimeConfig()
  const secret = cfg.turnSecret

  if (!secret || secret === 'REPLACE_WITH_STRONG_RANDOM_SECRET') {
    // In dev without a real secret, return open credentials so local testing works
    return {
      username: `dev:${userId}`,
      credential: 'dev-credential',
      ttl,
    }
  }

  const expiry = Math.floor(Date.now() / 1000) + ttl
  const username = `${expiry}:${userId}`
  const credential = createHmac('sha1', secret)
    .update(username)
    .digest('base64')

  return { username, credential, ttl }
}

/**
 * Build the full ICE server array for an RTCPeerConnection config.
 * Includes STUN fallbacks and a credentialed TURN entry.
 *
 * @param {string|number} userId
 * @returns {Array}
 */
export const buildIceServers = (userId) => {
  const cfg = useRuntimeConfig()
  const { username, credential } = generateTurnCredentials(userId)

  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ]

  const turnUrl = cfg.public.turnUrl
  if (turnUrl && !turnUrl.startsWith('turn:localhost') || process.env.NODE_ENV !== 'production') {
    // TURN over UDP (fastest)
    iceServers.push({
      urls: turnUrl,
      username,
      credential,
    })

    // TURN over TCP (firewall fallback)
    const turnTcp = turnUrl.replace(/^turns?:/, 'turn:').replace(/(\?.*)?$/, '?transport=tcp')
    iceServers.push({
      urls: turnTcp,
      username,
      credential,
    })

    // TURN over TLS (most restrictive firewall fallback)
    if (turnUrl.startsWith('turn:')) {
      const turnsTls = turnUrl.replace('turn:', 'turns:')
      iceServers.push({
        urls: turnsTls,
        username,
        credential,
      })
    }
  }

  return iceServers
}
