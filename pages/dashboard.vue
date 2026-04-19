<!-- pages/dashboard.vue – Post-login home screen -->
<template>
  <v-container class="py-8">
    <!-- Welcome header -->
    <div class="d-flex align-center mb-8">
      <div>
        <div class="text-h5 font-weight-bold">
          Welcome, {{ authStore.user?.name?.split(' ')[0] }} 👋
        </div>
        <div class="text-medium-emphasis">
          {{ authStore.user?.role === 'host' ? 'Hosting dashboard' : 'Caller dashboard' }}
        </div>
      </div>
      <v-spacer />
      <v-btn
        v-if="authStore.user?.role === 'host'"
        color="primary"
        prepend-icon="mdi-plus"
        @click="createRoom"
      >
        New Room
      </v-btn>
      <v-btn
        v-else
        color="primary"
        prepend-icon="mdi-phone"
        to="/call/join"
      >
        Join a Call
      </v-btn>
    </div>

    <!-- Stat cards -->
    <v-row class="mb-8">
      <v-col cols="12" sm="4">
        <v-card rounded="xl" color="primary" variant="tonal" class="pa-5">
          <div class="d-flex align-center justify-space-between">
            <div>
              <div class="text-caption text-medium-emphasis mb-1">Wallet Balance</div>
              <div class="text-h4 font-weight-bold">${{ authStore.walletBalance.toFixed(2) }}</div>
            </div>
            <v-icon icon="mdi-wallet" size="40" />
          </div>
          <v-btn
            to="/billing/topup"
            variant="tonal"
            size="small"
            prepend-icon="mdi-plus"
            class="mt-4"
          >
            Top Up
          </v-btn>
        </v-card>
      </v-col>

      <v-col cols="12" sm="4">
        <v-card rounded="xl" class="pa-5" color="surface-variant">
          <div class="d-flex align-center justify-space-between">
            <div>
              <div class="text-caption text-medium-emphasis mb-1">Total Sessions</div>
              <div class="text-h4 font-weight-bold">{{ stats.totalSessions }}</div>
            </div>
            <v-icon icon="mdi-video-outline" size="40" color="secondary" />
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="4">
        <v-card rounded="xl" class="pa-5" color="surface-variant">
          <div class="d-flex align-center justify-space-between">
            <div>
              <div class="text-caption text-medium-emphasis mb-1">Total Spent</div>
              <div class="text-h4 font-weight-bold">${{ stats.totalSpent.toFixed(2) }}</div>
            </div>
            <v-icon icon="mdi-currency-usd" size="40" color="success" />
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- Recent sessions -->
    <div class="text-h6 font-weight-bold mb-4">Recent Sessions</div>
    <v-card rounded="xl" elevation="0" color="surface-variant">
      <v-list v-if="recentSessions.length" lines="two">
        <v-list-item
          v-for="session in recentSessions"
          :key="session.id"
          :prepend-icon="session.status === 'active' ? 'mdi-video' : 'mdi-video-off'"
          :prepend-icon-color="session.status === 'active' ? 'success' : 'medium-emphasis'"
        >
          <template #title>Room: {{ session.room_id }}</template>
          <template #subtitle>
            {{ session.status }} · {{ formatDuration(session.total_seconds) }} · ${{ session.total_charged.toFixed(2) }}
          </template>
          <template #append>
            <v-chip
              :color="session.status === 'active' ? 'success' : 'default'"
              variant="tonal"
              size="small"
            >
              {{ session.status }}
            </v-chip>
          </template>
        </v-list-item>
      </v-list>

      <div v-else class="pa-8 text-center text-medium-emphasis">
        <v-icon icon="mdi-video-off-outline" size="48" class="mb-2" />
        <div>No sessions yet. Start your first call!</div>
      </div>
    </v-card>
  </v-container>
</template>

<script setup>
import { useAuthStore } from '~/stores/auth'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Dashboard – PeerCall' })

const authStore = useAuthStore()

const { data: dashData, refresh } = await useAsyncData('dashboard', () =>
  $fetch('/api/user/dashboard', {
    headers: { Authorization: `Bearer ${authStore.token}` },
  }).catch(() => ({ stats: { totalSessions: 0, totalSpent: 0 }, recentSessions: [] }))
)

const stats = computed(() => dashData.value?.stats ?? { totalSessions: 0, totalSpent: 0 })
const recentSessions = computed(() => dashData.value?.recentSessions ?? [])

const formatDuration = (seconds) => {
  if (!seconds) return '0s'
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

const createRoom = async () => {
  await navigateTo('/call/create')
}
</script>
