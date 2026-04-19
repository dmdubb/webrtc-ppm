<!-- pages/call/create.vue – Host creates a room and gets a shareable link -->
<template>
  <v-container class="py-12" max-width="560">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" to="/dashboard" class="mb-6">
      Dashboard
    </v-btn>

    <div class="text-h5 font-weight-bold mb-2">Create a Room</div>
    <div class="text-medium-emphasis mb-8">
      Share the link with your caller. Billing starts the moment they connect.
    </div>

    <v-card rounded="xl" elevation="0" color="surface-variant" class="pa-6">
      <!-- Rate display -->
      <div class="d-flex align-center justify-space-between mb-6">
        <div>
          <div class="text-caption text-medium-emphasis">Billing rate</div>
          <div class="text-h5 font-weight-bold text-primary">
            ${{ config.public.ratePerMinute.toFixed(2) }}<span class="text-body-1 text-medium-emphasis">/min</span>
          </div>
        </div>
        <v-icon icon="mdi-currency-usd" size="40" color="primary" />
      </div>

      <!-- Generated room link -->
      <div v-if="roomId">
        <div class="text-caption text-medium-emphasis mb-2">Room link — share this with your caller</div>
        <v-text-field
          :model-value="roomUrl"
          readonly
          variant="outlined"
          rounded="lg"
          hide-details
          class="mb-4"
        >
          <template #append-inner>
            <v-btn
              :icon="copied ? 'mdi-check' : 'mdi-content-copy'"
              variant="text"
              :color="copied ? 'success' : undefined"
              @click="copyLink"
            />
          </template>
        </v-text-field>

        <v-btn
          color="primary"
          size="large"
          block
          prepend-icon="mdi-video"
          :to="`/call/${roomId}`"
        >
          Enter Room
        </v-btn>
      </div>

      <!-- Create button -->
      <v-btn
        v-else
        color="primary"
        size="large"
        block
        prepend-icon="mdi-plus-circle"
        :loading="isCreating"
        @click="createRoom"
      >
        Generate Room
      </v-btn>
    </v-card>
  </v-container>
</template>

<script setup>
import { useAuthStore } from '~/stores/auth'
import { useSnackbarStore } from '~/stores/snackbar'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Create Room – PeerCall' })

const config = useRuntimeConfig()
const authStore = useAuthStore()
const snackbar = useSnackbarStore()

const roomId = ref(null)
const isCreating = ref(false)
const copied = ref(false)

const roomUrl = computed(() =>
  roomId.value ? `${config.public.appUrl}/call/${roomId.value}` : ''
)

const createRoom = async () => {
  isCreating.value = true
  try {
    const data = await $fetch('/api/sessions/create', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authStore.token}` },
    })
    roomId.value = data.roomId
  } catch (err) {
    snackbar.error(err.data?.message || 'Failed to create room')
  } finally {
    isCreating.value = false
  }
}

const copyLink = async () => {
  await navigator.clipboard.writeText(roomUrl.value)
  copied.value = true
  snackbar.success('Link copied!')
  setTimeout(() => { copied.value = false }, 2000)
}
</script>
