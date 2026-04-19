<!-- components/CallSummary.vue
     Post-call receipt screen shown after any call ends. -->
<template>
  <div class="summary-screen">
    <v-container max-width="480" class="py-16 text-center">
      <!-- Icon based on end reason -->
      <v-avatar
        :color="iconColor"
        size="80"
        class="mb-6"
      >
        <v-icon :icon="iconName" size="44" />
      </v-avatar>

      <div class="text-h5 font-weight-bold mb-2">{{ title }}</div>
      <div class="text-body-1 text-medium-emphasis mb-8">{{ subtitle }}</div>

      <!-- Summary card -->
      <v-card rounded="xl" elevation="0" color="surface-variant" class="pa-6 mb-8 text-left">
        <div class="text-subtitle-2 font-weight-bold mb-4">Session Summary</div>

        <div class="d-flex justify-space-between align-center py-2">
          <span class="text-medium-emphasis">Duration</span>
          <span class="font-weight-bold">{{ formattedDuration }}</span>
        </div>
        <v-divider />

        <div class="d-flex justify-space-between align-center py-2">
          <span class="text-medium-emphasis">Amount charged</span>
          <span class="font-weight-bold text-error">${{ amountCharged.toFixed(2) }}</span>
        </div>
        <v-divider />

        <div class="d-flex justify-space-between align-center py-2">
          <span class="text-medium-emphasis">Remaining balance</span>
          <span class="font-weight-bold text-success">${{ finalBalance.toFixed(2) }}</span>
        </div>
      </v-card>

      <div class="d-flex flex-column gap-3">
        <v-btn
          color="primary"
          size="large"
          block
          prepend-icon="mdi-view-dashboard"
          @click="emit('done')"
        >
          Back to Dashboard
        </v-btn>

        <v-btn
          v-if="finalBalance < 5"
          to="/billing/topup"
          variant="tonal"
          color="warning"
          size="large"
          block
          prepend-icon="mdi-wallet-plus"
        >
          Top Up Wallet
        </v-btn>
      </div>
    </v-container>
  </div>
</template>

<script setup>
const props = defineProps({
  endReason:      { type: String, default: 'local' },
  elapsedSeconds: { type: Number, default: 0 },
  amountCharged:  { type: Number, default: 0 },
  finalBalance:   { type: Number, default: 0 },
})

const emit = defineEmits(['done'])

const formattedDuration = computed(() => {
  const m = Math.floor(props.elapsedSeconds / 60)
  const s = props.elapsedSeconds % 60
  if (m === 0) return `${s} seconds`
  return `${m}m ${s}s`
})

const reasonMap = {
  local:              { title: 'Call ended',           subtitle: 'You left the call.',                      icon: 'mdi-phone-hangup',    color: 'primary' },
  host_left:          { title: 'Host disconnected',    subtitle: 'The host ended the call.',               icon: 'mdi-phone-hangup',    color: 'warning' },
  caller_left:        { title: 'Caller disconnected',  subtitle: 'The other person left.',                 icon: 'mdi-phone-hangup',    color: 'warning' },
  insufficient_funds: { title: 'Balance exhausted',    subtitle: 'Your wallet ran out of funds.',          icon: 'mdi-wallet-alert',    color: 'error'   },
  connection_lost:    { title: 'Connection lost',       subtitle: 'The call was interrupted by network.', icon: 'mdi-wifi-alert',      color: 'error'   },
  peer_left:          { title: 'Peer disconnected',     subtitle: 'The other person left the call.',       icon: 'mdi-account-off',     color: 'warning' },
}

const info = computed(() => reasonMap[props.endReason] ?? reasonMap.local)
const title = computed(() => info.value.title)
const subtitle = computed(() => info.value.subtitle)
const iconName = computed(() => info.value.icon)
const iconColor = computed(() => info.value.color)
</script>

<style scoped>
.summary-screen {
  min-height: 100vh;
  background: rgb(var(--v-theme-background));
}
</style>
