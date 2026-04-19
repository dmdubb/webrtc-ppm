// composables/useEthWallet.js
// Manages MetaMask / EIP-1193 wallet connection, network switching, and signing.

import { ethers } from 'ethers'

export const useEthWallet = () => {
  const config = useRuntimeConfig()

  // ── State ──────────────────────────────────────────────────────────────────
  const isConnected = ref(false)
  const address = ref(null)       // checksummed wallet address
  const chainId = ref(null)
  const balance = ref(null)       // native ETH balance (BigInt wei)
  const isOnCorrectChain = ref(false)
  const isConnecting = ref(false)
  const error = ref(null)

  // ── Internal ───────────────────────────────────────────────────────────────
  let provider = null
  let signer = null

  const targetChainId = config.public.ethChainId  // e.g. 84532 for Base Sepolia

  // ── Helpers ────────────────────────────────────────────────────────────────
  const _updateChainStatus = (id) => {
    chainId.value = id
    isOnCorrectChain.value = id === targetChainId
  }

  const _refreshBalance = async () => {
    if (!provider || !address.value) return
    balance.value = await provider.getBalance(address.value)
  }

  // ── Public actions ─────────────────────────────────────────────────────────

  /**
   * Connect MetaMask (or any EIP-1193 provider).
   */
  const connect = async () => {
    if (!window.ethereum) {
      error.value = 'No Ethereum wallet found. Please install MetaMask.'
      return
    }

    isConnecting.value = true
    error.value = null

    try {
      provider = new ethers.BrowserProvider(window.ethereum)
      const accounts = await provider.send('eth_requestAccounts', [])
      if (!accounts.length) throw new Error('No accounts returned')

      signer = await provider.getSigner()
      address.value = await signer.getAddress()
      isConnected.value = true

      const network = await provider.getNetwork()
      _updateChainStatus(Number(network.chainId))

      await _refreshBalance()

      // Listen for account / chain changes
      window.ethereum.on('accountsChanged', _onAccountsChanged)
      window.ethereum.on('chainChanged', _onChainChanged)
    } catch (err) {
      error.value = err.message || 'Connection failed'
    } finally {
      isConnecting.value = false
    }
  }

  /**
   * Disconnect (clears local state; MetaMask doesn't have a programmatic disconnect).
   */
  const disconnect = () => {
    provider = null
    signer = null
    isConnected.value = false
    address.value = null
    chainId.value = null
    balance.value = null
    isOnCorrectChain.value = false
    window.ethereum?.removeListener('accountsChanged', _onAccountsChanged)
    window.ethereum?.removeListener('chainChanged', _onChainChanged)
  }

  /**
   * Ask MetaMask to switch to the target chain (Base Sepolia or Base Mainnet).
   */
  const switchToTargetChain = async () => {
    if (!window.ethereum) return
    const chainHex = `0x${targetChainId.toString(16)}`
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: chainHex }],
      })
    } catch (err) {
      // Chain not yet added to MetaMask — add it
      if (err.code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: chainHex,
            chainName: config.public.ethNetworkName,
            rpcUrls: [
              targetChainId === 84532
                ? 'https://sepolia.base.org'
                : 'https://mainnet.base.org'
            ],
            blockExplorerUrls: [config.public.ethExplorer],
            nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
          }],
        })
      } else {
        throw err
      }
    }
  }

  /**
   * Returns a connected ethers.js Signer (throws if not connected).
   */
  const getSigner = () => {
    if (!signer) throw new Error('Wallet not connected')
    return signer
  }

  /**
   * Returns a read-only provider (no wallet required).
   */
  const getReadProvider = () => {
    const rpcUrl = targetChainId === 84532
      ? 'https://sepolia.base.org'
      : 'https://mainnet.base.org'
    return new ethers.JsonRpcProvider(rpcUrl)
  }

  // ── Event handlers ─────────────────────────────────────────────────────────

  const _onAccountsChanged = async (accounts) => {
    if (!accounts.length) {
      disconnect()
      return
    }
    signer = await provider.getSigner()
    address.value = await signer.getAddress()
    await _refreshBalance()
  }

  const _onChainChanged = (chainIdHex) => {
    _updateChainStatus(parseInt(chainIdHex, 16))
  }

  // ── Auto-reconnect on page load ────────────────────────────────────────────
  onMounted(async () => {
    if (!window.ethereum) return
    const accounts = await window.ethereum.request({ method: 'eth_accounts' })
    if (accounts.length) await connect()
  })

  onUnmounted(() => {
    window.ethereum?.removeListener('accountsChanged', _onAccountsChanged)
    window.ethereum?.removeListener('chainChanged', _onChainChanged)
  })

  // ── Formatters ─────────────────────────────────────────────────────────────
  const formattedBalance = computed(() => {
    if (balance.value === null) return '—'
    return parseFloat(ethers.formatEther(balance.value)).toFixed(5)
  })

  const shortAddress = computed(() => {
    if (!address.value) return null
    return `${address.value.slice(0, 6)}…${address.value.slice(-4)}`
  })

  return {
    isConnected,
    isConnecting,
    isOnCorrectChain,
    address,
    shortAddress,
    chainId,
    balance,
    formattedBalance,
    error,
    connect,
    disconnect,
    switchToTargetChain,
    getSigner,
    getReadProvider,
    refreshBalance: _refreshBalance,
  }
}
