import assert from 'node:assert/strict'
import test from 'node:test'
import {
  INFRASTRUCTURE_API_BASE,
  INFRASTRUCTURE_CHILD_ROUTES,
  INFRASTRUCTURE_DEFAULT_CHILD,
  INFRASTRUCTURE_ENDPOINTS,
  INFRASTRUCTURE_WEB_BASE,
  buildProviderConfig,
  buildProviderPayload,
  driverLabel,
  humanizeKey,
  infrastructureTone,
  infrastructureAlertTone,
  infrastructureWebPath,
  normaliseCatalogue,
  normaliseFieldDescriptor,
  verificationChecks,
  visibleHistoryMetadata,
} from '../src/lib/platformInfrastructure.ts'
import type { InfrastructureFieldDescriptor } from '../src/types/infrastructure.ts'

function field(overrides: Partial<InfrastructureFieldDescriptor> = {}): InfrastructureFieldDescriptor {
  return {
    key: 'host',
    label: 'Host',
    secret: false,
    required: true,
    type: 'text',
    help: '',
    ...overrides,
  }
}

test('integration centre has the exact four child destinations and redirects to email', () => {
  assert.equal(INFRASTRUCTURE_WEB_BASE, '/platform/settings/infrastructure')
  assert.equal(INFRASTRUCTURE_DEFAULT_CHILD, 'email')
  assert.deepEqual(
    INFRASTRUCTURE_CHILD_ROUTES.map((route) => route.path),
    ['email', 'storage', 'health', 'history'],
  )
  assert.deepEqual(
    INFRASTRUCTURE_CHILD_ROUTES.map((route) => route.name),
    [
      'platform.settings.infrastructure.email',
      'platform.settings.infrastructure.storage',
      'platform.settings.infrastructure.health',
      'platform.settings.infrastructure.history',
    ],
  )
  assert.equal(infrastructureWebPath('storage'), '/platform/settings/infrastructure/storage')
  assert.equal(infrastructureWebPath(), '/platform/settings/infrastructure')
})

test('service endpoint fragments sit under the /platform/infrastructure API base', () => {
  assert.equal(INFRASTRUCTURE_API_BASE, '/platform/infrastructure')
  assert.deepEqual(INFRASTRUCTURE_ENDPOINTS, {
    catalog: '/providers',
    email: '/email-providers',
    storage: '/storage-providers',
    health: '/health',
    history: '/history',
  })
})

test('catalogue normalisation only keeps real drivers and tolerates server aliases', () => {
  const catalogue = normaliseCatalogue({
    email: [
      {
        driver: 'smtp',
        label: 'SMTP',
        credentials: [{ key: 'password', is_secret: true, help: 'App password' }, 'username'],
        settings: [{ name: 'port', input_type: 'number', required: true }],
        capabilities: ['tls', 'html'],
      },
      { label: 'Driver without a key' },
    ],
    storage: [
      {
        key: 's3',
        settings: [{ key: 'bucket', label_ar: 'الدلو' }],
        capabilities: { upload: true, delete: false },
      },
    ],
  })

  assert.deepEqual(catalogue.email.map((entry) => entry.driver), ['smtp'])
  assert.equal(catalogue.email[0].credentials[0].secret, true)
  assert.equal(catalogue.email[0].credentials[0].type, 'password')
  assert.equal(catalogue.email[0].credentials[1].label, 'Username')
  assert.equal(catalogue.email[0].settings[0].key, 'port')
  assert.deepEqual(catalogue.email[0].capabilities, { tls: true, html: true })
  assert.deepEqual(catalogue.storage[0].settings, [
    field({ key: 'bucket', label: 'Bucket', label_ar: 'الدلو', required: false }),
  ])
})

test('a bare or malformed field descriptor never becomes a form input', () => {
  assert.equal(normaliseFieldDescriptor('api_key')?.key, 'api_key')
  assert.equal(normaliseFieldDescriptor(null), null)
  assert.equal(normaliseFieldDescriptor({ label: 'No key' }), null)
  assert.equal(humanizeKey('s3_compatible'), 'S3 compatible')
})

test('blank secrets are omitted, non-secret blanks are kept and unknown keys are dropped', () => {
  const fields = [
    field({ key: 'host' }),
    field({ key: 'password', secret: true, required: true }),
    field({ key: 'token', secret: true, required: true }),
  ]
  const config = buildProviderConfig(fields, {
    host: '',
    password: '   ',
    token: '  real-token  ',
    stale_field: 'must not be sent',
  })

  assert.deepEqual(config, { host: '', token: '  real-token  ' })
})

test('payloads use purposes for email and categories for storage', () => {
  const entry = normaliseCatalogue({ email: [{ driver: 'ses', credentials: ['key'] }] }).email[0]
  const common = {
    name: ' Primary ',
    driver: 'ses',
    enabled: true,
    isDefault: false,
    selections: ['transactional'],
    values: { key: 'secret-value' },
    entry,
  }

  const email = buildProviderPayload({ ...common, kind: 'email' })
  const storage = buildProviderPayload({ ...common, kind: 'storage' })

  assert.equal(email.name, 'Primary')
  assert.deepEqual(email.purposes, ['transactional'])
  assert.equal('categories' in email, false)
  assert.deepEqual(storage.categories, ['transactional'])
  assert.equal('purposes' in storage, false)
  assert.deepEqual(storage.config, { key: 'secret-value' })
})

test('storage verification only reports checks the server actually returned', () => {
  const result = {
    state: 'connected',
    label: 'Connected',
    tone: 'success',
    summary: null,
    checked_at: null,
    metadata: { upload: true, read: 'ok', delete: false, latency_ms: 12 },
  }

  assert.deepEqual(verificationChecks(result), [
    { key: 'upload', passed: true },
    { key: 'read', passed: true },
    { key: 'delete', passed: false },
  ])
  assert.deepEqual(verificationChecks({ ...result, metadata: null }), [])
})

test('history metadata hides credential-like keys before rendering', () => {
  const pairs = visibleHistoryMetadata({
    driver: 'smtp',
    api_key: 'should-not-render',
    secret_hint: 'ab12',
    attempts: 2,
    payload: { nested: true },
  })

  assert.deepEqual(pairs, [
    ['driver', 'smtp'],
    ['attempts', '2'],
  ])
})

test('unknown health tones degrade safely and driver labels follow the locale', () => {
  assert.equal(infrastructureTone('success'), 'success')
  assert.equal(infrastructureTone('mystery'), 'neutral')
  assert.equal(infrastructureAlertTone('accent'), 'warning')
  assert.equal(infrastructureAlertTone('danger'), 'danger')

  const entry = normaliseCatalogue({
    email: [{ driver: 'resend', label: 'Resend', label_ar: 'رِسِند' }],
  }).email[0]

  assert.equal(driverLabel(entry, 'resend', 'en'), 'Resend')
  assert.equal(driverLabel(entry, 'resend', 'ar'), 'رِسِند')
  assert.equal(driverLabel(undefined, 'postmark', 'en'), 'Postmark')
})
