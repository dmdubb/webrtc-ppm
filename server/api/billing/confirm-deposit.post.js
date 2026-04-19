// server/api/billing/confirm-deposit.post.js
// POST /api/billing/confirm-deposit
// Called by the client after an on-chain deposit tx is confirmed.
// Verifies the tx on-chain then credits the user's off-chain USD balance.
import { requireAuth } from '~/server/utils/jwt'
import { useDb } from '~/server/utils/db'
import { verifyDepositTx } from '~/server/utils/escrow'
import { ethers } from 'ethers'

export default defineEventHandler(async (event) => {
  const payload = requireAuth(event)
  const { txHash, walletAddress, amountWei, usdAmount } = await readBody(event)

  if (!txHash || !walletAddress || !amountWei || !usdAmount) {
    throw createError({ statusCode: 400, message: 'txHash, walletAddress, amountWei and usdAmount required' })
  }

  const db = useDb()
  const cfg = useRuntimeConfig()

  // ── Idempotency: reject duplicate tx hashes ───────────────────────────────
  const existing = db.prepare('SELECT id FROM topups WHERE tx_hash = ?').get(txHash)
  if (existing) {
    throw createError({ statusCode: 409, message: 'Transaction already processed' })
  }

  // ── Verify on-chain ───────────────────────────────────────────────────────
  let verified
  try {
    verified = await verifyDepositTx(txHash, walletAddress, amountWei)
  } catch (err) {
    throw createError({ statusCode: 422, message: `On-chain verification failed: ${err.message}` })
  }

  // Convert wei → ETH → USD using server-side rate
  const ethAmount = parseFloat(ethers.formatEther(verified.amount))
  const creditUsd = ethAmount * cfg.public.ethUsdPrice
  const roundedUsd = parseFloat(creditUsd.toFixed(2))

  // ── Credit wallet and record top-up ──────────────────────────────────────
  const topupResult = db.prepare(`
    INSERT INTO topups (user_id, amount_usd, amount_eth, amount_wei, tx_hash, wallet_address, status)
    VALUES (?, ?, ?, ?, ?, ?, 'confirmed')
  `).run(payload.userId, roundedUsd, ethAmount, amountWei, txHash, walletAddress.toLowerCase())

  db.prepare(`
    UPDATE users SET wallet = wallet + ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(roundedUsd, payload.userId)

  const { wallet } = db.prepare('SELECT wallet FROM users WHERE id = ?').get(payload.userId)

  return {
    credited: roundedUsd,
    newBalance: wallet,
    txHash,
    ethAmount,
  }
})
