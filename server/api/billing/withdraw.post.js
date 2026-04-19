// server/api/billing/withdraw.post.js
// POST /api/billing/withdraw
// User requests withdrawal of their remaining off-chain balance.
// Server calls operatorWithdraw() on the escrow contract.
import { requireAuth } from '~/server/utils/jwt'
import { useDb } from '~/server/utils/db'
import { getEscrowContract } from '~/server/utils/escrow'
import { ethers } from 'ethers'

export default defineEventHandler(async (event) => {
  const payload = requireAuth(event)
  const { walletAddress } = await readBody(event)

  if (!walletAddress) {
    throw createError({ statusCode: 400, message: 'walletAddress required' })
  }

  const db = useDb()
  const cfg = useRuntimeConfig()

  const user = db.prepare('SELECT wallet, id FROM users WHERE id = ?').get(payload.userId)
  if (!user) throw createError({ statusCode: 404, message: 'User not found' })

  if (user.wallet <= 0) {
    throw createError({ statusCode: 400, message: 'No balance to withdraw' })
  }

  // Convert USD balance back to wei
  const ethAmount = user.wallet / cfg.public.ethUsdPrice
  const weiAmount = ethers.parseEther(ethAmount.toFixed(18))

  // ── Call contract ─────────────────────────────────────────────────────────
  let tx
  try {
    const contract = getEscrowContract(true) // with operator signer
    tx = await contract.operatorWithdraw(walletAddress, weiAmount)
    await tx.wait(1)
  } catch (err) {
    throw createError({ statusCode: 500, message: `Contract call failed: ${err.message}` })
  }

  // ── Zero out off-chain balance ────────────────────────────────────────────
  db.prepare(`
    INSERT INTO billing_events (session_id, user_id, amount, balance, seconds, event_type)
    VALUES (NULL, ?, ?, 0, 0, 'withdrawal')
  `).run(payload.userId, user.wallet)

  db.prepare(`
    UPDATE users SET wallet = 0, updated_at = datetime('now') WHERE id = ?
  `).run(payload.userId)

  return {
    txHash: tx.hash,
    usdAmount: user.wallet.toFixed(2),
    ethAmount: ethAmount.toFixed(6),
    explorerUrl: `${cfg.public.ethExplorer}/tx/${tx.hash}`,
  }
})
