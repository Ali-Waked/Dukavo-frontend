<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  HardDrive,
  KeyRound,
  Link2Off,
  MessageSquare,
  Plus,
  Share2,
  Sparkles,
  type LucideIcon,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTabs, { type TabItem } from '@/components/ui/BaseTabs.vue'
import ConnectCalendarPanel from '@/components/connect/ConnectCalendarPanel.vue'
import ConnectConnectionItem from '@/components/connect/ConnectConnectionItem.vue'
import ConnectStateBadge from '@/components/connect/ConnectStateBadge.vue'
import { fetchStores } from '@/services/storeService'
import {
  connectProvider,
  disconnectConnectConnection,
  fetchConnectProvider,
  testConnectConnection,
  updateConnectConnection,
} from '@/services/connectService'
import {
  availabilityTone,
  isManagedElsewhere,
  localized,
  verificationTone,
} from '@/utils/connect'
import type { Store } from '@/types/catalogue'
import type {
  ConnectConnection,
  ConnectCredentialField,
  ConnectProviderDetail,
} from '@/types/connect'

/**
 * One provider: what it does, how to connect it, and what already exists.
 *
 * The wizard is step data from the server. Until an operator publishes written
 * steps, the API returns an outline generated from verified provider metadata —
 * never invented instructions. Credentials are write-only; a blank secret keeps
 * the stored value.
 */
const route = useRoute()
const router = useRouter()
const { t, locale, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('integrations.manage'))

const providerKey = computed(() => String(route.params.provider ?? ''))

const loading = ref(true)
const loadError = ref<string | null>(null)
const detail = ref<ConnectProviderDetail | null>(null)
const stores = ref<Store[]>([])
const tab = ref('overview')

const arabic = computed(() => locale.value === 'ar')

function applyTabFromQuery(): void {
  const requested = route.query.tab
  if (typeof requested !== 'string') {
    return
  }

  if (['overview', 'guide', 'connections', 'calendar'].includes(requested)) {
    tab.value = requested
  }
}

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'messages-square': MessageSquare,
  'share-2': Share2,
  sparkles: Sparkles,
  calendar: Calendar,
  'credit-card': CreditCard,
  'hard-drive': HardDrive,
}

const categoryIcon = computed<LucideIcon>(
  () => CATEGORY_ICONS[detail.value?.category_icon ?? ''] ?? Sparkles,
)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

const providerName = computed(() =>
  localized(detail.value?.name, detail.value?.name_ar, arabic.value),
)

const summary = computed(() =>
  localized(detail.value?.summary, detail.value?.summary_ar, arabic.value),
)

const value = computed(() => localized(detail.value?.value, detail.value?.value_ar, arabic.value))

const categoryLabel = computed(() =>
  localized(detail.value?.category_label, detail.value?.category_label_ar, arabic.value),
)

const setupTypeLabel = computed(() =>
  localized(detail.value?.setup_type_label, detail.value?.setup_type_label_ar, arabic.value),
)

const difficultyLabel = computed(() =>
  localized(detail.value?.difficulty_label, detail.value?.difficulty_label_ar, arabic.value),
)

const availabilityLabel = computed(() =>
  localized(detail.value?.availability_label, detail.value?.availability_label_ar, arabic.value),
)

const availabilityReason = computed(() => {
  const reason = detail.value?.availability_reason
  if (!reason) return ''
  return arabic.value ? reason.ar : reason.en
})

const manageInModule = computed(() => isManagedElsewhere(detail.value?.source ?? ''))
const platformOwned = computed(() => detail.value?.ownership === 'platform')

// A provider Dukavo already supplies (a platform AI key) is read-only for the
// merchant unless the platform opens bring-your-own-key; the API reports that
// as `connectable: false` while keeping the provider available.
const platformManaged = computed(
  () => detail.value?.managed_by_platform === true && detail.value?.connectable !== true,
)

const canStartConnection = computed(
  () =>
    canManage.value &&
    detail.value !== null &&
    detail.value.connectable &&
    !manageInModule.value &&
    !platformOwned.value,
)

