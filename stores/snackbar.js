// stores/snackbar.js
import { defineStore } from 'pinia'

export const useSnackbarStore = defineStore('snackbar', () => {
  const isVisible = ref(false)
  const message = ref('')
  const color = ref('info')
  const timeout = ref(4000)

  const show = (msg, options = {}) => {
    message.value = msg
    color.value = options.color ?? 'info'
    timeout.value = options.timeout ?? 4000
    isVisible.value = true
  }

  const success = (msg, options = {}) => show(msg, { ...options, color: 'success' })
  const error = (msg, options = {}) => show(msg, { ...options, color: 'error' })
  const warning = (msg, options = {}) => show(msg, { ...options, color: 'warning' })
  const info = (msg, options = {}) => show(msg, { ...options, color: 'info' })

  const hide = () => {
    isVisible.value = false
  }

  return { isVisible, message, color, timeout, show, success, error, warning, info, hide }
})
