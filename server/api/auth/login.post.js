// server/api/auth/login.post.js
// POST /api/auth/login – Authenticate with email + password.
import bcrypt from 'bcryptjs'
import { useDb } from '~/server/utils/db'
import { signToken } from '~/server/utils/jwt'

export default defineEventHandler(async (event) => {
  const { email, password } = await readBody(event)

  if (!email?.trim() || !password) {
    throw createError({ statusCode: 400, message: 'Email and password are required' })
  }

  const db = useDb()
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase())

  if (!user) {
    throw createError({ statusCode: 401, message: 'Invalid email or password' })
  }

  const passwordMatch = await bcrypt.compare(password, user.password)
  if (!passwordMatch) {
    throw createError({ statusCode: 401, message: 'Invalid email or password' })
  }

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
