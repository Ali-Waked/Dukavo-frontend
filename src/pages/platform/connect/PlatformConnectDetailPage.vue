<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Link,
  Plus,
  Rocket,
  Save,
  Trash2,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTabs, { type TabItem } from '@/components/ui/BaseTabs.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import {
  fetchPlatformConnect,
  fetchPlatformConnectProvider,
  publishPlatformConnectGuide,
  savePlatformConnectGuide,
  savePlatformConnectLinks,
} from '@/services/connectService'
import { availabilityTone, localized, verificationTone } from '@/utils/connect'
import { formatDateTime } from '@/utils/format'
import { statusTone } from '@/utils/status'
import type {
  ConnectGuideStep,
  ConnectOfficialLink,
  PlatformConnectConnectionRow,
  PlatformConnectDetail,
  PlatformGuideLinkPayload,
  PlatformGuideStepPayload,
} from '@/types/connect'

/**
 * Platform editorial control for one provider.
 *
 * Steps are a draft until they are deliberately published, so a merchant in the
 * middle of a wizard never receives half a rewritten procedure. Links carry the
 * date and method of verification, and the console cannot present an unchecked
 * destination as confirmed.
 *
 * Tenant credentials never appear on this screen.
 */
interface EditableStep {
  key: string
  title: string
  title_ar: string
  body: string
  body_ar: string
  external_url: string
  external_label: string
  external_label_ar: string
  requires_credential: boolean
  estimated_minutes: string
}

interface EditableLink {
  key: string
  label: string
  label_ar: string
  purpose: string
  purpose_ar: string
  url: string
  verification: 'verified' | 'unverified' | 'blocked'
  last_verified_at: string
}

const route = useRoute()
const { t, locale, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('integrations_admin.manage'))
const arabic = computed(() => locale.value === 'ar')

const providerKey = computed(() => String(route.params.provider ?? ''))

/**
 * Kept in script rather than inline in the template: a literal `https://`
 * inside a Vue attribute confuses the template type-checker's scope analysis
 * for the rest of the v-for block.
 */
const urlPlaceholder = 'https://'

const loading = ref(true)
const loadError = ref<string | null>(null)
const detail = ref<PlatformConnectDetail | null>(null)
const connections = ref<PlatformConnectConnectionRow[]>([])
const tab = ref('guide')

let sequence = 0
function nextKey(): string {
  sequence += 1
  return `row-${sequence}`
}

const tabs = computed<TabItem[]>(() => [
  { key: 'guide', label: t('connect.platform.guideTab'), count: steps.value.length },
  { key: 'links', label: t('connect.platform.linksTab'), count: links.value.length },
  { key: 'connections', label: t('connect.platform.connectionsTab'), count: connections.value.length },
])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

/* --------------------------------------------------------------------- load */

function toEditableStep(step: ConnectGuideStep): EditableStep {
  return {
    key: nextKey(),
    title: step.title,
    title_ar: step.title_ar ?? '',
    body: step.body,
    body_ar: step.body_ar ?? '',
    external_url: step.external_url ?? '',
    external_label: step.external_label ?? '',
    external_label_ar: step.external_label_ar ?? '',
    requires_credential: step.requires_credential,
    estimated_minutes: step.estimated_minutes === null ? '' : String(step.estimated_minutes),
  }
}

function toEditableLink(link: ConnectOfficialLink): EditableLink {
  const verification = link.verification

  return {
    key: nextKey(),
    label: link.label,
    label_ar: link.label_ar ?? '',
    purpose: link.purpose,
    purpose_ar: link.purpose_ar ?? '',
    url: link.url,
    verification:
      verification === 'verified' || verification === 'blocked' ? verification : 'unverified',
    last_verified_at: link.last_verified_at ?? '',
  }
}

const steps = ref<EditableStep[]>([])
const links = ref<EditableLink[]>([])

