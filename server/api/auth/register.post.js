// server/api/auth/register.post.js
// POST /api/auth/register – Create a new user account.
import bcrypt from 'bcryptjs'
import { useDb } from '~/server/utils/db'
import { signToken } from '~/server/utils/jwt'

export default defineEventHandler(async (event) => {
  const { name, email, password } = await readBody(event)

  // ── Validation ────────────────────────────────────────────────────────────
  if (!name?.trim() || !email?.trim() || !password) {
    throw createError({ statusCode: 400, message: 'Name, email and password are required' })
  }
  if (password.length < 8) {
    throw createError({ statusCode: 400, message: 'Password must be at least 8 characters' })
  }
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRe.test(email)) {
    throw createError({ statusCode: 400, message: 'Invalid email address' })
  }

  const db = useDb()

  // ── Duplicate check ───────────────────────────────────────────────────────
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase())
  if (existing) {
    throw createError({ statusCode: 409, message: 'An account with this email already exists' })
  }

  // ── Create user ───────────────────────────────────────────────────────────
  const hash = await bcrypt.hash(password, 12)
  const result = db.prepare(`
    INSERT INTO users (name, email, password, role, wallet)
    VALUES (?, ?, ?, 'caller', 0.00)
  `).run(name.trim(), email.toLowerCase(), hash)

  const user = db.prepare('SELECT id, name, email, role, wallet FROM users WHERE id = ?')
    .get(result.lastInsertRowid)

  const token = signToken({ userId: user.id, email: user.email, role: user.role })

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      walletBalance: user.wallet,
    },
  }
})
