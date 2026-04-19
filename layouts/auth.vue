<!-- layouts/auth.vue – Minimal centered layout for login/register -->
<template>
  <v-app :theme="colorMode.value">
    <v-main class="d-flex align-center justify-center" style="min-height: 100vh">
      <v-container max-width="440">
        <!-- Logo -->
        <div class="text-center mb-8">
          <NuxtLink to="/" class="text-decoration-none">
            <v-icon icon="mdi-video-wireless" size="48" color="primary" />
            <div class="text-h5 font-weight-bold text-primary mt-2">
              {{ config.public.appName }}
            </div>
          </NuxtLink>
        </div>

        <slot />

        <!-- Color mode toggle at bottom -->
        <div class="text-center mt-6">
          <v-btn
            :icon="colorMode.value === 'dark' ? 'mdi-white-balance-sunny' : 'mdi-weather-night'"
            variant="text"
            size="small"
            @click="toggleColorMode"
          />
        </div>
      </v-container>
    </v-main>
  </v-app>
</template>

<script setup>
const config = useRuntimeConfig()
const colorMode = useColorMode()

const toggleColorMode = () => {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
}
</script>