function hydrate(next: PlatformConnectDetail): void {
  detail.value = next

  const sourceSteps = next.draft_steps.length > 0 ? next.draft_steps : next.guide.steps
  steps.value = sourceSteps.map(toEditableStep)

  const sourceLinks = next.guide.links.length > 0 ? next.guide.links : next.links
  links.value = sourceLinks.map(toEditableLink)
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const [nextDetail, overview] = await Promise.all([
      fetchPlatformConnectProvider(providerKey.value),
      fetchPlatformConnect(),
    ])

    hydrate(nextDetail)
    connections.value = overview.connections.filter(
      (row) => row.provider_key === providerKey.value,
    )
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

/* ------------------------------------------------------------------ provider */

const providerName = computed(() =>
  localized(detail.value?.name, detail.value?.name_ar, arabic.value),
)

const categoryLabel = computed(() =>
  localized(detail.value?.category_label, detail.value?.category_label_ar, arabic.value),
)

const availabilityLabel = computed(() =>
  localized(detail.value?.availability_label, detail.value?.availability_label_ar, arabic.value),
)

const hasDraft = computed(() => (detail.value?.draft_steps.length ?? 0) > 0)

/* --------------------------------------------------------------------- steps */

const guideError = ref<string | null>(null)
const savingGuide = ref(false)
const publishing = ref(false)
const publishOpen = ref(false)

function addStep(): void {
  steps.value.push({
    key: nextKey(),
    title: '',
    title_ar: '',
    body: '',
    body_ar: '',
    external_url: '',
    external_label: '',
    external_label_ar: '',
    requires_credential: false,
    estimated_minutes: '',
  })
}

function removeStep(index: number): void {
  steps.value.splice(index, 1)
}

function moveStep(index: number, direction: -1 | 1): void {
  const target = index + direction
  if (target < 0 || target >= steps.value.length) return

  const rows = [...steps.value]
  const moved = rows[index]
  const replaced = rows[target]
  if (!moved || !replaced) return

  rows[index] = replaced
  rows[target] = moved
  steps.value = rows
}

function stepPayload(): PlatformGuideStepPayload[] {
  return steps.value.map((step) => ({
    title: step.title.trim(),
    title_ar: step.title_ar.trim() === '' ? null : step.title_ar.trim(),
    body: step.body.trim(),
    body_ar: step.body_ar.trim() === '' ? null : step.body_ar.trim(),
    external_url: step.external_url.trim() === '' ? null : step.external_url.trim(),
    external_label: step.external_label.trim() === '' ? null : step.external_label.trim(),
    external_label_ar:
      step.external_label_ar.trim() === '' ? null : step.external_label_ar.trim(),
    requires_credential: step.requires_credential,
    estimated_minutes:
      step.estimated_minutes.trim() === '' ? null : Number(step.estimated_minutes),
  }))
}

async function saveDraft(): Promise<void> {
  if (savingGuide.value) return

  guideError.value = null

  if (steps.value.length === 0) {
    guideError.value = t('connect.platform.stepsRequired')
    return
  }

  savingGuide.value = true

  try {
    await savePlatformConnectGuide(providerKey.value, stepPayload())
    toast.success(t('connect.platform.draftSaved'))
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      guideError.value = caught.message
    } else {
      guideError.value = errorMessage(caught)
    }
  } finally {
    savingGuide.value = false
  }
}

async function publishGuide(): Promise<void> {
  if (publishing.value) return

  publishing.value = true
  guideError.value = null

  try {
    await publishPlatformConnectGuide(providerKey.value)
    publishOpen.value = false
    toast.success(t('connect.platform.publishedToast'))
    await load()
  } catch (caught) {
    publishOpen.value = false
    guideError.value = errorMessage(caught)
  } finally {
    publishing.value = false
  }
}

/* --------------------------------------------------------------------- links */

const linksError = ref<string | null>(null)
const savingLinks = ref(false)

function addLink(): void {
  links.value.push({
    key: nextKey(),
    label: '',
    label_ar: '',
    purpose: '',
    purpose_ar: '',
    url: '',
    verification: 'unverified',
    last_verified_at: '',
  })
}

function removeLink(index: number): void {
  links.value.splice(index, 1)
}

const verificationOptions = computed(() => [
  { value: 'verified', label: t('connect.verification.verified') },
  { value: 'unverified', label: t('connect.verification.unverified') },
  { value: 'blocked', label: t('connect.verification.blocked') },
])

