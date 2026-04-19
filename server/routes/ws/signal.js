// server/routes/ws/signal.js
// WebSocket signaling server — handles WebRTC negotiation + authoritative billing meter.
//
// Message protocol (client → server):
//   { type: 'auth',  token }
//   { type: 'join',  roomId }
//   { type: 'offer', sdp }
//   { type: 'answer', sdp }
//   { type: 'ice',   candidate }
//   { type: 'leave' }
//
// Message protocol (server → client):
//   { type: 'authenticated', user }
//   { type: 'room_joined',   roomId, role, iceServers }
//   { type: 'peer_joined' }
//   { type: 'peer_left' }
//   { type: 'offer',         sdp }
//   { type: 'answer',        sdp }
//   { type: 'ice',           candidate }
//   { type: 'session_started', sessionId }
//   { type: 'balance_update',  balance }
//   { type: 'balance_warning', balance, secondsRemaining }
//   { type: 'session_ended',   reason }
//   { type: 'error',           message }

import { verifyToken } from '~/server/utils/jwt'
import { useDb } from '~/server/utils/db'

// ── In-memory room registry ───────────────────────────────────────────────────
// rooms: Map<roomId, Room>
// Room {
//   id, hostPeer, callerPeer, sessionId, status,
//   meterInterval, startedAt, totalSeconds, ratePerMin
// }
const rooms = new Map()

// peers: Map<peerId, { peer, userId, role, roomId }>
const peers = new Map()

// ── Helpers ───────────────────────────────────────────────────────────────────

const send = (peer, data) => {
  try {
    peer.send(JSON.stringify(data))
  } catch { /* peer may have already closed */ }
}

const sendError = (peer, message) => send(peer, { type: 'error', message })

const getRuntimeCfg = () => useRuntimeConfig()

/**
 * Build ICE server config with short-lived TURN credentials.
 */
const buildIceServers = (userId) => {
  const cfg = getRuntimeCfg()
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ]

  if (cfg.public.turnUrl && cfg.public.turnUsername && cfg.turnCredential) {
    // HMAC-based short-lived TURN credentials (RFC 8489 §9.2)
    // username = timestamp:userId, credential = HMAC-SHA1(secret, username)
    const expiry = Math.floor(Date.now() / 1000) + 3600 // 1 hour
    const turnUsername = `${expiry}:${userId}`
    iceServers.push({
      urls: cfg.public.turnUrl,
      username: turnUsername,
      credential: cfg.turnCredential, // in prod: HMAC-SHA1(turnSecret, turnUsername)
    })
  }

  return iceServers
}

/**
 * Start the authoritative billing meter for a room.
 * Debits caller's wallet every meterIntervalSeconds.
 * Ends the session if balance runs dry.
 */
