// server/utils/escrow.js
// Server-side ethers.js helper for reading/writing the escrow contract.
import { ethers } from 'ethers'
import { ESCROW_ABI } from '~/contracts/PeerCallEscrowABI.js'

let _provider = null
let _operatorWallet = null

export const getEscrowProvider = () => {
  if (_provider) return _provider
  const cfg = useRuntimeConfig()
  _provider = new ethers.JsonRpcProvider(cfg.ethRpcUrl)
  return _provider
}

export const getOperatorWallet = () => {
  if (_operatorWallet) return _operatorWallet
  const cfg = useRuntimeConfig()
  if (!cfg.serverWalletPrivateKey || cfg.serverWalletPrivateKey === '0xYOUR_SERVER_PRIVATE_KEY_HERE') {
    throw new Error('Server wallet private key not configured')
  }
  _operatorWallet = new ethers.Wallet(cfg.serverWalletPrivateKey, getEscrowProvider())
  return _operatorWallet
}

export const getEscrowContract = (withSigner = false) => {
  const cfg = useRuntimeConfig()
  const runner = withSigner ? getOperatorWallet() : getEscrowProvider()
  return new ethers.Contract(cfg.public.escrowContractAddress, ESCROW_ABI, runner)
}

/**
 * Verify that a transaction hash is a valid Deposited event for the given user/amount.
 */
export const verifyDepositTx = async (txHash, expectedUser, expectedAmountWei) => {
  const provider = getEscrowProvider()
  const receipt = await provider.getTransactionReceipt(txHash)

  if (!receipt || receipt.status !== 1) {
    throw new Error('Transaction not found or reverted')
  }

  const contract = getEscrowContract(false)
  const depositedTopic = contract.interface.getEvent('Deposited').topicHash

  const log = receipt.logs.find(l =>
    l.topics[0] === depositedTopic &&
    l.address.toLowerCase() === contract.target.toLowerCase()
  )

  if (!log) throw new Error('No Deposited event found in transaction')

  const decoded = contract.interface.decodeEventLog('Deposited', log.data, log.topics)
  const logUser = decoded.user.toLowerCase()
  const logAmount = decoded.amount

  if (logUser !== expectedUser.toLowerCase()) {
    throw new Error(`Deposit user mismatch: expected ${expectedUser}, got ${logUser}`)
  }
  if (logAmount < BigInt(expectedAmountWei)) {
    throw new Error(`Deposit amount too low: expected ${expectedAmountWei}, got ${logAmount}`)
  }

  return { user: decoded.user, amount: logAmount, timestamp: decoded.timestamp }
}
