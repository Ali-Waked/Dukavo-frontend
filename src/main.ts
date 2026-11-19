import '@fontsource-variable/inter/index.css'
import '@fontsource/ibm-plex-sans-arabic/latin.css'
import '@fontsource/ibm-plex-sans-arabic/arabic.css'

import './assets/styles/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { ensureCsrfToken, apiOrigin } from '@/lib/axiosClient'
import { mountPublicAnalytics } from '@/composables/usePublicAnalytics'

declare global {
  interface Window {
    eruda?: { init: () => void }
  }
}

// Prime Sanctum's XSRF cookie before anything else — Laravel's stateful API
// rejects every request without it. It is idempotent and fire-and-forget; the
// interceptor re-primes automatically if the token ever rotates (419).
ensureCsrfToken()

const app = createApp(App)

app.use(createPinia())
app.use(router)

// Public analytics is mounted once, outside every component tree, so SPA route
// changes are observed even before the marketing layout is rendered.
mountPublicAnalytics({ apiOrigin, router })

app.mount('#app')

if (import.meta.env.DEV) {
  // Eruda stays reachable from the console, but its floating trigger is hidden
  // on every route: on small screens it covers content and tap targets.
  const hideErudaTrigger = () => {
    const widget = document.getElementById('eruda') as HTMLElement | null
    if (!widget) return

    widget.style.display = 'none'
    widget.setAttribute('aria-hidden', 'true')
  }

  const eruda = document.createElement('script')
  eruda.src = 'https://cdn.jsdelivr.net/npm/eruda'
  eruda.onload = () => {
    window.eruda?.init()
    hideErudaTrigger()
  }
  document.body.appendChild(eruda)

  router.afterEach(hideErudaTrigger)
  void router.isReady().then(hideErudaTrigger)
}