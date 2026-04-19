<!-- components/AppSnackbar.vue – Global toast notifications -->
<template>
  <v-snackbar
    v-model="snackbar.isVisible"
    :color="snackbar.color"
    :timeout="snackbar.timeout"
    location="bottom right"
    rounded="lg"
  >
    {{ snackbar.message }}
    <template #actions>
      <v-btn variant="text" icon="mdi-close" @click="snackbar.hide()" />
    </template>
  </v-snackbar>
</template>

<script setup>
import { useSnackbarStore } from '~/stores/snackbar'

const snackbar = useSnackbarStore()
</script>
