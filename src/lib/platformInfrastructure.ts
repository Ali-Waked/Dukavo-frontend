import type {
  EmailProviderPayload,
  InfrastructureCatalogEntry,
  InfrastructureCatalogue,
  InfrastructureCatalogueResponse,
  InfrastructureConfigValues,
  InfrastructureFieldDescriptor,
  InfrastructureKind,
  InfrastructureNamedOption,
  InfrastructureProviderPayload,
  InfrastructureTestResult,
} from '@/types/infrastructure'

/**
 * Pure rules for the Platform Owner integration centre.
 *
 * Nothing in this module imports Vue, the router, Pinia or the HTTP client, so
 * path mapping and the "secret fields are write-only" rule can be tested with
 * the Node runner. The catalogue remains the only source of adapter fields: a
 * value for a field the server did not declare is never sent.
 */

export const INFRASTRUCTURE_API_BASE = '/platform/infrastructure'
export const INFRASTRUCTURE_WEB_BASE = '/platform/settings/infrastructure'

/** Endpoint fragments under the API base; the shared client prefixes /api/v1. */
export const INFRASTRUCTURE_ENDPOINTS = {
  catalog: '/providers',
  email: '/email-providers',
  storage: '/storage-providers',
  health: '/health',
  history: '/history',
} as const

/** Until the catalogue loads, no write action is offered. */
export const INFRASTRUCTURE_DEFAULT_PERMISSIONS = {
  view: false,
  update: false,
  secrets: false,
  test: false,
} as const

export const INFRASTRUCTURE_CHILD_ROUTES = [
  {
    key: 'email',
    path: 'email',
    name: 'platform.settings.infrastructure.email',
    titleKey: 'pageTitle.infrastructure.email',
  },
  {
    key: 'storage',
    path: 'storage',
    name: 'platform.settings.infrastructure.storage',
    titleKey: 'pageTitle.infrastructure.storage',
  },
  {
    key: 'health',
    path: 'health',
    name: 'platform.settings.infrastructure.health',
    titleKey: 'pageTitle.infrastructure.health',
  },
  {
    key: 'history',
    path: 'history',
    name: 'platform.settings.infrastructure.history',
    titleKey: 'pageTitle.infrastructure.history',
  },
] as const

export type InfrastructureChildKey = (typeof INFRASTRUCTURE_CHILD_ROUTES)[number]['key']

export const INFRASTRUCTURE_OVERVIEW_ROUTE = {
  key: 'overview',
  path: 'overview',
  name: 'platform.settings.infrastructure.overview',
  titleKey: 'pageTitle.infrastructure.overview',
} as const

export function infrastructureWebPath(key?: InfrastructureChildKey | 'overview'): string {
  return key ? `${INFRASTRUCTURE_WEB_BASE}/${key}` : INFRASTRUCTURE_WEB_BASE
}

/** The child opened when someone follows the Infrastructure link in the rail. */
export const INFRASTRUCTURE_DEFAULT_CHILD: InfrastructureChildKey = 'email'

/* ------------------------------------------------------------------ helpers */

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function firstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.length > 0) return value
    if (typeof value === 'number') return String(value)
  }

  return undefined
}

/** Readable fallback for a key when a catalogue entry omits its label. */
export function humanizeKey(key: string): string {
  return key.replace(/[_-]+/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase())
}

/**
 * Turn whatever shape the catalogue uses into one descriptor shape.
 * A bare string is accepted because several drivers only need a field name.
 */
export function normaliseFieldDescriptor(raw: unknown): InfrastructureFieldDescriptor | null {
  if (typeof raw === 'string') {
    const key = raw.trim()

    return key
      ? { key, label: humanizeKey(key), secret: false, required: false, type: 'text', help: '' }
      : null
  }

  if (!isRecord(raw)) return null

  const key = firstString(raw.key, raw.name, raw.field)
  if (!key) return null

  const secret = raw.secret ?? raw.is_secret ?? raw.sensitive
  const required = raw.required ?? raw.is_required
  const type = firstString(raw.type, raw.input_type) ?? (secret ? 'password' : 'text')

  return {
    key,
    label: firstString(raw.label, raw.label_en, raw.title) ?? humanizeKey(key),
    label_ar: firstString(raw.label_ar),
    secret: Boolean(secret),
    required: Boolean(required),
    type,
    help: firstString(raw.help, raw.description, raw.hint, raw.placeholder) ?? '',
    ...(firstString(raw.placeholder) ? { placeholder: firstString(raw.placeholder) } : {}),
  }
}

