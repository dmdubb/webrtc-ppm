<!-- pages/call/join.vue – Caller joins a room by entering a room ID/link -->
<template>
  <v-container class="py-12" max-width="480">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" to="/dashboard" class="mb-6">
      Dashboard
    </v-btn>

    <div class="text-h5 font-weight-bold mb-2">Join a Call</div>
    <div class="text-medium-emphasis mb-8">
      Enter the room ID or paste the full link you received.
    </div>

    <!-- Balance check warning -->
    <v-alert
      v-if="authStore.walletBalance < config.public.ratePerMinute"
      type="warning"
      variant="tonal"
      rounded="lg"
      class="mb-6"
      icon="mdi-wallet-alert"
    >
      Your balance (${{ authStore.walletBalance.toFixed(2) }}) is below the minimum
      ${{ config.public.ratePerMinute.toFixed(2) }} required to start a call.
      <NuxtLink to="/billing/topup" class="text-warning font-weight-bold ml-1">Top up →</NuxtLink>
    </v-alert>

    <v-card rounded="xl" elevation="0" color="surface-variant" class="pa-6">
      <v-form ref="formRef" @submit.prevent="join">
        <v-text-field
          v-model="roomInput"
          label="Room ID or link"
          prepend-inner-icon="mdi-link"
          variant="outlined"
          rounded="lg"
          :rules="[rules.required]"
          placeholder="e.g. abc123def456 or full URL"
          class="mb-4"
          autofocus
        />

        <!-- Rate reminder -->
        <div class="d-flex align-center justify-space-between text-body-2 text-medium-emphasis mb-6">
          <span>Billing rate</span>
          <span class="font-weight-bold text-primary">
            ${{ config.public.ratePerMinute.toFixed(2) }}/min
          </span>
        </div>

        <v-btn
          type="submit"
          color="primary"
          size="large"
          block
          prepend-icon="mdi-phone-in-talk"
          :disabled="authStore.walletBalance < config.public.ratePerMinute"
        >
          Join Call
        </v-btn>
      </v-form>
    </v-card>
  </v-container>
</template>

<script setup>
import { useAuthStore } from '~/stores/auth'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Join Call – PeerCall' })

const config = useRuntimeConfig()
const authStore = useAuthStore()
const formRef = ref(null)
const roomInput = ref('')

const rules = { required: v => !!v?.trim() || 'Required' }

// Extract room ID from either a raw ID or a full URL
const extractRoomId = (input) => {
  try {
    const url = new URL(input)
    const parts = url.pathname.split('/')
    return parts[parts.length - 1]
  } catch {
    return input.trim()
  }
}

const join = async () => {
  const { valid } = await formRef.value.validate()
  if (!valid) return
  const roomId = extractRoomId(roomInput.value)
  await navigateTo(`/call/${roomId}`)
}
</script>