function linkPayload(): PlatformGuideLinkPayload[] {
  return links.value.map((link) => ({
    label: link.label.trim(),
    label_ar: link.label_ar.trim() === '' ? null : link.label_ar.trim(),
    purpose: link.purpose.trim(),
    purpose_ar: link.purpose_ar.trim() === '' ? null : link.purpose_ar.trim(),
    url: link.url.trim(),
    verification: link.verification,
    last_verified_at: link.last_verified_at === '' ? null : link.last_verified_at,
  }))
}

async function saveLinks(): Promise<void> {
  if (savingLinks.value) return

  linksError.value = null
  savingLinks.value = true

  try {
    await savePlatformConnectLinks(providerKey.value, linkPayload())
    toast.success(t('connect.platform.linksSaved'))
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      linksError.value = caught.message
    } else {
      linksError.value = errorMessage(caught)
    }
  } finally {
    savingLinks.value = false
  }
}

/* --------------------------------------------------------------- connections */

function healthTone(health: string): BadgeTone {
  switch (health) {
    case 'connected':
      return 'success'
    case 'unavailable':
      return 'danger'
    case 'configuration_required':
    case 'invalid_credentials':
    case 'disconnected':
      return 'warning'
    case 'rate_limited':
      return 'info'
    default:
      return 'neutral'
  }
}

onMounted(() => {
  void load()
})

watch(providerKey, () => {
  tab.value = 'guide'
  void load()
})
</script>

