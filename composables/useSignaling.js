// composables/useSignaling.js
// Client-side WebSocket signaling composable.
// Manages connection lifecycle, message routing, and reconnection.

export const useSignaling = () => {
  const authStore = useAuthStore()
  const config = useRuntimeConfig()

  // ── State ──────────────────────────────────────────────────────────────────
  const isConnected = ref(false)
  const isAuthenticated = ref(false)
  const currentRoom = ref(null)    // { roomId, role }
  const iceServers = ref([])
  const sessionId = ref(null)
  const sessionStatus = ref('idle') // 'idle'|'waiting'|'active'|'ended'
  const walletBalance = ref(authStore.walletBalance)
  const secondsRemaining = ref(null)
  const error = ref(null)

  // ── Internal ───────────────────────────────────────────────────────────────
  let ws = null
  let reconnectTimer = null
  let reconnectAttempts = 0
  const MAX_RECONNECT = 5

  // Event callbacks registered by callers
  const handlers = {
    offer: null,
    answer: null,
    ice: null,
    peerJoined: null,
    peerLeft: null,
    sessionStarted: null,
    sessionEnded: null,
    balanceUpdate: null,
    balanceWarning: null,
  }

  // ── Connection ─────────────────────────────────────────────────────────────

  /**
   * Open WebSocket connection and authenticate.
   */
  const connect = () => {
    if (ws?.readyState === WebSocket.OPEN) return

    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const wsUrl = `${protocol}://${window.location.host}/_ws/signal`

    ws = new WebSocket(wsUrl)

    ws.onopen = () => {
      isConnected.value = true
      reconnectAttempts = 0
      error.value = null
      // Immediately authenticate
      _send({ type: 'auth', token: authStore.token })
    }

    ws.onmessage = (event) => {
      let data
      try { data = JSON.parse(event.data) } catch { return }
      _handleMessage(data)
    }

    ws.onclose = (event) => {
      isConnected.value = false
      isAuthenticated.value = false
      // Attempt reconnect unless session ended or max retries hit
      if (sessionStatus.value !== 'ended' && reconnectAttempts < MAX_RECONNECT) {
        const delay = Math.min(1000 * 2 ** reconnectAttempts, 15000)
        reconnectAttempts++
        reconnectTimer = setTimeout(connect, delay)
      }
    }

    ws.onerror = () => {
      error.value = 'Connection error'
    }
  }

  /**
   * Gracefully close the connection.
   */
  const disconnect = () => {
    clearTimeout(reconnectTimer)
    reconnectAttempts = MAX_RECONNECT // prevent auto-reconnect
    if (ws) {
      ws.close()
      ws = null
    }
    isConnected.value = false
    isAuthenticated.value = false
  }

  // ── Room actions ───────────────────────────────────────────────────────────

  /**
   * Join or create a room by ID.
   */
  const joinRoom = (roomId) => {
    if (!isAuthenticated.value) throw new Error('Not authenticated')
    sessionStatus.value = 'waiting'
    _send({ type: 'join', roomId })
  }

  /**
   * Leave the current room.
   */
  const leaveRoom = () => {
    _send({ type: 'leave' })
    _resetSession()
  }

  // ── WebRTC signaling helpers ───────────────────────────────────────────────

  const sendOffer = (sdp) => _send({ type: 'offer', sdp })
  const sendAnswer = (sdp) => _send({ type: 'answer', sdp })
  const sendIceCandidate = (candidate) => _send({ type: 'ice', candidate })

  // ── Event handler registration ─────────────────────────────────────────────

  const onOffer = (fn) => { handlers.offer = fn }
  const onAnswer = (fn) => { handlers.answer = fn }
  const onIceCandidate = (fn) => { handlers.ice = fn }
  const onPeerJoined = (fn) => { handlers.peerJoined = fn }
  const onPeerLeft = (fn) => { handlers.peerLeft = fn }
  const onSessionStarted = (fn) => { handlers.sessionStarted = fn }
  const onSessionEnded = (fn) => { handlers.sessionEnded = fn }
  const onBalanceUpdate = (fn) => { handlers.balanceUpdate = fn }
  const onBalanceWarning = (fn) => { handlers.balanceWarning = fn }

  // ── Internal helpers ───────────────────────────────────────────────────────

  const _send = (data) => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data))
    }
  }

  const _handleMessage = (data) => {
    switch (data.type) {
      case 'authenticated':
        isAuthenticated.value = true
        break

      case 'room_joined':
        currentRoom.value = { roomId: data.roomId, role: data.role }
        iceServers.value = data.iceServers
        sessionStatus.value = 'waiting'
        break

      case 'peer_joined':
        handlers.peerJoined?.(data)
        break

      case 'peer_left':
        handlers.peerLeft?.(data)
        break

      case 'offer':
        handlers.offer?.(data.sdp)
        break

      case 'answer':
        handlers.answer?.(data.sdp)
        break

      case 'ice':
        handlers.ice?.(data.candidate)
        break

      case 'session_started':
        sessionId.value = data.sessionId
        sessionStatus.value = 'active'
        handlers.sessionStarted?.(data)
        break

      case 'balance_update':
        walletBalance.value = data.balance
        authStore.updateWalletBalance(data.balance)
        handlers.balanceUpdate?.(data.balance)
        break

      case 'balance_warning':
        walletBalance.value = data.balance
        secondsRemaining.value = data.secondsRemaining
        authStore.updateWalletBalance(data.balance)
        handlers.balanceWarning?.(data)
        break

      case 'session_ended':
        sessionStatus.value = 'ended'
        handlers.sessionEnded?.(data.reason)
        break

      case 'error':
        error.value = data.message
        break
    }
  }

  const _resetSession = () => {
    currentRoom.value = null
    iceServers.value = []
    sessionId.value = null
    sessionStatus.value = 'idle'
    secondsRemaining.value = null
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  onMounted(() => {
    if (authStore.isAuthenticated) connect()
  })

  onUnmounted(() => {
    disconnect()
  })

  return {
    // State
    isConnected,
    isAuthenticated,
    currentRoom,
    iceServers,
    sessionId,
    sessionStatus,
    walletBalance,
    secondsRemaining,
    error,

    // Actions
    connect,
    disconnect,
    joinRoom,
    leaveRoom,
    sendOffer,
    sendAnswer,
    sendIceCandidate,

    // Event registration
    onOffer,
    onAnswer,
    onIceCandidate,
    onPeerJoined,
    onPeerLeft,
    onSessionStarted,
    onSessionEnded,
    onBalanceUpdate,
    onBalanceWarning,
  }
}
