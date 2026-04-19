// composables/useEscrow.js
// Interacts with the PeerCallEscrow smart contract from the browser.

import { ethers } from 'ethers'
import { ESCROW_ABI } from '~/contracts/PeerCallEscrowABI.js'

export const useEscrow = (wallet) => {
  const config = useRuntimeConfig()
  const authStore = useAuthStore()
  const snackbar = useSnackbarStore()

  const contractAddress = config.public.escrowContractAddress
  const ethUsdPrice = config.public.ethUsdPrice

  // ── State ──────────────────────────────────────────────────────────────────
  const onChainBalance = ref(null)   // BigInt wei locked in contract for this address
  const isDepositing = ref(false)
  const isWithdrawing = ref(false)
  const lastTxHash = ref(null)

  // ── Helpers ────────────────────────────────────────────────────────────────

  /**
   * Convert USD amount to ETH wei using the configured ETH/USD price.
   */
  const usdToWei = (usd) => {
    const eth = usd / ethUsdPrice
    return ethers.parseEther(eth.toFixed(18))
  }

  /**
   * Convert ETH wei to USD display string.
   */
  const weiToUsd = (wei) => {
    const eth = parseFloat(ethers.formatEther(wei))
    return (eth * ethUsdPrice).toFixed(2)
  }

  const _getContract = (withSigner = false) => {
    const runner = withSigner ? wallet.getSigner() : wallet.getReadProvider()
    return new ethers.Contract(contractAddress, ESCROW_ABI, runner)
  }

  // ── On-chain balance ───────────────────────────────────────────────────────

  /**
   * Fetch how much ETH is currently locked in the escrow for the connected wallet.
   */
  const fetchOnChainBalance = async () => {
    if (!wallet.address.value) return
    try {
      const contract = _getContract(false)
      const bal = await contract.escrowBalance(wallet.address.value)
      onChainBalance.value = bal
    } catch (err) {
      console.error('[escrow] fetchOnChainBalance:', err)
    }
  }

  // ── Deposit ────────────────────────────────────────────────────────────────

  /**
   * Deposit ETH into the escrow contract.
   * @param {number} usdAmount  The USD-equivalent amount to deposit.
   */
  const deposit = async (usdAmount) => {
    if (!wallet.isConnected.value) throw new Error('Wallet not connected')
    if (!wallet.isOnCorrectChain.value) {
      await wallet.switchToTargetChain()
    }

    isDepositing.value = true
    lastTxHash.value = null

    try {
      const wei = usdToWei(usdAmount)
      const contract = _getContract(true)

      const tx = await contract.deposit({ value: wei })
      lastTxHash.value = tx.hash

      snackbar.info(`Transaction submitted… ${shortHash(tx.hash)}`, { timeout: 8000 })

      const receipt = await tx.wait(1) // wait 1 confirmation

      if (receipt.status !== 1) throw new Error('Transaction reverted')

      // Notify server to credit off-chain balance
      await $fetch('/api/billing/confirm-deposit', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authStore.token}` },
        body: {
          txHash: tx.hash,
          walletAddress: wallet.address.value,
          amountWei: wei.toString(),
          usdAmount,
        },
      })

      await Promise.all([fetchOnChainBalance(), wallet.refreshBalance()])
      snackbar.success(`Deposited $${usdAmount.toFixed(2)} successfully!`)

      return tx.hash
    } catch (err) {
      const msg = err?.reason || err?.message || 'Deposit failed'
      snackbar.error(msg)
      throw err
    } finally {
      isDepositing.value = false
    }
  }

  // ── Withdraw ───────────────────────────────────────────────────────────────

  /**
   * Request a withdrawal of remaining off-chain balance.
   * Server calls operatorWithdraw() on the contract and sends ETH back to user.
   */
  const requestWithdraw = async () => {
    isWithdrawing.value = true
    try {
      const result = await $fetch('/api/billing/withdraw', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authStore.token}` },
        body: { walletAddress: wallet.address.value },
      })
      await Promise.all([fetchOnChainBalance(), wallet.refreshBalance()])
      snackbar.success(`Withdrawal of $${result.usdAmount} submitted — ${shortHash(result.txHash)}`)
      return result
    } catch (err) {
      snackbar.error(err.data?.message || 'Withdrawal failed')
      throw err
    } finally {
      isWithdrawing.value = false
    }
  }

  // ── Formatters ─────────────────────────────────────────────────────────────
  const onChainBalanceUsd = computed(() => {
    if (onChainBalance.value === null) return '—'
    return `$${weiToUsd(onChainBalance.value)}`
  })

  const onChainBalanceEth = computed(() => {
    if (onChainBalance.value === null) return '—'
    return `${parseFloat(ethers.formatEther(onChainBalance.value)).toFixed(5)} ETH`
  })

  const shortHash = (hash) => `${hash.slice(0, 10)}…`

  // Auto-fetch when wallet connects
  watch(() => wallet.address.value, (addr) => {
    if (addr) fetchOnChainBalance()
  }, { immediate: true })

  return {
    onChainBalance,
    onChainBalanceUsd,
    onChainBalanceEth,
    isDepositing,
    isWithdrawing,
    lastTxHash,
    usdToWei,
    weiToUsd,
    deposit,
    requestWithdraw,
    fetchOnChainBalance,
  }
}
