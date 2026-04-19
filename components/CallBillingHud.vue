<!-- components/CallBillingHud.vue
     Transparent top-bar overlay showing live billing info during a call. -->
<template>
  <div class="hud-bar">
    <!-- Left: call timer -->
    <div class="hud-item">
      <v-icon icon="mdi-clock-outline" size="14" class="mr-1" />
      <span class="hud-value">{{ formattedElapsed }}</span>
    </div>

    <!-- Center: session status -->
    <div class="hud-center">
      <v-chip
        v-if="sessionStatus === 'active'"
        color="success"
        size="x-small"
        variant="tonal"
        prepend-icon="mdi-circle"
      >
        LIVE
      </v-chip>
      <v-chip
        v-else-if="sessionStatus === 'waiting'"
        color="warning"
        size="x-small"
        variant="tonal"
      >
        Waiting…
      </v-chip>
    </div>

    <!-- Right: balance + quality -->
    <div class="hud-right">
      <!-- Connection quality indicator -->
      <v-tooltip :text="`Connection: ${connectionQuality}`" location="bottom">
        <template #activator="{ props }">
          <v-icon
            v-bind="props"
            :icon="qualityIcon"
            :color="qualityColor"
            size="16"
            class="mr-2"
          />
        </template>
      </v-tooltip>

      <!-- Balance chip — pulses red when low -->
      <div
        class="balance-chip"
        :class="{
          'balance-ok': balance > ratePerMinute * 2,
          'balance-warn': balance <= ratePerMinute * 2 && balance > 0,
          'balance-critical': balance <= 0,
        }"
      >
        <v-icon icon="mdi-wallet" size="13" class="mr-1" />
        ${{ balance.toFixed(2) }}
        <span v-if="secondsRemaining !== null && secondsRemaining <= 60" class="balance-countdown">
          · {{ secondsRemaining }}s
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  sessionStatus:    { type: String,  default: 'waiting' },
  balance:          { type: Number,  default: 0 },
  secondsRemaining: { type: Number,  default: null },
  ratePerMinute:    { type: Number,  required: true },
  elapsedSeconds:   { type: Number,  default: 0 },
  connectionQuality:{ type: String,  default: 'unknown' },
})

const formattedElapsed = computed(() => {
  const m = Math.floor(props.elapsedSeconds / 60).toString().padStart(2, '0')
  const s = (props.elapsedSeconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
})

const qualityIcon = computed(() => ({
  good:    'mdi-signal-cellular-3',
  fair:    'mdi-signal-cellular-2',
  poor:    'mdi-signal-cellular-1',
  unknown: 'mdi-signal-cellular-outline',
}[props.connectionQuality] || 'mdi-signal-cellular-outline'))

const qualityColor = computed(() => ({
  good:    'success',
  fair:    'warning',
  poor:    'error',
  unknown: 'medium-emphasis',
}[props.connectionQuality] || 'medium-emphasis'))
</script>

<style scoped>
.hud-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(8px);
  border-radius: 12px;
  padding: 6px 14px;
  color: white;
  font-size: 13px;
  user-select: none;
}

.hud-item {
  display: flex;
  align-items: center;
  opacity: 0.9;
}

.hud-value {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  letter-spacing: 0.03em;
}

.hud-center {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
}

.hud-right {
  display: flex;
  align-items: center;
  gap: 4px;
}

.balance-chip {
  display: flex;
  align-items: center;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 20px;
  font-size: 12px;
  transition: background 0.3s;
}

.balance-ok       { background: rgba(76, 175, 80, 0.25); color: #a5d6a7; }
.balance-warn     { background: rgba(255, 193, 7, 0.25);  color: #ffe082; animation: pulse-warn 1.5s infinite; }
.balance-critical { background: rgba(244, 67, 54, 0.35);  color: #ef9a9a; animation: pulse-warn 0.7s infinite; }

.balance-countdown {
  margin-left: 4px;
  opacity: 0.85;
}

@keyframes pulse-warn {
  0%, 100% { opacity: 1; }
  50%       { opacity: 0.55; }
}
</style>
