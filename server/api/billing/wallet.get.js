// server/api/billing/wallet.get.js
// GET /api/billing/wallet – Return authenticated user's wallet balance.
import { requireAuth } from '~/server/utils/jwt'
import { useDb } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  const payload = requireAuth(event)
  const db = useDb()
  const user = db.prepare('SELECT wallet FROM users WHERE id = ?').get(payload.userId)
  if (!user) throw createError({ statusCode: 404, message: 'User not found' })
  return { balance: user.wallet }
})