function normaliseFields(raw: unknown): InfrastructureFieldDescriptor[] {
  if (!Array.isArray(raw)) return []

  return raw
    .map((entry) => normaliseFieldDescriptor(entry))
    .filter((entry): entry is InfrastructureFieldDescriptor => entry !== null)
}

function normaliseCapabilities(raw: unknown): Record<string, unknown> {
  if (Array.isArray(raw)) {
    return Object.fromEntries(raw.filter((item) => typeof item === 'string').map((item) => [item, true]))
  }

  return isRecord(raw) ? raw : {}
}

function normaliseEntry(raw: unknown): InfrastructureCatalogEntry | null {
  if (!isRecord(raw)) return null

  const driver = firstString(raw.driver, raw.key, raw.value)
  if (!driver) return null

  return {
    driver,
    label: firstString(raw.label, raw.name) ?? humanizeKey(driver),
    label_ar: firstString(raw.label_ar) ?? '',
    credentials: normaliseFields(raw.credentials),
    settings: normaliseFields(raw.settings),
    capabilities: normaliseCapabilities(raw.capabilities),
  }
}

/** Catalogue entries are taken verbatim from the server, in server order. */
export function normaliseCatalogue(raw: unknown): InfrastructureCatalogue {
  const source = isRecord(raw) ? raw : {}
  const list = (value: unknown): InfrastructureCatalogEntry[] =>
    Array.isArray(value)
      ? value.map((entry) => normaliseEntry(entry)).filter((entry): entry is InfrastructureCatalogEntry => entry !== null)
      : []

  return { email: list(source.email), storage: list(source.storage) }
}

export function normaliseCatalogueResponse(raw: InfrastructureCatalogueResponse): InfrastructureCatalogueResponse {
  return { ...raw, catalog: normaliseCatalogue(raw.catalog) }
}

export function catalogueEntries(
  catalogue: InfrastructureCatalogue,
  kind: InfrastructureKind,
): InfrastructureCatalogEntry[] {
  return kind === 'email' ? catalogue.email : catalogue.storage
}

/** All fields an adapter declares, in the order the server supplied them. */
export function providerFields(entry: InfrastructureCatalogEntry | null): InfrastructureFieldDescriptor[] {
  if (!entry) return []

  return [...entry.credentials, ...entry.settings]
}

/**
 * Build the write payload from local form state.
 *
 * Secret values are write-only: an empty input is omitted, which tells the API
 * to keep the value it already holds. Unknown keys are dropped so a stale form
 * can never push a field into an adapter that does not implement it.
 */
export function buildProviderConfig(
  fields: InfrastructureFieldDescriptor[],
  values: InfrastructureConfigValues,
): InfrastructureConfigValues {
  const config: InfrastructureConfigValues = {}

  for (const field of fields) {
    const value = values[field.key]
    if (value === undefined) continue

    if (field.secret) {
      // Check the trimmed value, but send the original — a password may
      // legitimately begin or end with whitespace.
      if (value.trim() === '') continue
      config[field.key] = value
      continue
    }

    config[field.key] = value
  }

  return config
}

export function buildProviderPayload(options: {
  kind: InfrastructureKind
  name: string
  driver: string
  enabled: boolean
  isDefault: boolean
  selections: string[]
  values: InfrastructureConfigValues
  entry: InfrastructureCatalogEntry | null
}): InfrastructureProviderPayload {
  const config = buildProviderConfig(providerFields(options.entry), options.values)
  const common = {
    name: options.name.trim(),
    driver: options.driver,
    enabled: options.enabled,
    is_default: options.isDefault,
    config,
  }

  return options.kind === 'email'
    ? { ...common, purposes: [...options.selections] }
    : { ...common, categories: [...options.selections] }
}

