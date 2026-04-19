<!-- layouts/default.vue – Main app layout with top nav -->
<template>
  <v-app :theme="colorMode.value">
    <!-- ── Top navigation ────────────────────────────────── -->
    <v-app-bar elevation="1" color="surface">
      <v-app-bar-title>
        <NuxtLink to="/" class="text-decoration-none">
          <span class="text-primary font-weight-bold text-h6">
            <v-icon icon="mdi-video-wireless" class="mr-1" />
            {{ config.public.appName }}
          </span>
        </NuxtLink>
      </v-app-bar-title>

      <template #append>
        <!-- Color mode toggle -->
        <v-btn
          :icon="colorMode.value === 'dark' ? 'mdi-white-balance-sunny' : 'mdi-weather-night'"
          variant="text"
          @click="toggleColorMode"
        />

        <!-- Auth actions -->
        <template v-if="authStore.isAuthenticated">
          <!-- Wallet balance chip -->
          <v-chip
            color="success"
            variant="tonal"
            prepend-icon="mdi-wallet"
            class="mr-2"
          >
            ${{ authStore.walletBalance.toFixed(2) }}
          </v-chip>

          <v-btn to="/dashboard" variant="text" prepend-icon="mdi-view-dashboard">
            Dashboard
          </v-btn>

          <v-menu>
            <template #activator="{ props }">
              <v-avatar
                v-bind="props"
                color="primary"
                size="36"
                class="ml-2 cursor-pointer"
              >
                <span class="text-caption font-weight-bold">
                  {{ authStore.userInitials }}
                </span>
              </v-avatar>
            </template>
            <v-list density="compact" min-width="180">
              <v-list-item prepend-icon="mdi-account" to="/profile" title="Profile" />
              <v-list-item prepend-icon="mdi-history" to="/billing/history" title="Billing History" />
              <v-divider />
              <v-list-item
                prepend-icon="mdi-logout"
                title="Sign Out"
                base-color="error"
                @click="authStore.logout"
              />
            </v-list>
          </v-menu>
        </template>

        <template v-else>
          <v-btn to="/auth/login" variant="text">Sign In</v-btn>
          <v-btn to="/auth/register" color="primary" variant="elevated" class="ml-2">
            Get Started
          </v-btn>
        </template>
      </template>
    </v-app-bar>

    <!-- ── Page content ─────────────────────────────────── -->
    <v-main>
      <slot />
    </v-main>

    <!-- ── Global snackbar ──────────────────────────────── -->
    <AppSnackbar />
  </v-app>
</template>

<script setup>
import { useAuthStore } from '~/stores/auth'

const config = useRuntimeConfig()
const colorMode = useColorMode()
const authStore = useAuthStore()

const toggleColorMode = () => {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
}
</script>
