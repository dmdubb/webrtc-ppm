<!-- pages/auth/login.vue -->
<template>
  <div>
    <v-card rounded="xl" elevation="4">
      <v-card-text class="pa-8">
        <div class="text-h5 font-weight-bold text-center mb-6">Welcome back</div>

        <v-form ref="formRef" @submit.prevent="submit">
          <v-text-field
            v-model="email"
            label="Email"
            type="email"
            prepend-inner-icon="mdi-email-outline"
            variant="outlined"
            rounded="lg"
            :rules="[rules.required, rules.email]"
            class="mb-3"
            autocomplete="email"
          />
          <v-text-field
            v-model="password"
            label="Password"
            :type="showPassword ? 'text' : 'password'"
            prepend-inner-icon="mdi-lock-outline"
            :append-inner-icon="showPassword ? 'mdi-eye-off' : 'mdi-eye'"
            variant="outlined"
            rounded="lg"
            :rules="[rules.required]"
            class="mb-6"
            autocomplete="current-password"
            @click:append-inner="showPassword = !showPassword"
          />

          <v-btn
            type="submit"
            color="primary"
            size="large"
            block
            :loading="isLoading"
            prepend-icon="mdi-login"
          >
            Sign In
          </v-btn>
        </v-form>
      </v-card-text>
    </v-card>

    <div class="text-center mt-4 text-body-2">
      Don't have an account?
      <NuxtLink to="/auth/register" class="text-primary">Create one</NuxtLink>
    </div>
  </div>
</template>

<script setup>
import { useAuthStore } from '~/stores/auth'
import { useSnackbarStore } from '~/stores/snackbar'

definePageMeta({ layout: 'auth' })

useSeoMeta({ title: 'Sign In – PeerCall' })

const authStore = useAuthStore()
const snackbar = useSnackbarStore()
const router = useRouter()
const route = useRoute()

const formRef = ref(null)
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const isLoading = ref(false)

const rules = {
  required: v => !!v || 'Required',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'Invalid email',
}

const submit = async () => {
  const { valid } = await formRef.value.validate()
  if (!valid) return

  isLoading.value = true
  try {
    await authStore.login(email.value, password.value)
    snackbar.success('Welcome back!')
    await router.push(route.query.redirect || '/dashboard')
  } catch (err) {
    snackbar.error(err.data?.message || 'Login failed')
  } finally {
    isLoading.value = false
  }
}
</script>