export function buildEmailProviderPayload(options: Omit<Parameters<typeof buildProviderPayload>[0], 'kind'>): EmailProviderPayload {
  return buildProviderPayload({ ...options, kind: 'email' })
}

/* --------------------------------------------------------------- presentation */

export type InfrastructureTone =
  | 'neutral'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'accent'

const TONES: readonly string[] = ['neutral', 'brand', 'success', 'warning', 'danger', 'info', 'accent']

/** Unknown server tones degrade to neutral rather than breaking a badge. */
export function infrastructureTone(tone: string | null | undefined): InfrastructureTone {
  return tone && TONES.includes(tone) ? (tone as InfrastructureTone) : 'neutral'
}

/** Alerts have a smaller palette than badges; map every badge tone onto one. */
export function infrastructureAlertTone(
  tone: string | null | undefined,
): 'info' | 'success' | 'warning' | 'danger' {
  if (tone === 'success') return 'success'
  if (tone === 'warning' || tone === 'accent') return 'warning'
  if (tone === 'danger') return 'danger'

  return 'info'
}

export function localisedOption(option: InfrastructureNamedOption | undefined, locale: string): string {
  if (!option) return ''
  if (locale === 'ar' && option.label_ar) return option.label_ar

  return option.label || option.value
}

export function localisedField(field: InfrastructureFieldDescriptor, locale: string): string {
  if (locale === 'ar' && field.label_ar) return field.label_ar

  return field.label || humanizeKey(field.key)
}

export function driverLabel(
  entry: InfrastructureCatalogEntry | null | undefined,
  driver: string,
  locale: string,
): string {
  if (!entry) return humanizeKey(driver)

  return locale === 'ar' && entry.label_ar ? entry.label_ar : entry.label || humanizeKey(driver)
}

export function labelList(values: string[] | undefined, options: InfrastructureNamedOption[], locale: string): string[] {
  return (values ?? []).map((value) => localisedOption(options.find((option) => option.value === value), locale) || value)
}

/** Storage adapters prove upload, read and delete independently. */
export const STORAGE_VERIFICATIONS = ['upload', 'read', 'delete'] as const
export type StorageVerification = (typeof STORAGE_VERIFICATIONS)[number]

function succeeded(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value > 0
  if (typeof value === 'string') return /^(ok|pass|passed|success|successful|true|yes)$/i.test(value.trim())

  if (isRecord(value)) {
    const state = firstString(value.state, value.status, value.result)
    if (state) return succeeded(state)

    return value.ok === true || value.success === true
  }

  return false
}

export function verificationChecks(
  result: InfrastructureTestResult | null,
): Array<{ key: StorageVerification; passed: boolean }> {
  if (!result?.metadata) return []

  return STORAGE_VERIFICATIONS
    .filter((key) => Object.prototype.hasOwnProperty.call(result.metadata, key))
    .map((key) => ({ key, passed: succeeded(result.metadata?.[key]) }))
}

const SENSITIVE_KEY = /(secret|password|passphrase|token|api[_-]?key|credential|private[_-]?key)/i

/**
 * The audit endpoint redacts values, but a defensive filter here stops an
 * unexpectedly verbose metadata object from putting a credential on screen.
 */
export function visibleHistoryMetadata(metadata: Record<string, unknown> | null): Array<[string, string]> {
  if (!metadata) return []

  return Object.entries(metadata)
    .filter(([key]) => !SENSITIVE_KEY.test(key))
    .filter(([, value]) => value !== null && value !== undefined && typeof value !== 'object')
    .map(([key, value]) => [key.replace(/[_-]+/g, ' '), String(value)])
}

export function historyActionTone(action: string): 'brand' | 'neutral' | 'danger' {
  if (/(created|registered|installed)/i.test(action)) return 'brand'
  if (/(deleted|removed|revoked|failed)/i.test(action)) return 'danger'

  return 'neutral'
}
