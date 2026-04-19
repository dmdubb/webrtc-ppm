// server/api/user/dashboard.get.js
// GET /api/user/dashboard – Summary stats and recent sessions.
import { requireAuth } from '~/server/utils/jwt'
import { useDb } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  const payload = requireAuth(event)
  const db = useDb()

  const stats = db.prepare(`
    SELECT
      COUNT(*) as totalSessions,
      COALESCE(SUM(total_charged), 0) as totalSpent
    FROM sessions
    WHERE caller_id = ? OR host_id = ?
  `).get(payload.userId, payload.userId)

  const recentSessions = db.prepare(`
    SELECT id, room_id, status, total_seconds, total_charged, started_at, ended_at
    FROM sessions
    WHERE caller_id = ? OR host_id = ?
    ORDER BY created_at DESC
    LIMIT 10
  `).all(payload.userId, payload.userId)

  return { stats, recentSessions }
})
