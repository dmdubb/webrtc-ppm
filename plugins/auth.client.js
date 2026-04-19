// plugins/auth.client.js
// Restore JWT session from localStorage on every page load (client-side only).
export default defineNuxtPlugin(() => {
  const authStore = useAuthStore()
  authStore.restoreSession()
})
