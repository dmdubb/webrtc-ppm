<!-- pages/billing/history.vue – Transaction history -->
<template>
  <v-container class="py-8" max-width="760">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" to="/dashboard" class="mb-6">
      Dashboard
    </v-btn>

    <div class="text-h5 font-weight-bold mb-6">Billing History</div>

    <!-- Summary chips -->
    <v-row class="mb-8">
      <v-col cols="12" sm="4">
        <v-card rounded="xl" color="surface-variant" elevation="0" class="pa-4 text-center">
          <div class="text-caption text-medium-emphasis">Total deposited</div>
          <div class="text-h6 font-weight-bold text-primary">${{ stats.totalDeposited.toFixed(2) }}</div>
        </v-card>
      </v-col>
      <v-col cols="12" sm="4">
        <v-card rounded="xl" color="surface-variant" elevation="0" class="pa-4 text-center">
          <div class="text-caption text-medium-emphasis">Total spent on calls</div>
          <div class="text-h6 font-weight-bold text-error">${{ stats.totalSpent.toFixed(2) }}</div>
        </v-card>
      </v-col>
      <v-col cols="12" sm="4">
        <v-card rounded="xl" color="surface-variant" elevation="0" class="pa-4 text-center">
          <div class="text-caption text-medium-emphasis">Current balance</div>
          <div class="text-h6 font-weight-bold text-success">${{ authStore.walletBalance.toFixed(2) }}</div>
        </v-card>
      </v-col>
    </v-row>

    <!-- Event list -->
    <v-card rounded="xl" elevation="0" color="surface-variant">
      <v-list v-if="events.length" lines="two">
        <v-list-item
          v-for="ev in events"
          :key="ev.id"
          :prepend-icon="eventIcon(ev.event_type)"
          :base-color="eventColor(ev.event_type)"
        >
          <template #title>{{ eventLabel(ev.event_type) }}</template>
          <template #subtitle>{{ formatDate(ev.created_at) }}</template>
          <template #append>
            <div class="text-right">
              <div
                class="font-weight-bold"
                :class="ev.event_type === 'topup' ? 'text-success' : 'text-error'"
              >
                {{ ev.event_type === 'topup' ? '+' : '-' }}${{ Math.abs(ev.amount).toFixed(4) }}
              </div>
              <div class="text-caption text-medium-emphasis">
                bal ${{ ev.balance.toFixed(2) }}
              </div>
            </div>
          </template>
        </v-list-item>
      </v-list>
      <div v-else class="pa-10 text-center text-medium-emphasis">
        <v-icon icon="mdi-history" size="48" class="mb-3" />
        <div>No transactions yet</div>
      </div>
    </v-card>
  </v-container>
</template>

<script setup>
import { useAuthStore } from '~/stores/auth'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Billing History – PeerCall' })

const authStore = useAuthStore()

const { data } = await useAsyncData('billing-history', () =>
  $fetch('/api/billing/history', {
    headers: { Authorization: `Bearer ${authStore.token}` },
  }).catch(() => ({ events: [], stats: { totalDeposited: 0, totalSpent: 0 } }))
)

const events = computed(() => data.value?.events ?? [])
const stats = computed(() => data.value?.stats ?? { totalDeposited: 0, totalSpent: 0 })

const eventIcon = (type) => ({
  meter:      'mdi-clock-fast',
  topup:      'mdi-ethereum',
  withdrawal: 'mdi-cash-refund',
  refund:     'mdi-undo',
}[type] || 'mdi-circle')

const eventColor = (type) => ({
  meter:      'error',
  topup:      'success',
  withdrawal: 'warning',
  refund:     'info',
}[type] || 'default')

const eventLabel = (type) => ({
  meter:      'Call billing',
  topup:      'ETH deposit',
  withdrawal: 'Withdrawal',
  refund:     'Refund',
}[type] || type)

const formatDate = (iso) => new Date(iso).toLocaleString()
</script>