// The server decides whether the plan allows this provider. When it refuses,
// it also returns the merchant-facing reason, which is shown verbatim rather
// than reconstructed in the browser.
const connectBlockedReason = computed(() => {
  const reason = detail.value?.connectable_reason
  if (!reason || detail.value?.connectable) return ''
  return arabic.value ? reason.ar : reason.en
})

const isCalendarProvider = computed(() => detail.value?.key === 'google_calendar')

const calendarConnectionId = computed<number | null>(() => {
  const connection = connections.value.find((entry) => entry.source === 'calendar')
  return connection ? connection.id : null
})

const connections = computed<ConnectConnection[]>(() => detail.value?.connections ?? [])
const guide = computed(() => detail.value?.guide ?? null)

const tabs = computed<TabItem[]>(() => {
  const items: TabItem[] = [
    { key: 'overview', label: t('connect.tabs.overview') },
    { key: 'guide', label: t('connect.tabs.guide'), count: guide.value?.steps.length ?? 0 },
    { key: 'connections', label: t('connect.tabs.connections'), count: connections.value.length },
  ]

  if (isCalendarProvider.value) {
    items.push({ key: 'calendar', label: t('connect.tabs.calendar') })
  }

  return items
})

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    detail.value = await fetchConnectProvider(providerKey.value)
    await consumeCallback()
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

/**
 * Google returns to the SPA with `connect=success|error`. The result is shown
 * once and the query is cleared, so a refresh does not replay a stale outcome.
 */
async function consumeCallback(): Promise<void> {
  const result = route.query.connect
  if (typeof result !== 'string') return

  if (result === 'success') {
    toast.success(t('connect.oauth.success'))
    tab.value = 'connections'
  } else {
    const reason = typeof route.query.reason === 'string' ? route.query.reason : ''
    toast.error(reason !== '' ? t('connect.oauth.failedReason', { reason }) : t('connect.oauth.failed'))
  }

  const query = { ...route.query }
  delete query.connect
  delete query.reason
  await router.replace({ query })
}

async function loadStores(): Promise<void> {
  try {
    stores.value = await fetchStores()
  } catch {
    stores.value = []
  }
}

/* ------------------------------------------------------------------ connect */

const connectOpen = ref(false)
const connectError = ref<string | null>(null)
const connectFields = ref<Record<string, string[]>>({})
const connecting = ref(false)
const connectName = ref('')
const connectStoreId = ref('')
const connectCredentials = reactive<Record<string, string>>({})

const storeOptions = computed(() => [
  { value: '', label: t('connect.allStores') },
  ...stores.value.map((store) => ({ value: store.id, label: store.name })),
])

/** Scope rows are informational, not inputs. */
const connectCredentialFields = computed<ConnectCredentialField[]>(() =>
  (detail.value?.credential_fields ?? []).filter((field) => field.type !== 'scope'),
)

const oauthProvider = computed(() => detail.value?.setup_type === 'oauth')

function resetCredentials(target: Record<string, string>): void {
  for (const key of Object.keys(target)) delete target[key]
}

function openConnect(): void {
  if (!detail.value) return

  connectError.value = null
  connectFields.value = {}
  connectName.value = providerName.value
  connectStoreId.value = ''
  resetCredentials(connectCredentials)
  connectOpen.value = true
}

async function submitConnect(): Promise<void> {
  if (!detail.value || connecting.value) return

  connectError.value = null
  connectFields.value = {}

  const credentials: Record<string, string> = {}
  for (const field of connectCredentialFields.value) {
    const value = (connectCredentials[field.key] ?? '').trim()
    if (value !== '') credentials[field.key] = value
  }

  connecting.value = true

  try {
    const result = await connectProvider(detail.value.key, {
      name: connectName.value.trim() === '' ? null : connectName.value.trim(),
      store_id: connectStoreId.value === '' ? null : Number(connectStoreId.value),
      credentials,
    })

    if (result.pending && result.authorization_url) {
      // The provider must show its own consent screen; the callback returns
      // to this page with a one-time result.
      window.location.assign(result.authorization_url)
      return
    }

    connectOpen.value = false
    toast.success(t('connect.connectSuccess'))
    tab.value = 'connections'
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      connectFields.value = caught.fields ?? {}
      connectError.value = caught.message
    } else {
      connectError.value = errorMessage(caught)
    }
  } finally {
    connecting.value = false
  }
}

