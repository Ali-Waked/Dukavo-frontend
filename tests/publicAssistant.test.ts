import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  forgetPublicAssistantThread,
  readActivePublicAssistantThread,
  readPublicAssistantThreadSessions,
  rememberActivePublicAssistantThread,
  rememberPublicAssistantThread,
  tokenForPublicAssistantThread,
} from '../src/lib/publicAssistantSession.ts'

/**
 * Guardrails for the anonymous website assistant.
 *
 * The widget lives at the application root and must stay invisible outside the
 * marketing tier. Tokens are session-scoped and travel only in a request header,
 * never in a URL or a long-lived browser store.
 */

const root = new URL('../', import.meta.url)

function source(path: string): string {
  return readFileSync(fileURLToPath(new URL(path, root)), 'utf8')
}

class MemoryStorage implements Storage {
  private values = new Map<string, string>()

  get length(): number {
    return this.values.size
  }

  clear(): void {
    this.values.clear()
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null
  }

  removeItem(key: string): void {
    this.values.delete(key)
  }

  setItem(key: string, value: string): void {
    this.values.set(key, String(value))
  }
}

function useMemoryStorage(): void {
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: new MemoryStorage(),
    configurable: true,
  })
}

const firstId = '11111111-1111-4111-8111-111111111111'
const secondId = '22222222-2222-4222-8222-222222222222'
const token = 'a'.repeat(64)

test('thread tokens are restored from the tab session only', () => {
  useMemoryStorage()

  rememberPublicAssistantThread(firstId, token)
  rememberActivePublicAssistantThread(firstId)

  assert.deepEqual(readPublicAssistantThreadSessions(), [{ id: firstId, token }])
  assert.equal(tokenForPublicAssistantThread(firstId), token)
  assert.equal(readActivePublicAssistantThread(), firstId)

  forgetPublicAssistantThread(firstId)

  assert.deepEqual(readPublicAssistantThreadSessions(), [])
  assert.equal(tokenForPublicAssistantThread(firstId), null)
  assert.equal(readActivePublicAssistantThread(), null)
})

test('malformed sessions are ignored and the thread index stays bounded', () => {
  useMemoryStorage()

  rememberPublicAssistantThread('not-a-uuid', token)
  rememberPublicAssistantThread(firstId, 'too-short')
  assert.deepEqual(readPublicAssistantThreadSessions(), [])

  for (let index = 1; index <= 6; index += 1) {
    const id = `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`
    rememberPublicAssistantThread(id, token.repeat(2))
  }

  const sessions = readPublicAssistantThreadSessions()
  assert.equal(sessions.length, 5)
  assert.equal(sessions[0]?.id, `00000000-0000-4000-8000-000000000002`)
})

test('the widget is mounted once and gated by marketing route metadata', () => {
  const app = source('src/App.vue')
  const router = source('src/router/index.ts')

  assert.equal((app.match(/<PublicAssistantWidget\b/g) ?? []).length, 1)
  assert.match(router, /component: MarketingLayout,\s*meta: \{ publicAssistant: true \}/)
  assert.match(router, /publicAssistant\?: boolean/)
  assert.match(router, /layout: 'auth', noindex: true/)
})

test('the public service uses the guest token header and the envelope token', () => {
  const service = source('src/services/assistantService.ts')
  const client = source('src/lib/axiosClient.ts')

  assert.match(service, /const PUBLIC_BASE = '\/public\/assistant'/)
  assert.match(service, /\$\{PUBLIC_BASE\}\/status/)
  assert.match(service, /\$\{PUBLIC_BASE\}\/conversations/)
  assert.match(service, /'X-Assistant-Token'/)
  assert.match(service, /postWithMeta/)
  assert.match(service, /meta\?\.guest_token/)
  assert.match(client, /postWithMeta/)
  assert.doesNotMatch(client, /localStorage/)
  assert.doesNotMatch(service, /localStorage/)
})

test('the widget reuses the existing composer and thread', () => {
  const widget = source('src/components/assistant/PublicAssistantWidget.vue')

  assert.match(widget, /AssistantComposer/)
  assert.match(widget, /AssistantMessageThread/)
  assert.match(widget, /fetchPublicAssistantStatus/)
  assert.match(widget, /suggested_questions/)
  assert.match(widget, /welcome_message/)
  assert.doesNotMatch(widget, /localStorage/)
  assert.doesNotMatch(widget, /Math\.random/)
  assert.doesNotMatch(widget, /mock/i)
})

test('English and Arabic ship every public assistant copy key', () => {
  const en = source('src/i18n/en.ts')
  const ar = source('src/i18n/ar.ts')

  const keys = [
    'publicAssistant.launcher',
    'publicAssistant.close',
    'publicAssistant.newConversation',
    'publicAssistant.suggestedQuestions',
    'publicAssistant.scopeNote',
    'publicAssistant.composerHint',
    'publicAssistant.statusError',
    'publicAssistant.error',
    'publicAssistant.tooLong',
  ]

  for (const key of keys) {
    assert.ok(en.includes(`'${key}':`), `${key} is missing from English`)
    assert.ok(ar.includes(`'${key}':`), `${key} is missing from Arabic`)
  }

  assert.match(en, /'publicAssistant\.launcher': 'Chat with \{name\}'/)
  assert.match(ar, /'publicAssistant\.launcher': 'تحدث مع \{name\}'/)
})
