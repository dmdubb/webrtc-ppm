<!-- pages/auth/register.vue -->
<template>
  <div>
    <v-card rounded="xl" elevation="4">
      <v-card-text class="pa-8">
        <div class="text-h5 font-weight-bold text-center mb-6">Create your account</div>

        <v-form ref="formRef" @submit.prevent="submit">
          <v-text-field
            v-model="name"
            label="Full name"
            prepend-inner-icon="mdi-account-outline"
            variant="outlined"
            rounded="lg"
            :rules="[rules.required]"
            class="mb-3"
            autocomplete="name"
          />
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
            :rules="[rules.required, rules.minLength]"
            class="mb-3"
            autocomplete="new-password"
            @click:append-inner="showPassword = !showPassword"
          />

          <!-- Role selector -->
          <div class="mb-6">
            <div class="text-caption text-medium-emphasis mb-2">I want to…</div>
            <v-btn-toggle v-model="role" mandatory variant="outlined" rounded="lg" class="d-flex">
              <v-btn value="caller" class="flex-grow-1" prepend-icon="mdi-phone-outgoing">
                Join calls
              </v-btn>
              <v-btn value="host" class="flex-grow-1" prepend-icon="mdi-video">
                Host calls
              </v-btn>
            </v-btn-toggle>
          </div>

          <v-btn
            type="submit"
            color="primary"
            size="large"
            block
            :loading="isLoading"
            prepend-icon="mdi-rocket-launch"
          >
            Create Account
          </v-btn>
        </v-form>
      </v-card-text>
    </v-card>

    <div class="text-center mt-4 text-body-2">
      Already have an account?
      <NuxtLink to="/auth/login" class="text-primary">Sign in</NuxtLink>
    </div>
  </div>
</template>

<script setup>
import { useAuthStore } from '~/stores/auth'
import { useSnackbarStore } from '~/stores/snackbar'

definePageMeta({ layout: 'auth' })

useSeoMeta({ title: 'Create Account – PeerCall' })

const authStore = useAuthStore()
const snackbar = useSnackbarStore()
const router = useRouter()

const formRef = ref(null)
const name = ref('')
const email = ref('')
const password = ref('')
const role = ref('caller')
const showPassword = ref(false)
const isLoading = ref(false)

const rules = {
  required: v => !!v || 'Required',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'Invalid email',
  minLength: v => v?.length >= 8 || 'At least 8 characters',
}

const submit = async () => {
  const { valid } = await formRef.value.validate()
  if (!valid) return

  isLoading.value = true
  try {
    await authStore.register(name.value, email.value, password.value)
    snackbar.success('Account created! Welcome to PeerCall 🎉')
    await router.push('/dashboard')
  } catch (err) {
    snackbar.error(err.data?.message || 'Registration failed')
  } finally {
    isLoading.value = false
  }
}
</script>