/* --------------------------------------------------------------------- edit */

const editOpen = ref(false)
const editConnection = ref<ConnectConnection | null>(null)
const editError = ref<string | null>(null)
const editFields = ref<Record<string, string[]>>({})
const editSaving = ref(false)
const editName = ref('')
const editStoreId = ref('')
const editCredentials = reactive<Record<string, string>>({})

const editCredentialFields = computed<ConnectCredentialField[]>(() =>
  (editConnection.value?.credential_fields ?? []).filter((field) => field.type !== 'scope'),
)

function openEdit(connection: ConnectConnection): void {
  editConnection.value = connection
  editError.value = null
  editFields.value = {}
  editName.value = connection.account_label ?? ''
  editStoreId.value = connection.store_id ? String(connection.store_id) : ''
  resetCredentials(editCredentials)
  editOpen.value = true
}

async function submitEdit(): Promise<void> {
  const connection = editConnection.value
  if (!connection || !detail.value || editSaving.value) return

  editError.value = null
  editFields.value = {}

  const credentials: Record<string, string> = {}
  for (const field of editCredentialFields.value) {
    const value = (editCredentials[field.key] ?? '').trim()
    if (value !== '') credentials[field.key] = value
  }

  editSaving.value = true

  try {
    await updateConnectConnection(detail.value.key, connection.id, {
      name: editName.value.trim() === '' ? null : editName.value.trim(),
      store_id: editStoreId.value === '' ? null : Number(editStoreId.value),
      credentials,
    })
    editOpen.value = false
    toast.success(t('connect.saved'))
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      editFields.value = caught.fields ?? {}
      editError.value = caught.message
    } else {
      editError.value = errorMessage(caught)
    }
  } finally {
    editSaving.value = false
  }
}

/* ------------------------------------------------------------------ actions */

const busyId = ref<number | null>(null)
const pendingDisconnect = ref<ConnectConnection | null>(null)
const disconnecting = ref(false)

async function test(connection: ConnectConnection): Promise<void> {
  if (!detail.value || busyId.value !== null) return
  busyId.value = connection.id

  try {
    const result = await testConnectConnection(detail.value.key, connection.id)

    if (['connected', 'operational'].includes(String(result.state))) {
      toast.success(t('connect.tested'))
    } else {
      toast.warning(result.error_message || t('connect.testNeedsAttention'))
    }

    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    busyId.value = null
  }
}

async function confirmDisconnect(): Promise<void> {
  const connection = pendingDisconnect.value
  if (!connection || !detail.value || disconnecting.value) return

  disconnecting.value = true

  try {
    await disconnectConnectConnection(detail.value.key, connection.id)
    pendingDisconnect.value = null
    toast.success(t('connect.disconnected'))
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    disconnecting.value = false
  }
}

function fieldHint(field: ConnectCredentialField): string {
  const help = localized(field.help, field.help_ar, arabic.value)
  const requirement = field.required ? t('connect.required') : t('connect.optional')
  const configured = field.configured ? ` · ${t('connect.configured')}` : ''

  return `${help} — ${requirement}${configured}`
}

onMounted(async () => {
  applyTabFromQuery()
  await Promise.all([load(), loadStores()])
})

watch(providerKey, () => {
  tab.value = 'overview'
  applyTabFromQuery()
  void load()
})

watch(
  () => route.query.tab,
  () => {
    applyTabFromQuery()
  },
)
</script>

