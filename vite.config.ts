import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import { appendFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

/**
 * Points crawlers at the backend's `GET /sitemap.xml`: appends a `Sitemap:`
 * line to the built robots.txt when `VITE_API_URL` names the API origin.
 * Cross-host sitemaps are valid when robots.txt references them. Without the
 * variable (local builds) robots.txt is left exactly as `public/` ships it.
 */
function robotsSitemap(apiUrl: string | undefined): Plugin {
  let outDir = 'dist'
  return {
    name: 'dukavo-robots-sitemap',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const origin = apiUrl?.trim().replace(/\/+$/, '')
      const robots = resolve(outDir, 'robots.txt')
      if (origin && /^https?:\/\//.test(origin) && existsSync(robots)) {
        appendFileSync(robots, `\nSitemap: ${origin}/sitemap.xml\n`)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const backendUrl = env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:8000'

  return {
    plugins: [tailwindcss(), vue(), vueDevTools(), robotsSitemap(env.VITE_API_URL)],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        '/api': {
          target: backendUrl,
          changeOrigin: true,
        },
        // Sanctum's CSRF cookie endpoint lives outside /api. Without it the
        // browser holds no XSRF token and every stateful request is rejected
        // with 419 before it reaches the application.
        '/sanctum': {
          target: backendUrl,
          changeOrigin: true,
        },
        // Uploaded covers and other public-disk media are served by Laravel
        // from /storage. The SPA resolves relative media against the API
        // origin, so in development those URLs have to be proxied too.
        '/storage': {
          target: backendUrl,
          changeOrigin: true,
        },
      },
    },
    build: {
      // Route chunks are already split by the router's dynamic imports; keeping
      // the vendor chunks explicit stops a shared blob from changing on every
      // dependency bump. Vite 8 only accepts a function here.
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) {
              return undefined
            }
            if (
              id.includes('/vue/') ||
              id.includes('@vue/') ||
              id.includes('/pinia/') ||
              id.includes('/vue-router/') ||
              id.includes('@lucide/')
            ) {
              return 'vendor-core'
            }
            if (id.includes('/axios/')) {
              return 'vendor-http'
            }
            return 'vendor'
          },
        },
      },
    },
  }
})
