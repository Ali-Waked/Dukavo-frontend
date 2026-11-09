import Echo from 'laravel-echo'
import Pusher, { type AuthorizerCallback } from 'pusher-js'
import { apiOrigin, getAccessToken } from '@/lib/axiosClient'

/**
 * Laravel Echo over Laravel Reverb.
 *
 * Echo is created lazily: an installation that has no `VITE_REVERB_APP_KEY`
 * never opens a socket at all, and the notification store falls back to polling.
 * The key is the public application key, not a secret; the secret stays on the
 * server and is only used to sign the broadcast itself.
 *
 * Channel authorization goes through `POST /broadcasting/auth` on the Laravel
 * origin with the signed-in user's Sanctum bearer token. The authorizer is a
 * function rather than a static header because the token can rotate during a
 * session, and a stale header would silently stop authorising new subscriptions.
 */

type ConnectionListener = () => void

let echo: Echo<'reverb'> | null = null
const connectionListeners = new Set<ConnectionListener>()

function appKey(): string {
  return import.meta.env.VITE_REVERB_APP_KEY ?? ''
}

/** True when this build was given a Reverb key and may open a WebSocket. */
export function isRealtimeConfigured(): boolean {
  return appKey().length > 0
}

export function getEcho(): Echo<'reverb'> | null {
  if (!isRealtimeConfigured()) {
    return null
  }

  if (echo) {
    return echo
  }

  const secure = (import.meta.env.VITE_REVERB_SCHEME ?? 'https') === 'https'

  echo = new Echo<'reverb'>({
    broadcaster: 'reverb',
    key: appKey(),
    // Passing the constructor keeps the client bundler-friendly rather than
    // relying on a `window.Pusher` global that a strict ESM build would drop.
    Pusher,
    wsHost: import.meta.env.VITE_REVERB_HOST || window.location.hostname,
    wsPort: Number(import.meta.env.VITE_REVERB_PORT ?? (secure ? 443 : 80)),
    wssPort: Number(import.meta.env.VITE_REVERB_PORT ?? 443),
    forceTLS: secure,
    enabledTransports: ['ws', 'wss'],
    authEndpoint: `${apiOrigin}/broadcasting/auth`,
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: AuthorizerCallback): void => {
        const token = getAccessToken()

        fetch(`${apiOrigin}/broadcasting/auth`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ socket_id: socketId, channel_name: channel.name }),
        })
          .then(async (response) => {
            if (!response.ok) {
              throw new Error(`Channel authorization failed with status ${response.status}.`)
            }

            callback(null, await response.json())
          })
          .catch((error: unknown) => {
            callback(error instanceof Error ? error : new Error(String(error)), null)
          })
      },
    }),
  })

  // Pusher reconnects on its own. The store only needs to know when a fresh
  // connection is established so it can re-sync the badge it may have missed.
  echo.connector.pusher.connection.bind('connected', () => {
    for (const listener of connectionListeners) {
      listener()
    }
  })

  return echo
}

/** Register a callback for every successful (re)connection. */
export function onRealtimeConnected(listener: ConnectionListener): () => void {
  connectionListeners.add(listener)

  return () => connectionListeners.delete(listener)
}

/** Tear the socket down on sign-out so it cannot keep an authenticated channel. */
export function disconnectEcho(): void {
  echo?.disconnect()
  echo = null
}
