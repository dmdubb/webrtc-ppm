// server/utils/jwt.js
// JWT sign/verify helpers.
import jwt from 'jsonwebtoken'

export const signToken = (payload) => {
  const { authSecret } = useRuntimeConfig()
  return jwt.sign(payload, authSecret, { expiresIn: '7d' })
}

export const verifyToken = (token) => {
  const { authSecret } = useRuntimeConfig()
  return jwt.verify(token, authSecret)
}

/**
 * Extract and verify the Bearer token from a request event.
 * Throws H3 401 error if invalid or missing.
 */
export const requireAuth = (event) => {
  const authHeader = getRequestHeader(event, 'authorization') || ''
  const token = authHeader.replace(/^Bearer\s+/i, '').trim()
  if (!token) throw createError({ statusCode: 401, message: 'Authentication required' })
  try {
    return verifyToken(token)
  } catch {
    throw createError({ statusCode: 401, message: 'Invalid or expired token' })
  }
}