const startMeter = (roomId) => {
  const room = rooms.get(roomId)
  if (!room || room.meterInterval) return

  const db = useDb()
  const cfg = getRuntimeCfg()
  const intervalSecs = cfg.meterIntervalSeconds || 10
  const ratePerSec = room.ratePerMin / 60

  room.startedAt = new Date().toISOString()
  room.status = 'active'

  // Mark session active in DB
  db.prepare(`
    UPDATE sessions SET status = 'active', started_at = ? WHERE id = ?
  `).run(room.startedAt, room.sessionId)

  // Notify both peers
  if (room.hostPeer) send(room.hostPeer, { type: 'session_started', sessionId: room.sessionId })
  if (room.callerPeer) send(room.callerPeer, { type: 'session_started', sessionId: room.sessionId })

  room.meterInterval = setInterval(() => {
    const currentRoom = rooms.get(roomId)
    if (!currentRoom || currentRoom.status !== 'active') return

    const caller = peers.get(currentRoom.callerPeer?.id)
    if (!caller) return

    const chargeAmount = parseFloat((ratePerSec * intervalSecs).toFixed(6))

    // Atomic wallet debit — only debit if sufficient balance
    const debitResult = db.prepare(`
      UPDATE users SET wallet = wallet - ?, updated_at = datetime('now')
      WHERE id = ? AND wallet >= ?
    `).run(chargeAmount, caller.userId, chargeAmount)

    if (debitResult.changes === 0) {
      // Insufficient funds — end session
      endSession(roomId, 'insufficient_funds')
      return
    }

    // Get new balance
    const { wallet: newBalance } = db.prepare('SELECT wallet FROM users WHERE id = ?')
      .get(caller.userId)

    currentRoom.totalSeconds += intervalSecs

    // Record billing event
    db.prepare(`
      INSERT INTO billing_events (session_id, user_id, amount, balance, seconds, event_type)
      VALUES (?, ?, ?, ?, ?, 'meter')
    `).run(currentRoom.sessionId, caller.userId, chargeAmount, newBalance, intervalSecs)

    // Update session totals
    db.prepare(`
      UPDATE sessions
      SET total_seconds = total_seconds + ?,
          total_charged = total_charged + ?
      WHERE id = ?
    `).run(intervalSecs, chargeAmount, currentRoom.sessionId)

    // Send balance update to caller
    if (currentRoom.callerPeer) {
      send(currentRoom.callerPeer, { type: 'balance_update', balance: newBalance })

      // Warn when < 60 seconds of funds remain
      const secondsRemaining = Math.floor(newBalance / ratePerSec)
      if (secondsRemaining <= 60 && secondsRemaining > 0) {
        send(currentRoom.callerPeer, {
          type: 'balance_warning',
          balance: newBalance,
          secondsRemaining,
        })
      }
    }
  }, intervalSecs * 1000)
}

/**
 * Stop the billing meter and finalize the session record.
 */
const endSession = (roomId, reason = 'normal') => {
  const room = rooms.get(roomId)
  if (!room) return

  // Stop meter
  if (room.meterInterval) {
    clearInterval(room.meterInterval)
    room.meterInterval = null
  }

  room.status = 'ended'

  // Finalize DB record
  if (room.sessionId) {
    const db = useDb()
    db.prepare(`
      UPDATE sessions
      SET status = 'ended', ended_at = datetime('now')
      WHERE id = ?
    `).run(room.sessionId)
  }

  // Notify both peers
  const payload = { type: 'session_ended', reason }
  if (room.hostPeer) send(room.hostPeer, payload)
  if (room.callerPeer) send(room.callerPeer, payload)

  rooms.delete(roomId)
}

// ── WebSocket handler ─────────────────────────────────────────────────────────

