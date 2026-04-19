<!-- pages/call/[roomId].vue – The main video call room -->
<template>
  <div class="call-room">
    <!-- ── Pre-call: device check ────────────────────────────────────────────── -->
    <CallPreview
      v-if="phase === 'preview'"
      :room-id="roomId"
      @ready="enterRoom"
    />

    <!-- ── In-call ────────────────────────────────────────────────────────────── -->
    <div v-else-if="phase === 'call'" class="call-stage">
      <!-- Remote video (full screen) -->
      <video
        ref="remoteVideoEl"
        class="video-remote"
        autoplay
        playsinline
        :class="{ 'video-placeholder': !webrtc.hasRemoteVideo.value }"
      />

      <!-- Waiting overlay (shown until peer joins) -->
      <div v-if="signaling.sessionStatus.value === 'waiting'" class="waiting-overlay">
        <v-progress-circular indeterminate color="primary" size="48" class="mb-4" />
        <div class="text-h6">Waiting for the other person to connect…</div>
        <div class="text-body-2 text-medium-emphasis mt-2">Room: {{ roomId }}</div>
      </div>

      <!-- No-video placeholder -->
      <div v-else-if="!webrtc.hasRemoteVideo.value" class="waiting-overlay">
        <v-avatar color="primary" size="80" class="mb-4">
          <v-icon icon="mdi-account" size="48" />
        </v-avatar>
        <div class="text-body-1">Camera is off</div>
      </div>

      <!-- Local PiP video -->
      <div class="pip-container">
        <video
          ref="localVideoEl"
          class="video-local"
          autoplay
          playsinline
          muted
        />
        <div v-if="webrtc.isCameraOff.value" class="pip-placeholder">
          <v-icon icon="mdi-camera-off" color="white" />
        </div>
      </div>

      <!-- ── HUD: billing info ─────────────────────────────────────────── -->
      <div class="hud-top">
        <CallBillingHud
          :session-status="signaling.sessionStatus.value"
          :balance="signaling.walletBalance.value"
          :seconds-remaining="signaling.secondsRemaining.value"
          :rate-per-minute="config.public.ratePerMinute"
          :elapsed-seconds="elapsedSeconds"
          :connection-quality="webrtc.connectionQuality.value"
        />
      </div>

      <!-- ── Controls ──────────────────────────────────────────────────── -->
      <div class="controls-bar">
        <!-- Mute -->
        <v-btn
          :color="webrtc.isMuted.value ? 'error' : 'default'"
          :icon="webrtc.isMuted.value ? 'mdi-microphone-off' : 'mdi-microphone'"
          variant="elevated"
          size="large"
          rounded="circle"
          @click="webrtc.toggleMute()"
        />

        <!-- Camera -->
        <v-btn
          :color="webrtc.isCameraOff.value ? 'error' : 'default'"
          :icon="webrtc.isCameraOff.value ? 'mdi-camera-off' : 'mdi-camera'"
          variant="elevated"
          size="large"
          rounded="circle"
          @click="webrtc.toggleCamera()"
        />

        <!-- Hang up -->
        <v-btn
          color="error"
          icon="mdi-phone-hangup"
          variant="elevated"
          size="x-large"
          rounded="circle"
          @click="hangup"
        />
      </div>
    </div>

    <!-- ── Post-call summary ──────────────────────────────────────────────────── -->
    <CallSummary
      v-else-if="phase === 'summary'"
      :end-reason="endReason"
      :elapsed-seconds="elapsedSeconds"
      :amount-charged="amountCharged"
      :final-balance="signaling.walletBalance.value"
      @done="navigateTo('/dashboard')"
    />
  </div>
</template>

<script setup>
import { useAuthStore } from '~/stores/auth'
import { useSnackbarStore } from '~/stores/snackbar'

definePageMeta({ middleware: 'auth', layout: false })
useSeoMeta({ title: 'Call – PeerCall' })

