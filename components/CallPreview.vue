<!-- components/CallPreview.vue
     Device check screen before entering the room.
     Shows camera preview and confirms mic/camera permissions. -->
<template>
  <div class="preview-room">
    <v-container max-width="680" class="py-8">
      <!-- Header -->
      <div class="d-flex align-center mb-6">
        <v-btn variant="text" icon="mdi-arrow-left" to="/dashboard" />
        <div class="ml-2">
          <div class="text-h6 font-weight-bold">Ready to join?</div>
          <div class="text-caption text-medium-emphasis">Room: {{ roomId }}</div>
        </div>
      </div>

      <v-row>
        <!-- Camera preview -->
        <v-col cols="12" md="7">
          <div class="preview-video-wrap rounded-xl overflow-hidden">
            <video
              ref="previewVideoEl"
              autoplay
              playsinline
              muted
              class="preview-video"
              :class="{ 'preview-off': isCameraOff }"
            />
            <div v-if="isCameraOff || !hasPermission" class="preview-placeholder">
              <v-icon :icon="hasPermission ? 'mdi-camera-off' : 'mdi-camera-lock'" size="48" color="white" />
              <div class="text-body-2 text-white mt-2">
                {{ hasPermission ? 'Camera is off' : 'Camera access required' }}
              </div>
            </div>
          </div>

          <!-- Device controls under preview -->
          <div class="d-flex gap-3 mt-3 justify-center">
            <v-btn
              :color="isMuted ? 'error' : 'default'"
              :icon="isMuted ? 'mdi-microphone-off' : 'mdi-microphone'"
              variant="elevated"
              rounded="circle"
              @click="toggleMute"
            />
            <v-btn
              :color="isCameraOff ? 'error' : 'default'"
              :icon="isCameraOff ? 'mdi-camera-off' : 'mdi-camera'"
              variant="elevated"
              rounded="circle"
              @click="toggleCamera"
            />
          </div>
        </v-col>

        <!-- Join panel -->
        <v-col cols="12" md="5">
          <v-card rounded="xl" elevation="0" color="surface-variant" class="pa-6 h-100 d-flex flex-column justify-space-between">
            <div>
              <!-- Permission status -->
              <v-alert
                v-if="permissionError"
                type="error"
                variant="tonal"
                rounded="lg"
                density="compact"
                class="mb-4"
                :text="permissionError"
              />

              <div class="text-subtitle-2 font-weight-bold mb-3">Your setup</div>

              <v-list density="compact" bg-color="transparent">
                <v-list-item
                  :prepend-icon="hasVideo ? 'mdi-check-circle' : 'mdi-close-circle'"
                  :base-color="hasVideo ? 'success' : 'error'"
                  title="Camera"
                  :subtitle="hasVideo ? 'Connected' : 'Not found'"
                />
                <v-list-item
                  :prepend-icon="hasAudio ? 'mdi-check-circle' : 'mdi-close-circle'"
                  :base-color="hasAudio ? 'success' : 'error'"
                  title="Microphone"
                  :subtitle="hasAudio ? 'Connected' : 'Not found'"
                />
              </v-list>

              <v-divider class="my-4" />

              <!-- Billing reminder -->
              <div class="text-caption text-medium-emphasis mb-1">Rate</div>
              <div class="text-h6 font-weight-bold text-primary mb-1">
                ${{ ratePerMinute.toFixed(2) }}<span class="text-body-2 text-medium-emphasis">/min</span>
              </div>
              <div class="text-caption text-medium-emphasis">
                Billing starts when both parties connect.
              </div>

              <v-divider class="my-4" />

              <div class="text-caption text-medium-emphasis mb-1">Wallet balance</div>
              <div
                class="text-subtitle-1 font-weight-bold"
                :class="authStore.walletBalance >= ratePerMinute ? 'text-success' : 'text-error'"
              >
                ${{ authStore.walletBalance.toFixed(2) }}
              </div>
            </div>

            <div class="mt-6">
              <v-btn
                color="primary"
                size="large"
                block
                prepend-icon="mdi-phone-in-talk"
                :loading="isJoining"
                :disabled="!hasPermission || authStore.walletBalance < ratePerMinute"
                @click="join"
              >
                Join Now
              </v-btn>

              <v-btn
                v-if="authStore.walletBalance < ratePerMinute"
                to="/billing/topup"
                variant="tonal"
                color="warning"
                size="small"
                block
                class="mt-2"
              >
                Top up wallet
              </v-btn>
            </div>
          </v-card>
        </v-col>
      </v-row>
    </v-container>
  </div>
</template>

<script setup>
import { useAuthStore } from '~/stores/auth'

const props = defineProps({
  roomId: { type: String, required: true },
})

const emit = defineEmits(['ready'])

const config = useRuntimeConfig()
const authStore = useAuthStore()
const ratePerMinute = config.public.ratePerMinute

const previewVideoEl = ref(null)
const previewStream = ref(null)
const hasPermission = ref(false)
const hasVideo = ref(false)
const hasAudio = ref(false)
const isMuted = ref(false)
const isCameraOff = ref(false)
const permissionError = ref(null)
const isJoining = ref(false)

// Request camera + mic on mount
onMounted(async () => {
  try {
    previewStream.value = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
    hasPermission.value = true
    hasVideo.value = previewStream.value.getVideoTracks().length > 0
    hasAudio.value = previewStream.value.getAudioTracks().length > 0

    await nextTick()
    if (previewVideoEl.value) {
      previewVideoEl.value.srcObject = previewStream.value
    }
  } catch (err) {
    permissionError.value = err.name === 'NotAllowedError'
      ? 'Camera/mic access was denied. Please allow access and refresh.'
      : 'Could not access camera or microphone.'
  }
})

// Stop preview stream when leaving
onUnmounted(() => {
  previewStream.value?.getTracks().forEach(t => t.stop())
})

const toggleMute = () => {
  if (!previewStream.value) return
  previewStream.value.getAudioTracks().forEach(t => { t.enabled = !t.enabled })
  isMuted.value = !isMuted.value
}

const toggleCamera = () => {
  if (!previewStream.value) return
  previewStream.value.getVideoTracks().forEach(t => { t.enabled = !t.enabled })
  isCameraOff.value = !isCameraOff.value
}

const join = () => {
  isJoining.value = true
  // Stop preview stream — useWebRTC will create its own
  previewStream.value?.getTracks().forEach(t => t.stop())
  emit('ready')
}
</script>

<style scoped>
.preview-room {
  min-height: 100vh;
  background: rgb(var(--v-theme-background));
}

.preview-video-wrap {
  background: #111;
  aspect-ratio: 4/3;
  position: relative;
}

.preview-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1);
  display: block;
}

.preview-off {
  opacity: 0;
}

.preview-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
</style>
