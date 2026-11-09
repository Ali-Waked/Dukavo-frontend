/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  /** Reverb application key. Empty disables the WebSocket and falls back to polling. */
  readonly VITE_REVERB_APP_KEY?: string
  /** Public host the browser connects to (defaults to the current host). */
  readonly VITE_REVERB_HOST?: string
  /** Public port (defaults to 443 for https and 80 for http). */
  readonly VITE_REVERB_PORT?: string
  /** `https` enables TLS; anything else uses plain `ws`. */
  readonly VITE_REVERB_SCHEME?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