const route = useRoute()
const config = useRuntimeConfig()
const authStore = useAuthStore()
const snackbar = useSnackbarStore()

const roomId = route.params.roomId

// ── Phase management ───────────────────────────────────────────────────────
const phase = ref('preview') // 'preview' | 'call' | 'summary'
const endReason = ref(null)
const elapsedSeconds = ref(0)
const amountCharged = ref(0)

// ── Video element refs ─────────────────────────────────────────────────────
const localVideoEl = ref(null)
const remoteVideoEl = ref(null)

// ── Signaling + WebRTC ─────────────────────────────────────────────────────
const signaling = useSignaling()
const webrtc = useWebRTC(signaling)

// ── Elapsed timer ──────────────────────────────────────────────────────────
let elapsedTimer = null
const startElapsedTimer = () => {
  elapsedTimer = setInterval(() => { elapsedSeconds.value++ }, 1000)
}
const stopElapsedTimer = () => {
  clearInterval(elapsedTimer)
  elapsedTimer = null
}

// ── Wire up streams to video elements ─────────────────────────────────────
watch(() => webrtc.localStream.value, (stream) => {
  if (localVideoEl.value && stream) {
    localVideoEl.value.srcObject = stream
  }
})

watch(() => webrtc.remoteStream.value, (stream) => {
  if (remoteVideoEl.value && stream) {
    remoteVideoEl.value.srcObject = stream
  }
})

// ── Session events ─────────────────────────────────────────────────────────
signaling.onSessionStarted(() => {
  startElapsedTimer()
})

signaling.onSessionEnded((reason) => {
  stopElapsedTimer()
  endReason.value = reason
  // Estimate amount charged from balance delta
  amountCharged.value = parseFloat(
    (elapsedSeconds.value / 60 * config.public.ratePerMinute).toFixed(2)
  )
  webrtc.hangup(reason)
  phase.value = 'summary'
})

signaling.onBalanceWarning(({ secondsRemaining }) => {
  snackbar.warning(`⚠️ Low balance — ${secondsRemaining}s remaining`, { timeout: 6000 })
})

// ── Public actions ─────────────────────────────────────────────────────────

/**
 * Called by CallPreview when user approves camera/mic and is ready.
 */
const enterRoom = async () => {
  phase.value = 'call'

  // Start local media + peer connection
  await webrtc.startCall()

  // Connect signaling and join room
  signaling.connect()
  // Wait for auth confirmation then join
  const unwatch = watch(signaling.isAuthenticated, (authed) => {
    if (authed) {
      unwatch()
      signaling.joinRoom(roomId)
    }
  })
}

/**
 * User clicks hang-up button.
 */
const hangup = () => {
  stopElapsedTimer()
  signaling.leaveRoom()
  webrtc.hangup('local')
  endReason.value = 'local'
  amountCharged.value = parseFloat(
    (elapsedSeconds.value / 60 * config.public.ratePerMinute).toFixed(2)
  )
  phase.value = 'summary'
}

onUnmounted(() => {
  stopElapsedTimer()
  signaling.disconnect()
})
</script>

<style scoped>
.call-room {
  width: 100vw;
  height: 100vh;
  background: #000;
  overflow: hidden;
  position: relative;
}

.call-stage {
  width: 100%;
  height: 100%;
  position: relative;
}

.video-remote {
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: #111;
}

/* PiP local video */
.pip-container {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 160px;
  height: 120px;
  border-radius: 12px;
  overflow: hidden;
  border: 2px solid rgba(255, 255, 255, 0.2);
  background: #222;
  z-index: 10;
}

.video-local {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1); /* mirror */
}

.pip-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #222;
}

/* Overlays */
.waiting-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.75);
  color: white;
  z-index: 5;
}

/* HUD top bar */
.hud-top {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  padding: 12px 16px;
}

/* Controls bar */
.controls-bar {
  position: absolute;
  bottom: 32px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 16px;
  z-index: 20;
}
</style>
