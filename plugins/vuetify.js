// plugins/vuetify.js
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'

export default defineNuxtPlugin(nuxtApp => {
  const vuetify = createVuetify({
    ssr: true,
    components,
    directives,
    theme: {
      defaultTheme: 'dark',
      themes: {
        dark: {
          dark: true,
          colors: {
            primary: '#7C4DFF',
            secondary: '#00BCD4',
            accent: '#FF4081',
            background: '#0D0D0D',
            surface: '#1A1A2E',
            'surface-variant': '#16213E',
            error: '#FF5252',
            info: '#2196F3',
            success: '#4CAF50',
            warning: '#FFC107',
          },
        },
        light: {
          dark: false,
          colors: {
            primary: '#6200EA',
            secondary: '#0097A7',
            accent: '#E91E63',
            background: '#F5F5F5',
            surface: '#FFFFFF',
            error: '#B00020',
            info: '#1565C0',
            success: '#2E7D32',
            warning: '#E65100',
          },
        },
      },
    },
  })

  nuxtApp.vueApp.use(vuetify)
})