<template>
  <div>
    <RouterLink
      to="/connect"
      class="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
    >
      <ArrowLeft class="size-4 rtl:rotate-180" aria-hidden="true" />
      {{ t('connect.backToMarketplace') }}
    </RouterLink>

    <BaseAlert v-if="loadError" tone="danger" class="mt-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-4">
      <BaseSkeleton block height="h-32" />
      <BaseSkeleton block height="h-64" />
    </div>

    <template v-else-if="detail">
      <header class="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div class="flex min-w-0 items-start gap-4">
          <span class="grid size-14 shrink-0 place-items-center rounded-2xl bg-surface-2 text-muted ring-1 ring-line">
            <component :is="categoryIcon" class="size-6" aria-hidden="true" />
          </span>

          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="text-h1 font-semibold tracking-tight text-ink">{{ providerName }}</h1>
              <BaseBadge :tone="availabilityTone(detail.availability)" dot>
                {{ availabilityLabel }}
              </BaseBadge>
              <ConnectStateBadge
                :label="detail.state_label"
                :label-ar="detail.state_label_ar"
                :tone="detail.state_tone"
                dot
              />
            </div>
            <p class="mt-1 text-caption text-subtle">
              {{ categoryLabel }}
              <template v-if="detail.estimated_minutes">
                · {{ t('connect.estimatedMinutes', { minutes: detail.estimated_minutes }) }}
              </template>
              · {{ difficultyLabel }}
            </p>
            <p class="mt-2 max-w-2xl text-body text-muted">{{ summary }}</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <BaseButton
            v-if="canStartConnection"
            :icon="Plus"
            @click="openConnect"
          >
            {{ t('connect.connect') }}
          </BaseButton>
          <BaseButton
            v-if="manageInModule"
            variant="secondary"
            :icon="CreditCard"
            to="/payments"
          >
            {{ t('connect.manageInModule') }}
          </BaseButton>
        </div>
      </header>

      <BaseAlert
        v-if="detail.availability_reason"
        :tone="detail.availability === 'awaiting_provider_access' ? 'info' : 'warning'"
        class="mt-4"
        :title="availabilityLabel"
      >
        {{ availabilityReason }}
      </BaseAlert>

      <BaseAlert
        v-else-if="platformOwned || platformManaged"
        tone="info"
        class="mt-4"
        :title="t('connect.platformManaged.title')"
      >
        {{ t('connect.platformManaged.body') }}
      </BaseAlert>

      <BaseAlert
        v-else-if="manageInModule"
        tone="info"
        class="mt-4"
        :title="t('connect.managedElsewhere.title')"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <span>{{ t('connect.managedElsewhere.body') }}</span>
          <BaseButton variant="secondary" size="sm" to="/payments">
            {{ t('connect.managedElsewhere.open') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <BaseAlert
        v-if="connectBlockedReason"
        tone="warning"
        class="mt-4"
        :title="t('connect.planBlocked.title')"
      >
        {{ connectBlockedReason }}
      </BaseAlert>

      <div class="mt-6">
        <BaseTabs v-model="tab" :tabs="tabs" />
      </div>

      <!-- Overview -->
      <div v-if="tab === 'overview'" class="mt-4 grid gap-4 lg:grid-cols-3">
        <section class="surface p-5 lg:col-span-2">
          <h2 class="text-h4 font-semibold text-ink">{{ t('connect.overview.valueTitle') }}</h2>
          <p class="mt-2 text-body text-muted">{{ value }}</p>

          <div v-if="detail.capabilities.length > 0" class="mt-5">
            <h3 class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ t('connect.capabilities') }}
            </h3>
            <ul class="mt-2 grid gap-2 sm:grid-cols-2">
              <li
                v-for="capability in detail.capabilities"
                :key="capability.key"
                class="flex items-start gap-2 text-sm text-muted"
              >
                <CheckCircle2 class="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                {{ localized(capability.label, capability.label_ar, arabic) }}
              </li>
            </ul>
          </div>

          <div v-if="detail.requirements.length > 0" class="mt-5">
            <h3 class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ t('connect.requirements') }}
            </h3>
            <ul class="mt-2 space-y-2">
              <li
                v-for="requirement in detail.requirements"
                :key="requirement.key"
                class="flex items-start gap-2 text-sm text-muted"
              >
                <KeyRound class="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
                {{ localized(requirement.label, requirement.label_ar, arabic) }}
              </li>
            </ul>
          </div>

          <div class="mt-5 grid gap-2 text-sm sm:grid-cols-2">
            <p class="text-muted">
              <span class="font-medium text-ink">{{ t('connect.setupType') }}:</span>
              {{ setupTypeLabel }}
            </p>
            <p class="text-muted">
              <span class="font-medium text-ink">{{ t('connect.difficulty') }}:</span>
              {{ difficultyLabel }}
            </p>
            <p class="text-muted">
              <span class="font-medium text-ink">{{ t('connect.connections') }}:</span>
              {{ detail.connection_count }}
            </p>
            <p class="text-muted">
              <span class="font-medium text-ink">{{ t('connect.guideSteps') }}:</span>
              {{ detail.step_count }}
            </p>
          </div>

          <p v-if="detail.notes" class="mt-5 rounded-lg border border-line bg-surface-2 p-3 text-sm text-muted">
            {{ detail.notes }}
          </p>
        </section>

        <section class="surface p-5">
          <h2 class="text-h4 font-semibold text-ink">{{ t('connect.officialLinks') }}</h2>
          <p class="mt-1 text-caption text-muted">{{ t('connect.officialLinksBody') }}</p>

          <ul v-if="detail.guide.links.length > 0" class="mt-3 space-y-3">
            <li v-for="link in detail.guide.links" :key="link.url" class="rounded-lg border border-line p-3">
              <a
                :href="link.url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink hover:underline"
              >
                {{ localized(link.label, link.label_ar, arabic) }}
                <ExternalLink class="size-3.5" aria-hidden="true" />
              </a>
              <p class="mt-1 text-caption text-muted">
                {{ localized(link.purpose, link.purpose_ar, arabic) }}
              </p>
              <div class="mt-1.5 flex flex-wrap items-center gap-2">
                <BaseBadge v-if="link.verification" :tone="verificationTone(link.verification)" size="sm">
                  {{ tDynamic('connect.verification', link.verification) }}
                </BaseBadge>
                <span v-if="link.last_verified_at" class="text-caption text-subtle">
                  {{ t('connect.verifiedOn', { date: link.last_verified_at }) }}
                </span>
              </div>
            </li>
          </ul>

          <p v-else class="mt-3 text-sm text-muted">{{ t('connect.noLinks') }}</p>
        </section>
      </div>

      <!-- Guide -->
      <div v-else-if="tab === 'guide'" class="mt-4 grid gap-4 lg:grid-cols-3">
        <section class="surface p-5 lg:col-span-2">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 class="text-h4 font-semibold text-ink">{{ t('connect.guide.title') }}</h2>
              <p class="mt-1 text-sm text-muted">{{ t('connect.guide.body', { provider: providerName }) }}</p>
            </div>
            <BaseBadge :tone="guide?.source === 'authored' ? 'success' : 'info'" size="sm">
              {{ guide?.source === 'authored' ? t('connect.guide.authored') : t('connect.guide.generated') }}
            </BaseBadge>
          </div>

          <BaseAlert
            v-if="guide?.source === 'generated'"
            tone="info"
            class="mt-4"
          >
            {{ t('connect.guide.generatedNote') }}
          </BaseAlert>

          <ol v-if="guide && guide.steps.length > 0" class="mt-5 space-y-5">
            <li
              v-for="(step, index) in guide.steps"
              :key="step.id ?? index"
              class="relative flex gap-4 ps-1"
            >
              <span class="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-ink">
                {{ index + 1 }}
              </span>
              <div class="min-w-0 flex-1 pb-5" :class="index < guide.steps.length - 1 ? 'border-b border-line' : ''">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-sm font-semibold text-ink">
                    {{ localized(step.title, step.title_ar, arabic) }}
                  </h3>
                  <BaseBadge v-if="step.requires_credential" tone="neutral" size="sm">
                    {{ t('connect.guide.needsCredential') }}
                  </BaseBadge>
                  <span v-if="step.estimated_minutes" class="text-caption text-subtle">
                    {{ t('connect.minutes', { minutes: step.estimated_minutes }) }}
                  </span>
                </div>
                <p class="mt-1 text-sm text-muted">
                  {{ localized(step.body, step.body_ar, arabic) }}
                </p>
                <a
                  v-if="step.external_url"
                  :href="step.external_url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink hover:underline"
                >
                  {{ localized(step.external_label, step.external_label_ar, arabic) || t('connect.guide.openLink') }}
                  <ExternalLink class="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </li>
          </ol>

          <BaseAlert v-else tone="info" class="mt-4">
            {{ t('connect.guide.noSteps') }}
          </BaseAlert>

          <div v-if="canStartConnection" class="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <BaseButton :icon="ArrowRight" @click="openConnect">
              {{ t('connect.guide.start') }}
            </BaseButton>
            <span class="text-caption text-muted">{{ t('connect.guide.startHint') }}</span>
          </div>
        </section>

        <section class="space-y-4">
          <div v-if="guide?.article" class="surface p-5">
            <h2 class="text-h4 font-semibold text-ink">{{ t('connect.guide.articleTitle') }}</h2>
            <p class="mt-2 text-sm font-medium text-ink">
              {{ localized(guide.article.title, guide.article.title_ar, arabic) }}
            </p>
            <p class="mt-1 text-sm text-muted">
              {{ localized(guide.article.excerpt, guide.article.excerpt_ar, arabic) }}
            </p>
            <BaseButton variant="secondary" size="sm" class="mt-3" :to="guide.article.url">
              {{ t('connect.guide.readArticle') }}
            </BaseButton>
          </div>

          <div v-if="canManage" class="surface p-5">
            <h2 class="text-h4 font-semibold text-ink">{{ t('connect.guide.helperTitle') }}</h2>
            <p class="mt-1 text-sm text-muted">{{ t('connect.guide.helperBody') }}</p>
            <BaseButton
              variant="secondary"
              size="sm"
              class="mt-3"
              :icon="Sparkles"
              to="/ai/assistant"
            >
              {{ t('connect.guide.askAssistant') }}
            </BaseButton>
          </div>

          <div v-if="detail.docs_url || detail.website_url" class="surface p-5">
            <h2 class="text-h4 font-semibold text-ink">{{ t('connect.guide.providerDocs') }}</h2>
            <div class="mt-2 flex flex-wrap gap-2">
              <a
                v-if="detail.website_url"
                :href="detail.website_url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex h-8 items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm font-medium text-ink shadow-xs hover:bg-surface-2"
              >
                <ExternalLink class="size-4" aria-hidden="true" />
                {{ t('connect.guide.website') }}
              </a>
              <a
                v-if="detail.docs_url"
                :href="detail.docs_url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex h-8 items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm font-medium text-ink shadow-xs hover:bg-surface-2"
              >
                <ExternalLink class="size-4" aria-hidden="true" />
                {{ t('connect.guide.docs') }}
              </a>
            </div>
          </div>
        </section>
      </div>

      <!-- Calendar -->
      <div v-else-if="tab === 'calendar'" class="mt-4">
        <ConnectCalendarPanel
          :connection-id="calendarConnectionId"
          :can-manage="canManage"
          @changed="load"
        />
      </div>

      <!-- Connections -->
      <div v-else class="mt-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-h4 font-semibold text-ink">{{ t('connect.connectionsTitle') }}</h2>
            <p class="mt-1 text-sm text-muted">{{ t('connect.connectionsBody') }}</p>
          </div>
          <BaseButton v-if="canStartConnection" :icon="Plus" size="sm" @click="openConnect">
            {{ t('connect.connect') }}
          </BaseButton>
        </div>

        <BaseEmptyState
          v-if="connections.length === 0"
          :icon="Link2Off"
          :title="t('connect.noConnections')"
          :description="t('connect.noConnectionsBody')"
        />

        <ConnectConnectionItem
          v-for="connection in connections"
          :key="`${connection.source}-${connection.id}`"
          :connection="connection"
          :provider-name="providerName"
          :can-manage="canManage"
          :busy="busyId === connection.id"
          @test="test"
          @edit="openEdit"
          @disconnect="pendingDisconnect = $event"
        />
      </div>
    </template>

    <!-- Connect -->
    <BaseModal
      :open="connectOpen"
      :title="t('connect.modal.title', { provider: providerName })"
      :description="t('connect.modal.body')"
      size="lg"
      @close="connectOpen = false"
    >
      <form class="space-y-4" @submit.prevent="submitConnect">
        <BaseAlert v-if="connectError" tone="danger">{{ connectError }}</BaseAlert>

        <BaseInput
          v-model="connectName"
          :label="t('connect.name')"
          :placeholder="providerName"
          :error="connectFields.name?.[0]"
        />

        <BaseSelect
          v-if="detail && detail.source !== 'ai'"
          v-model="connectStoreId"
          :label="t('connect.store')"
          :hint="t('connect.storeHint')"
          :options="storeOptions"
          :error="connectFields.store_id?.[0]"
        />

        <BaseAlert v-if="oauthProvider" tone="info">
          {{ t('connect.modal.oauthHint', { provider: providerName }) }}
        </BaseAlert>

        <fieldset v-if="connectCredentialFields.length > 0" class="space-y-4">
          <legend class="text-sm font-semibold text-ink">{{ t('connect.credentials') }}</legend>
          <p class="text-caption text-muted">{{ t('connect.credentialsHint') }}</p>

          <BaseInput
            v-for="field in connectCredentialFields"
            :key="field.key"
            v-model="connectCredentials[field.key]"
            :label="localized(field.label, field.label_ar, arabic)"
            :type="field.secret ? 'password' : 'text'"
            :placeholder="field.help"
            :hint="fieldHint(field)"
            :error="connectFields[`credentials.${field.key}`]?.[0]"
            autocomplete="off"
          />
        </fieldset>
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="connectOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="connecting" @click="submitConnect">
          {{ oauthProvider ? t('connect.modal.authorize') : t('connect.connect') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Edit -->
    <BaseModal
      :open="editOpen"
      :title="t('connect.editTitle')"
      :description="t('connect.editBody')"
      size="lg"
      @close="editOpen = false"
    >
      <form class="space-y-4" @submit.prevent="submitEdit">
        <BaseAlert v-if="editError" tone="danger">{{ editError }}</BaseAlert>

        <BaseInput
          v-model="editName"
          :label="t('connect.name')"
          :error="editFields.name?.[0]"
        />

        <BaseSelect
          v-if="detail && detail.source !== 'ai'"
          v-model="editStoreId"
          :label="t('connect.store')"
          :options="storeOptions"
          :error="editFields.store_id?.[0]"
        />

        <fieldset v-if="editCredentialFields.length > 0" class="space-y-4">
          <legend class="text-sm font-semibold text-ink">{{ t('connect.credentials') }}</legend>
          <p class="text-caption text-muted">{{ t('connect.editSecretHint') }}</p>

          <BaseInput
            v-for="field in editCredentialFields"
            :key="field.key"
            v-model="editCredentials[field.key]"
            :label="localized(field.label, field.label_ar, arabic)"
            :type="field.secret ? 'password' : 'text'"
            :placeholder="field.configured && field.secret ? t('connect.secretPlaceholder') : field.help"
            :hint="fieldHint(field)"
            :error="editFields[`credentials.${field.key}`]?.[0]"
            autocomplete="off"
          />
        </fieldset>
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="editOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="editSaving" @click="submitEdit">{{ t('action.save') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Disconnect -->
    <BaseModal
      :open="pendingDisconnect !== null"
      :title="t('connect.disconnectTitle', { name: pendingDisconnect?.account_label ?? providerName })"
      :description="t('connect.disconnectBody')"
      size="sm"
      @close="pendingDisconnect = null"
    >
      <template #footer>
        <BaseButton variant="ghost" @click="pendingDisconnect = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="disconnecting" @click="confirmDisconnect">
          {{ t('connect.disconnect') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
