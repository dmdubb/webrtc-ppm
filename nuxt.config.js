// nuxt.config.js
import vuetify, { transformAssetUrls } from 'vite-plugin-vuetify'

export default defineNuxtConfig({
  compatibilityDate: '2025-04-19',
  devtools: { enabled: true },

  // ─── Modules ────────────────────────────────────────────────────────────────
  modules: [
    '@pinia/nuxt',
    '@vueuse/nuxt',
    '@nuxtjs/color-mode',
    'nuxt-icon',
    (_options, nuxt) => {
      nuxt.hooks.hook('vite:extendConfig', config => {
        config.plugins?.push(vuetify({ autoImport: true }))
      })
    },
  ],

  // ─── Color mode ─────────────────────────────────────────────────────────────
  colorMode: {
    classSuffix: '',
    preference: 'dark',
    fallback: 'dark',
  },

  // ─── Build ──────────────────────────────────────────────────────────────────
  build: {
    transpile: ['vuetify'],
  },

  // ─── Vite ───────────────────────────────────────────────────────────────────
  vite: {
    vue: {
      template: {
        transformAssetUrls,
      },
    },
  },

  // ─── Runtime config ─────────────────────────────────────────────────────────
  runtimeConfig: {
    authSecret: process.env.NUXT_AUTH_SECRET,
    dbPath: process.env.NUXT_DB_PATH || './data/peercall.db',
    turnCredential: process.env.NUXT_TURN_CREDENTIAL,
    meterIntervalSeconds: parseInt(process.env.NUXT_METER_INTERVAL_SECONDS || '10'),
    // Server-side only — never exposed to client
    ethRpcUrl: process.env.NUXT_ETH_RPC_URL || 'https://sepolia.base.org',
    serverWalletPrivateKey: process.env.NUXT_SERVER_WALLET_PRIVATE_KEY,
    public: {
      appName: process.env.NUXT_PUBLIC_APP_NAME || 'PeerCall',
      appUrl: process.env.NUXT_PUBLIC_APP_URL || 'http://localhost:3000',
      turnUrl: process.env.NUXT_PUBLIC_TURN_URL || 'turn:localhost:3478',
      turnUsername: process.env.NUXT_PUBLIC_TURN_USERNAME || 'peercall',
      ratePerMinute: parseFloat(process.env.NUXT_PUBLIC_RATE_PER_MINUTE || '0.10'),
      // Ethereum / Base
      ethChainId: parseInt(process.env.NUXT_PUBLIC_ETH_CHAIN_ID || '84532'),
      ethNetworkName: process.env.NUXT_PUBLIC_ETH_NETWORK_NAME || 'Base Sepolia',
      ethExplorer: process.env.NUXT_PUBLIC_ETH_EXPLORER || 'https://sepolia.basescan.org',
      escrowContractAddress: process.env.NUXT_PUBLIC_ESCROW_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000',
      ethUsdPrice: parseFloat(process.env.NUXT_PUBLIC_ETH_USD_PRICE || '3000'),
    },
  },

  // ─── Nitro (server) ─────────────────────────────────────────────────────────
  nitro: {
    experimental: {
      websocket: true,
    },
  },

  // ─── CSS ────────────────────────────────────────────────────────────────────
  css: ['@mdi/font/css/materialdesignicons.min.css'],
})