export default defineWebSocketHandler({
  /**
   * New connection opened.
   */
  open(peer) {
    // Peer starts unauthenticated; wait for 'auth' message.
  },

  /**
   * Incoming message from a peer.
   */
  async message(peer, message) {
    let data
    try {
      data = JSON.parse(message.text())
    } catch {
      return sendError(peer, 'Invalid JSON')
    }

    const peerMeta = peers.get(peer.id)

    // ── auth ──────────────────────────────────────────────────────────────────
    if (data.type === 'auth') {
      if (!data.token) return sendError(peer, 'Token required')

      let payload
      try {
        payload = verifyToken(data.token)
      } catch {
        return sendError(peer, 'Invalid or expired token')
      }

      const db = useDb()
      const user = db.prepare('SELECT id, name, email, role, wallet FROM users WHERE id = ?')
        .get(payload.userId)
      if (!user) return sendError(peer, 'User not found')

      peers.set(peer.id, { peer, userId: user.id, role: user.role, roomId: null })
      send(peer, { type: 'authenticated', user: { id: user.id, name: user.name, role: user.role } })
      return
    }

    // All other messages require authentication
    if (!peerMeta) return sendError(peer, 'Not authenticated')

    // ── join ──────────────────────────────────────────────────────────────────
    if (data.type === 'join') {
      const roomId = data.roomId?.trim()
      if (!roomId) return sendError(peer, 'roomId required')

      const db = useDb()
      const cfg = getRuntimeCfg()
      let room = rooms.get(roomId)
      let assignedRole

      if (!room) {
        // First to join → becomes host, creates room + DB session
        const result = db.prepare(`
          INSERT INTO sessions (room_id, host_id, status, rate_per_min)
          VALUES (?, ?, 'waiting', ?)
        `).run(roomId, peerMeta.userId, cfg.public.ratePerMinute)

        room = {
          id: roomId,
          hostPeer: peer,
          callerPeer: null,
          sessionId: result.lastInsertRowid,
          status: 'waiting',
          meterInterval: null,
          startedAt: null,
          totalSeconds: 0,
          ratePerMin: cfg.public.ratePerMinute,
        }
        rooms.set(roomId, room)
        assignedRole = 'host'
      } else {
        // Second to join → caller
        if (room.callerPeer) return sendError(peer, 'Room is full')
        if (room.status === 'ended') return sendError(peer, 'Session already ended')

        // Check caller has sufficient balance for at least 1 minute
        const user = db.prepare('SELECT wallet FROM users WHERE id = ?').get(peerMeta.userId)
        if (user.wallet < cfg.public.ratePerMinute) {
          return sendError(peer, `Insufficient balance. Minimum $${cfg.public.ratePerMinute.toFixed(2)} required.`)
        }

        room.callerPeer = peer
        db.prepare('UPDATE sessions SET caller_id = ? WHERE id = ?')
          .run(peerMeta.userId, room.sessionId)
        assignedRole = 'caller'
      }

      peerMeta.role = assignedRole
      peerMeta.roomId = roomId

      const iceServers = buildIceServers(peerMeta.userId)
      send(peer, { type: 'room_joined', roomId, role: assignedRole, iceServers })

      // If both peers present, notify each other and start meter
      if (room.hostPeer && room.callerPeer) {
        send(room.hostPeer, { type: 'peer_joined', role: 'caller' })
        send(room.callerPeer, { type: 'peer_joined', role: 'host' })
        startMeter(roomId)
      }
      return
    }

    // ── offer / answer / ice — forward to the other peer ─────────────────────
    if (['offer', 'answer', 'ice'].includes(data.type)) {
      if (!peerMeta.roomId) return sendError(peer, 'Not in a room')
      const room = rooms.get(peerMeta.roomId)
      if (!room) return sendError(peer, 'Room not found')

      const targetPeer = peerMeta.role === 'host' ? room.callerPeer : room.hostPeer
      if (!targetPeer) return sendError(peer, 'Peer not connected yet')

      send(targetPeer, data)
      return
    }

    // ── leave ─────────────────────────────────────────────────────────────────
    if (data.type === 'leave') {
      handleDisconnect(peer)
      return
    }

    sendError(peer, `Unknown message type: ${data.type}`)
  },

  /**
   * Peer disconnected — clean up room and stop billing.
   */
  close(peer) {
    handleDisconnect(peer)
  },

  error(peer, error) {
    console.error(`[signal] WebSocket error for peer ${peer.id}:`, error)
    handleDisconnect(peer)
  },
})

/**
 * Shared cleanup logic for leave/close/error.
 */
const handleDisconnect = (peer) => {
  const peerMeta = peers.get(peer.id)
  if (!peerMeta) return

  const { roomId, role } = peerMeta
  peers.delete(peer.id)

  if (!roomId) return
  const room = rooms.get(roomId)
  if (!room) return

  const reason = role === 'host' ? 'host_left' : 'caller_left'

  if (room.status === 'active') {
    endSession(roomId, reason)
  } else {
    // Session hadn't started yet — just notify and clean up
    const otherPeer = role === 'host' ? room.callerPeer : room.hostPeer
    if (otherPeer) send(otherPeer, { type: 'peer_left', role })
    rooms.delete(roomId)
  }
}
