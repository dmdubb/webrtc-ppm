// server/api/auth/me.get.js
// GET /api/auth/me – Return current user from JWT.
import { requireAuth } from '~/server/utils/jwt'
import { useDb } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  const payload = requireAuth(event)
  const db = useDb()
  const user = db.prepare('SELECT id, name, email, role, wallet FROM users WHERE id = ?')
    .get(payload.userId)

  if (!user) throw createError({ statusCode: 404, message: 'User not found' })

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    walletBalance: user.wallet,
  }
})
