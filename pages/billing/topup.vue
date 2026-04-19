<!-- pages/billing/topup.vue – ETH deposit page -->
<template>
  <v-container class="py-8" max-width="640">
    <v-btn variant="text" prepend-icon="mdi-arrow-left" to="/dashboard" class="mb-6">
      Dashboard
    </v-btn>

    <div class="text-h5 font-weight-bold mb-1">Top Up Wallet</div>
    <div class="text-medium-emphasis mb-8">
      Deposit ETH on {{ config.public.ethNetworkName }} to fund your call balance.
    </div>

    <!-- ── Step 1: Connect wallet ─────────────────────────────────────────── -->
    <v-card rounded="xl" elevation="0" color="surface-variant" class="mb-4">
      <v-card-text class="pa-5">
        <div class="d-flex align-center justify-space-between">
          <div class="d-flex align-center gap-3">
            <v-avatar color="primary" size="36">
              <span class="text-caption font-weight-bold">1</span>
            </v-avatar>
            <div>
              <div class="font-weight-bold">Connect Wallet</div>
              <div class="text-caption text-medium-emphasis">MetaMask or any EIP-1193 wallet</div>
            </div>
          </div>

          <div v-if="wallet.isConnected.value" class="d-flex align-center gap-2">
            <v-chip color="success" variant="tonal" size="small" prepend-icon="mdi-check-circle">
              {{ wallet.shortAddress.value }}
            </v-chip>
            <v-btn variant="text" size="small" @click="wallet.disconnect()">Disconnect</v-btn>
          </div>

          <v-btn
            v-else
            color="primary"
            variant="elevated"
            :loading="wallet.isConnecting.value"
            prepend-icon="mdi-ethereum"
            @click="wallet.connect()"
          >
            Connect
          </v-btn>
        </div>

        <!-- Wrong network warning -->
        <v-alert
          v-if="wallet.isConnected.value && !wallet.isOnCorrectChain.value"
          type="warning"
          variant="tonal"
          rounded="lg"
          density="compact"
          class="mt-4"
        >
          Wrong network. Please switch to {{ config.public.ethNetworkName }}.
          <v-btn variant="text" size="small" class="ml-2" @click="wallet.switchToTargetChain()">
            Switch now
          </v-btn>
        </v-alert>
      </v-card-text>
    </v-card>

    <!-- ── Step 2: Choose amount ──────────────────────────────────────────── -->
    <v-card
      rounded="xl"
      elevation="0"
      color="surface-variant"
      class="mb-4"
      :class="{ 'opacity-50': !wallet.isConnected.value }"
    >
      <v-card-text class="pa-5">
        <div class="d-flex align-center gap-3 mb-5">
          <v-avatar color="primary" size="36">
            <span class="text-caption font-weight-bold">2</span>
          </v-avatar>
          <div>
            <div class="font-weight-bold">Choose Amount</div>
            <div class="text-caption text-medium-emphasis">
              1 ETH ≈ ${{ config.public.ethUsdPrice.toLocaleString() }} (live rate used at deposit)
            </div>
          </div>
        </div>

        <!-- Quick amount buttons -->
        <div class="d-flex flex-wrap gap-2 mb-4">
          <v-btn
            v-for="preset in presets"
            :key="preset"
            :variant="selectedUsd === preset ? 'elevated' : 'tonal'"
            :color="selectedUsd === preset ? 'primary' : undefined"
            size="small"
            rounded="pill"
            @click="selectedUsd = preset; customUsd = ''"
          >
            ${{ preset }}
          </v-btn>
          <v-btn
            variant="tonal"
            size="small"
            rounded="pill"
            @click="selectedUsd = null"
          >
            Custom
          </v-btn>
        </div>

        <!-- Custom amount input -->
        <v-text-field
          v-if="selectedUsd === null"
          v-model="customUsd"
          label="Custom USD amount"
          type="number"
          prefix="$"
          variant="outlined"
          rounded="lg"
          min="1"
          step="1"
          hide-details
          class="mb-4"
        />

        <!-- ETH equivalent -->
        <div v-if="depositUsd > 0" class="d-flex align-center justify-space-between text-body-2 mb-4">
          <span class="text-medium-emphasis">You will send</span>
          <span class="font-weight-bold">
            {{ depositEth }} ETH
            <span class="text-medium-emphasis">(≈ ${{ depositUsd.toFixed(2) }})</span>
          </span>
        </div>

        <!-- Call time estimate -->
        <v-alert
          v-if="depositUsd > 0"
          variant="tonal"
          color="info"
          density="compact"
          rounded="lg"
          icon="mdi-clock-outline"
        >
          ≈ {{ estimatedMinutes }} minutes of call time at ${{ config.public.ratePerMinute }}/min
        </v-alert>
      </v-card-text>
    </v-card>

    <!-- ── Step 3: Confirm & deposit ─────────────────────────────────────── -->
    <v-card
      rounded="xl"
      elevation="0"
      color="surface-variant"
      class="mb-6"
      :class="{ 'opacity-50': !wallet.isOnCorrectChain.value }"
    >
      <v-card-text class="pa-5">
        <div class="d-flex align-center gap-3 mb-5">
          <v-avatar color="primary" size="36">
            <span class="text-caption font-weight-bold">3</span>
          </v-avatar>
          <div>
            <div class="font-weight-bold">Deposit</div>
            <div class="text-caption text-medium-emphasis">MetaMask will ask you to confirm</div>
          </div>
        </div>

        <!-- Tx progress -->
        <v-alert
          v-if="escrow.lastTxHash.value"
          type="success"
          variant="tonal"
          rounded="lg"
          density="compact"
          class="mb-4"
        >
          Transaction submitted!
          <a
            :href="`${config.public.ethExplorer}/tx/${escrow.lastTxHash.value}`"
            target="_blank"
            rel="noopener"
            class="ml-1"
          >
            View on explorer ↗
          </a>
        </v-alert>

        <v-btn
          color="primary"
          size="large"
          block
          prepend-icon="mdi-ethereum"
          :loading="escrow.isDepositing.value"
          :disabled="!canDeposit"
          @click="doDeposit"
        >
          Deposit ${{ depositUsd.toFixed(2) }} ({{ depositEth }} ETH)
        </v-btn>
      </v-card-text>
    </v-card>

    <!-- Current balance -->
    <v-card rounded="xl" elevation="0" color="surface-variant">
      <v-card-text class="pa-5">
        <div class="d-flex justify-space-between align-center">
          <div>
            <div class="text-caption text-medium-emphasis">Platform balance (off-chain)</div>
            <div class="text-h5 font-weight-bold text-success">
              ${{ authStore.walletBalance.toFixed(2) }}
            </div>
          </div>
          <div v-if="escrow.onChainBalance.value !== null" class="text-right">
            <div class="text-caption text-medium-emphasis">On-chain escrow</div>
            <div class="text-body-1 font-weight-bold">{{ escrow.onChainBalanceEth.value }}</div>
          </div>
        </div>

        <!-- Withdraw button -->
        <v-btn
          v-if="authStore.walletBalance > 0 && wallet.isConnected.value"
          variant="tonal"
          color="warning"
          size="small"
          prepend-icon="mdi-cash-refund"
          class="mt-4"
          :loading="escrow.isWithdrawing.value"
          @click="escrow.requestWithdraw()"
        >
          Withdraw ${{ authStore.walletBalance.toFixed(2) }} to wallet
        </v-btn>
      </v-card-text>
    </v-card>
  </v-container>
</template>

<script setup>
import { useAuthStore } from '~/stores/auth'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Top Up Wallet – PeerCall' })

const config = useRuntimeConfig()
const authStore = useAuthStore()
const snackbar = useSnackbarStore()

const wallet = useEthWallet()
const escrow = useEscrow(wallet)

const presets = [5, 10, 25, 50]
const selectedUsd = ref(10)
const customUsd = ref('')

const depositUsd = computed(() => {
  if (selectedUsd.value !== null) return selectedUsd.value
  return parseFloat(customUsd.value) || 0
})

const depositEth = computed(() => {
  if (!depositUsd.value) return '0'
  return (depositUsd.value / config.public.ethUsdPrice).toFixed(6)
})

const estimatedMinutes = computed(() =>
  Math.floor(depositUsd.value / config.public.ratePerMinute)
)

const canDeposit = computed(() =>
  wallet.isConnected.value &&
  wallet.isOnCorrectChain.value &&
  depositUsd.value >= 1 &&
  !escrow.isDepositing.value
)

const doDeposit = async () => {
  try {
    await escrow.deposit(depositUsd.value)
    await authStore.refreshWallet()
  } catch { /* errors handled in composable */ }
}
</script>
