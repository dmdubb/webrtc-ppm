// server/api/billing/history.get.js
// GET /api/billing/history – Fetch billing events and deposit history.
import { requireAuth } from '~/server/utils/jwt'
import { useDb } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  const payload = requireAuth(event)
  const db = useDb()

  const events = db.prepare(`
    SELECT be.id, be.amount, be.balance, be.seconds, be.event_type, be.created_at
    FROM billing_events be
    WHERE be.user_id = ?
    ORDER BY be.created_at DESC
    LIMIT 100
  `).all(payload.userId)

  // Also include top-ups as synthetic events
  const topups = db.prepare(`
    SELECT id, amount_usd as amount, tx_hash, created_at
    FROM topups
    WHERE user_id = ? AND status = 'confirmed'
    ORDER BY created_at DESC
  `).all(payload.userId)

  const topupEvents = topups.map(t => ({
    id: `tu_${t.id}`,
    amount: t.amount,
    balance: 0,  // balance shown from billing_events
    seconds: 0,
    event_type: 'topup',
    created_at: t.created_at,
    tx_hash: t.tx_hash,
  }))

  const allEvents = [...events, ...topupEvents].sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  )

  const stats = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN event_type = 'meter' THEN amount ELSE 0 END), 0) as totalSpent
    FROM billing_events WHERE user_id = ?
  `).get(payload.userId)

  const depositStats = db.prepare(`
    SELECT COALESCE(SUM(amount_usd), 0) as totalDeposited
    FROM topups WHERE user_id = ? AND status = 'confirmed'
  `).get(payload.userId)

  return {
    events: allEvents,
    stats: {
      totalSpent: stats.totalSpent,
      totalDeposited: depositStats.totalDeposited,
    },
  }
})
