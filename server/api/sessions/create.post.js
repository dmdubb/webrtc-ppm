// server/api/sessions/create.post.js
// POST /api/sessions/create – Pre-create a named room (host flow).
import { requireAuth } from '~/server/utils/jwt'
import { randomUUID } from 'crypto'

export default defineEventHandler(async (event) => {
  const payload = requireAuth(event)
  // Room ID is just returned to the client — the session record is created
  // in the signaling server when the host actually connects via WebSocket.
  const roomId = randomUUID().replace(/-/g, '').slice(0, 12)
  return { roomId }
})