<template>
  <div>
    <RouterLink
      to="/platform/connect"
      class="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
    >
      <ArrowLeft class="size-4 rtl:rotate-180" aria-hidden="true" />
      {{ t('connect.platform.back') }}
    </RouterLink>

    <BaseAlert v-if="loadError" tone="danger" class="mt-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-4">
      <BaseSkeleton block height="h-28" />
      <BaseSkeleton block height="h-72" />
    </div>

    <template v-else-if="detail">
      <header class="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-h1 font-semibold tracking-tight text-ink">{{ providerName }}</h1>
            <BaseBadge :tone="availabilityTone(detail.availability)" dot>
              {{ availabilityLabel }}
            </BaseBadge>
            <BaseBadge :tone="detail.platform_configured ? 'success' : 'warning'">
              {{ detail.platform_configured ? t('connect.platform.configured') : t('connect.platform.notConfigured') }}
            </BaseBadge>
          </div>
          <p class="mt-1 text-caption text-subtle">
            <span class="font-mono">{{ detail.key }}</span> · {{ categoryLabel }}
          </p>
          <p class="mt-2 max-w-2xl text-body text-muted">{{ detail.summary }}</p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <BaseButton
            variant="secondary"
            :icon="Link"
            :to="{ name: 'connect.providers.show', params: { provider: detail.key } }"
          >
            {{ t('connect.platform.viewMerchant') }}
          </BaseButton>
        </div>
      </header>

      <div class="mt-4 grid gap-4 sm:grid-cols-4">
        <div class="surface p-4">
          <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('connect.platform.connections') }}
          </p>
          <p class="mt-1 text-h2 font-semibold tabular-nums text-ink">{{ detail.connection_count }}</p>
        </div>
        <div class="surface p-4">
          <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('connect.platform.connected') }}
          </p>
          <p class="mt-1 text-h2 font-semibold tabular-nums text-ink">{{ detail.connected_count }}</p>
        </div>
        <div class="surface p-4">
          <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('connect.platform.failing') }}
          </p>
          <p class="mt-1 text-h2 font-semibold tabular-nums text-ink">{{ detail.failing_connections }}</p>
        </div>
        <div class="surface p-4">
          <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('connect.platform.publishedVersion') }}
          </p>
          <p class="mt-1 text-h2 font-semibold tabular-nums text-ink">
            {{ detail.published_version ?? '—' }}
          </p>
        </div>
      </div>

      <div class="mt-6">
        <BaseTabs v-model="tab" :tabs="tabs" />
      </div>

      <!-- Guide -->
      <section v-if="tab === 'guide'" class="mt-4 space-y-4">
        <div class="surface p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 class="text-h4 font-semibold text-ink">{{ t('connect.platform.guideTitle') }}</h2>
              <p class="mt-1 text-sm text-muted">{{ t('connect.platform.guideBody') }}</p>
            </div>
            <BaseBadge :tone="hasDraft ? 'warning' : 'neutral'" size="sm">
              {{ hasDraft ? t('connect.platform.draft') : t('connect.platform.noDraft') }}
            </BaseBadge>
          </div>

          <BaseAlert v-if="guideError" tone="danger" class="mt-3">{{ guideError }}</BaseAlert>

          <BaseAlert
            v-if="!hasDraft"
            tone="info"
            class="mt-3"
          >
            {{ t('connect.platform.noDraftHint') }}
          </BaseAlert>

          <div class="mt-4 space-y-4">
            <article
              v-for="(step, index) in steps"
              :key="step.key"
              class="rounded-xl border border-line p-4"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="text-sm font-semibold text-ink">
                  {{ t('connect.platform.stepNumber', { number: index + 1 }) }}
                </h3>
                <div class="flex items-center gap-1">
                  <BaseButton
                    variant="ghost"
                    size="sm"
                    :icon="ArrowUp"
                    :aria-label="t('connect.platform.moveUp')"
                    :disabled="index === 0"
                    @click="moveStep(index, -1)"
                  />
                  <BaseButton
                    variant="ghost"
                    size="sm"
                    :icon="ArrowDown"
                    :aria-label="t('connect.platform.moveDown')"
                    :disabled="index === steps.length - 1"
                    @click="moveStep(index, 1)"
                  />
                  <BaseButton
                    variant="ghost"
                    size="sm"
                    :icon="Trash2"
                    :aria-label="t('connect.platform.removeStep')"
                    @click="removeStep(index)"
                  />
                </div>
              </div>

              <div class="mt-3 grid gap-3 sm:grid-cols-2">
                <BaseInput v-model="step.title" :label="t('connect.platform.stepTitle')" required />
                <BaseInput v-model="step.title_ar" :label="t('connect.platform.stepTitleAr')" dir="rtl" />
                <BaseTextarea v-model="step.body" :label="t('connect.platform.stepBody')" :rows="3" required />
                <BaseTextarea v-model="step.body_ar" :label="t('connect.platform.stepBodyAr')" :rows="3" dir="rtl" />
                <BaseInput
                  v-model="step.external_url"
                  type="url"
                  :label="t('connect.platform.stepUrl')"
                  :placeholder="urlPlaceholder"
                />
                <BaseInput v-model="step.external_label" :label="t('connect.platform.stepLabel')" />
                <BaseInput v-model="step.external_label_ar" :label="t('connect.platform.stepLabelAr')" dir="rtl" />
                <BaseInput
                  v-model="step.estimated_minutes"
                  type="number"
                  min="1"
                  max="120"
                  :label="t('connect.platform.stepMinutes')"
                />
              </div>

              <BaseCheckbox
                v-model="step.requires_credential"
                class="mt-3"
                :label="t('connect.platform.stepCredential')"
              />
            </article>
          </div>

          <div class="mt-4 flex flex-wrap items-center gap-2">
            <BaseButton variant="secondary" :icon="Plus" @click="addStep">
              {{ t('connect.platform.addStep') }}
            </BaseButton>
          </div>

          <div class="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <BaseButton :icon="Save" :loading="savingGuide" :disabled="!canManage" @click="saveDraft">
              {{ t('connect.platform.saveDraft') }}
            </BaseButton>
            <BaseButton
              variant="secondary"
              :icon="Rocket"
              :disabled="!canManage || !hasDraft"
              @click="publishOpen = true"
            >
              {{ t('connect.platform.publish') }}
            </BaseButton>
            <span class="text-caption text-muted">{{ t('connect.platform.editorHint') }}</span>
          </div>
        </div>
      </section>

      <!-- Links -->
      <section v-else-if="tab === 'links'" class="mt-4 space-y-4">
        <div class="surface p-5">
          <h2 class="text-h4 font-semibold text-ink">{{ t('connect.platform.linksTitle') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('connect.platform.linksBody') }}</p>

          <BaseAlert v-if="linksError" tone="danger" class="mt-3">{{ linksError }}</BaseAlert>

          <BaseEmptyState
            v-if="links.length === 0"
            :icon="ExternalLink"
            :title="t('connect.platform.noLinks')"
            :description="t('connect.platform.noLinksBody')"
            compact
          />

          <div v-else class="mt-4 space-y-4">
            <article
              v-for="(link, index) in links"
              :key="link.key"
              class="rounded-xl border border-line p-4"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <BaseBadge :tone="verificationTone(link.verification)" size="sm">
                    {{ tDynamic('connect.verification', link.verification) }}
                  </BaseBadge>
                  <span class="text-caption text-subtle">#{{ index + 1 }}</span>
                </div>
                <BaseButton
                  variant="ghost"
                  size="sm"
                  :icon="Trash2"
                  :aria-label="t('connect.platform.removeLink')"
                  @click="removeLink(index)"
                />
              </div>

              <div class="mt-3 grid gap-3 sm:grid-cols-2">
                <BaseInput v-model="link.label" :label="t('connect.platform.linkLabel')" required />
                <BaseInput v-model="link.label_ar" :label="t('connect.platform.linkLabelAr')" dir="rtl" />
                <BaseInput v-model="link.purpose" :label="t('connect.platform.linkPurpose')" required />
                <BaseInput v-model="link.purpose_ar" :label="t('connect.platform.linkPurposeAr')" dir="rtl" />
                <BaseInput
                  v-model="link.url"
                  type="url"
                  :label="t('connect.platform.linkUrl')"
                  :placeholder="urlPlaceholder"
                  required
                />
                <BaseSelect
                  v-model="link.verification"
                  :label="t('connect.platform.linkVerification')"
                  :options="verificationOptions"
                />
                <BaseInput
                  v-model="link.last_verified_at"
                  type="date"
                  :label="t('connect.platform.linkVerifiedAt')"
                />
              </div>
            </article>
          </div>

          <div class="mt-4 flex flex-wrap items-center gap-2">
            <BaseButton variant="secondary" :icon="Plus" @click="addLink">
              {{ t('connect.platform.addLink') }}
            </BaseButton>
            <BaseButton :icon="Save" :loading="savingLinks" :disabled="!canManage" @click="saveLinks">
              {{ t('connect.platform.saveLinks') }}
            </BaseButton>
          </div>
        </div>
      </section>

      <!-- Connections -->
      <section v-else class="mt-4 space-y-4">
        <BaseEmptyState
          v-if="connections.length === 0"
          :icon="Link"
          :title="t('connect.platform.noConnections')"
          :description="t('connect.platform.noConnectionsBody')"
        />

        <div v-else class="overflow-x-auto rounded-xl border border-line bg-surface">
          <table class="w-full min-w-[52rem] text-sm">
            <thead class="border-b border-line bg-surface-2 text-caption uppercase tracking-wide text-subtle">
              <tr>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.tenant') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.store') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.account') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('common.status') }}</th>
                <th class="px-4 py-3 text-start font-semibold">{{ t('connect.platform.lastChecked') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr v-for="(row, index) in connections" :key="index" class="align-top">
                <td class="px-4 py-3 text-muted">{{ row.tenant ?? '—' }}</td>
                <td class="px-4 py-3 text-muted">{{ row.store ?? '—' }}</td>
                <td class="px-4 py-3 text-muted">{{ row.account_label ?? '—' }}</td>
                <td class="px-4 py-3">
                  <div class="flex flex-wrap gap-1.5">
                    <BaseBadge :tone="statusTone(row.status)" size="sm">
                      {{ tDynamic('connect.connectionStatus', row.status) }}
                    </BaseBadge>
                    <BaseBadge :tone="healthTone(row.health)" size="sm">
                      {{ tDynamic('connect.healthState', row.health) }}
                    </BaseBadge>
                  </div>
                  <p v-if="row.error_message" class="mt-1 text-caption text-danger">
                    {{ row.error_message }}
                  </p>
                </td>
                <td class="px-4 py-3 text-caption text-muted">
                  {{ row.last_checked_at ? formatDateTime(row.last_checked_at) : t('connect.neverChecked') }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- Publish confirmation -->
    <BaseModal
      :open="publishOpen"
      :title="t('connect.platform.publishTitle')"
      :description="t('connect.platform.publishBody')"
      size="sm"
      @close="publishOpen = false"
    >
      <BaseAlert tone="info">
        <CheckCircle2 class="mb-1 inline size-4" aria-hidden="true" />
        {{ t('connect.platform.publishHint') }}
      </BaseAlert>

      <template #footer>
        <BaseButton variant="ghost" @click="publishOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="publishing" @click="publishGuide">
          {{ t('connect.platform.publish') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
