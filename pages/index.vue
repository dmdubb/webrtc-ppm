<!-- pages/index.vue – Landing page -->
<template>
  <div>
    <!-- ── Hero ─────────────────────────────────────────── -->
    <v-container class="py-16 text-center">
      <v-chip color="primary" variant="tonal" class="mb-6">
        <v-icon start icon="mdi-flash" />
        Pay only for the time you use
      </v-chip>

      <h1 class="text-h2 font-weight-bold mb-4" style="line-height:1.2">
        Video calls that bill<br />
        <span class="text-primary">by the minute</span>
      </h1>

      <p class="text-h6 text-medium-emphasis mb-10 mx-auto" style="max-width:600px">
        Connect experts with clients over high-quality video.
        Crystal-clear billing — you're charged only while connected.
      </p>

      <div class="d-flex justify-center gap-4 flex-wrap">
        <v-btn
          to="/auth/register"
          color="primary"
          size="x-large"
          prepend-icon="mdi-rocket-launch"
          elevation="4"
        >
          Start for free
        </v-btn>
        <v-btn
          to="/auth/login"
          variant="tonal"
          size="x-large"
          prepend-icon="mdi-login"
        >
          Sign in
        </v-btn>
      </div>
    </v-container>

    <!-- ── Feature cards ─────────────────────────────────── -->
    <v-container class="py-8">
      <v-row justify="center">
        <v-col
          v-for="feature in features"
          :key="feature.title"
          cols="12"
          sm="6"
          md="4"
        >
          <v-card
            rounded="xl"
            elevation="0"
            color="surface-variant"
            class="pa-6 h-100"
          >
            <v-icon :icon="feature.icon" size="40" color="primary" class="mb-4" />
            <div class="text-h6 font-weight-bold mb-2">{{ feature.title }}</div>
            <div class="text-medium-emphasis">{{ feature.description }}</div>
          </v-card>
        </v-col>
      </v-row>
    </v-container>

    <!-- ── How it works ──────────────────────────────────── -->
    <v-container class="py-12">
      <div class="text-h4 font-weight-bold text-center mb-10">How it works</div>
      <v-row justify="center">
        <v-col
          v-for="(step, index) in steps"
          :key="step.title"
          cols="12"
          sm="6"
          md="3"
          class="text-center"
        >
          <v-avatar color="primary" size="56" class="mb-4">
            <span class="text-h6 font-weight-bold">{{ index + 1 }}</span>
          </v-avatar>
          <div class="text-subtitle-1 font-weight-bold mb-1">{{ step.title }}</div>
          <div class="text-body-2 text-medium-emphasis">{{ step.description }}</div>
        </v-col>
      </v-row>
    </v-container>
  </div>
</template>

<script setup>
useSeoMeta({
  title: 'PeerCall – Pay-per-minute Video Calls',
  description: 'Connect with experts over high-quality WebRTC video. Pay only for the time you actually use.',
})

const features = [
  {
    icon: 'mdi-timer-outline',
    title: 'Per-minute billing',
    description: 'Wallet is debited every 10 seconds. No rounding surprises — pay exactly what you use.',
  },
  {
    icon: 'mdi-video-high-definition',
    title: 'HD WebRTC video',
    description: 'Direct peer-to-peer video using WebRTC for the lowest latency and highest quality.',
  },
  {
    icon: 'mdi-shield-lock-outline',
    title: 'Secure & private',
    description: 'End-to-end encrypted calls. We never record without consent.',
  },
  {
    icon: 'mdi-wallet-outline',
    title: 'Prepaid wallet',
    description: 'Top up your wallet with a card. Low balance warnings keep you in control.',
  },
  {
    icon: 'mdi-account-group-outline',
    title: 'Expert marketplace',
    description: 'Browse verified experts and book on-demand or scheduled sessions.',
  },
  {
    icon: 'mdi-chart-line',
    title: 'Full audit trail',
    description: 'Every second billed is logged. Download receipts for every session.',
  },
]

const steps = [
  { title: 'Create an account', description: 'Sign up free and set your role — caller or host.' },
  { title: 'Top up wallet', description: 'Add funds with a card. Minimum $5.' },
  { title: 'Start a call', description: 'Join or create a room. Billing starts when both parties connect.' },
  { title: 'Pay what you used', description: 'Session ends, final receipt is emailed instantly.' },
]
</script>
