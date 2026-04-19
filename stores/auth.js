// stores/auth.js
import { defineStore } from 'pinia'

export const useAuthStore = defineStore('auth', () => {
  // ── State ──────────────────────────────────────────────────────────────────
  const user = ref(null)
  const token = ref(null)
  const walletBalance = ref(0)

  // ── Getters ────────────────────────────────────────────────────────────────
  const isAuthenticated = computed(() => !!token.value && !!user.value)

  const userInitials = computed(() => {
    if (!user.value?.name) return '?'
    return user.value.name
      .split(' ')
      .slice(0, 2)
      .map(n => n[0].toUpperCase())
      .join('')
  })

  // ── Actions ────────────────────────────────────────────────────────────────

  /**
   * Restore session from localStorage on page load.
   */
  const restoreSession = () => {
    if (!import.meta.client) return
    const stored = localStorage.getItem('peercall_token')
    const storedUser = localStorage.getItem('peercall_user')
    if (stored && storedUser) {
      token.value = stored
      try {
        user.value = JSON.parse(storedUser)
        walletBalance.value = user.value.walletBalance ?? 0
      } catch {
        clearSession()
      }
    }
  }

  /**
   * Store session after successful login/register.
   */
  const setSession = (authData) => {
    token.value = authData.token
    user.value = authData.user
    walletBalance.value = authData.user.walletBalance ?? 0
    if (import.meta.client) {
      localStorage.setItem('peercall_token', authData.token)
      localStorage.setItem('peercall_user', JSON.stringify(authData.user))
    }
  }

  /**
   * Clear session data.
   */
  const clearSession = () => {
    token.value = null
    user.value = null
    walletBalance.value = 0
    if (import.meta.client) {
      localStorage.removeItem('peercall_token')
      localStorage.removeItem('peercall_user')
    }
  }

  /**
   * Register a new user.
   */
  const register = async (name, email, password) => {
    const data = await $fetch('/api/auth/register', {
      method: 'POST',
      body: { name, email, password },
    })
    setSession(data)
    return data
  }

  /**
   * Login with email + password.
   */
  const login = async (email, password) => {
    const data = await $fetch('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    setSession(data)
    return data
  }

  /**
   * Logout and redirect to home.
   */
  const logout = async () => {
    clearSession()
    await navigateTo('/')
  }

  /**
   * Refresh wallet balance from server.
   */
  const refreshWallet = async () => {
    if (!isAuthenticated.value) return
    const data = await $fetch('/api/billing/wallet', {
      headers: { Authorization: `Bearer ${token.value}` },
    })
    walletBalance.value = data.balance
  }

  /**
   * Update wallet balance locally (from billing events).
   */
  const updateWalletBalance = (newBalance) => {
    walletBalance.value = newBalance
    if (user.value) {
      user.value.walletBalance = newBalance
      if (import.meta.client) {
        localStorage.setItem('peercall_user', JSON.stringify(user.value))
      }
    }
  }

  return {
    user,
    token,
    walletBalance,
    isAuthenticated,
    userInitials,
    restoreSession,
    setSession,
    clearSession,
    register,
    login,
    logout,
    refreshWallet,
    updateWalletBalance,
  }
})
