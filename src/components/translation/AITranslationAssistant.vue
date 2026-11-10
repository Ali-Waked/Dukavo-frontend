<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Globe,
  RefreshCw,
  Sparkles,
  X,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import { translationLanguageLabel } from '@/constants/translationLanguages'
import {
  approveTranslation,
  approveTranslations,
  fetchTranslations,
  fetchTranslationUsage,
  generateTranslations,
  regenerateTranslation,
  rejectTranslation,
  updateTranslation,
} from '@/services/translationService'
import type {
  TranslationOverview,
  TranslationRow,
  TranslationStatus,
  TranslationSurface,
  TranslationUsage,
} from '@/types/translations'
import { formatCurrency, formatNumber } from '@/utils/format'

/**
 * The AI translation assistant.
 *
 * A self-contained review surface for one record. It deliberately offers no
 * direct publish path: generation creates proposals, a merchant edits or rejects
 * them, and only the explicit approve action publishes copy. A stale row keeps
 * its last approved `published_text` visible while asking for a fresh review.
 *
 * The component is entity-agnostic. The backend registry knows which fields a
 * product, category, shipping zone, store or marketing page has, so the same
 * screen serves every translatable record without a second implementation.
 */

const props = withDefaults(
  defineProps<{
    open: boolean
    entity: string
    recordId: number
    surface?: TranslationSurface
    /** Optional human name shown beside the entity key. */
    entityName?: string
  }>(),
  { surface: 'tenant', entityName: undefined },
)

const emit = defineEmits<{ 'update:open': [value: boolean]; changed: [] }>()

const { t } = useI18n()
const toast = useToast()

const overview = ref<TranslationOverview | null>(null)
const usage = ref<TranslationUsage | null>(null)
const loading = ref(false)
const loadError = ref<string | null>(null)
const actionError = ref<string | null>(null)
const busy = ref<string | null>(null)

const sourceLocale = ref('')
const selectedFields = ref<Set<string>>(new Set())
const selectedTargets = ref<Set<string>>(new Set())
const selectedRows = ref<Set<number>>(new Set())
const drafts = ref<Record<string, string>>({})
const pendingRegenerate = ref<number | null>(null)

const STATUS_TONE: Record<TranslationStatus, BadgeTone> = {
  not_translated: 'neutral',
  generating: 'info',
  generated: 'brand',
  needs_review: 'warning',
  approved: 'success',
  rejected: 'danger',
  failed: 'danger',
  stale: 'warning',
}

const APPROVABLE: readonly TranslationStatus[] = ['generated', 'needs_review']

const languageOptions = computed(() =>
  (overview.value?.enabled_locales ?? []).map((code) => ({
    value: code,
    label: translationLanguageLabel(code),
  })),
)

/** Every enabled language except the chosen source. */
const availableTargets = computed(() =>
  (overview.value?.enabled_locales ?? []).filter((code) => code !== sourceLocale.value),
)

const reviewLocales = computed(() => overview.value?.target_locales ?? [])

const approvableIds = computed(() => {
  const ids: number[] = []

  for (const fields of Object.values(overview.value?.translations ?? {})) {
    for (const row of Object.values(fields)) {
      if (row.id !== null && APPROVABLE.includes(row.status)) {
        ids.push(row.id)
      }
    }
  }

  return ids
})

const hasSelection = computed(() => selectedRows.value.size > 0)

const generationDisabled = computed(
  () =>
    busy.value !== null ||
    selectedFields.value.size === 0 ||
    selectedTargets.value.size === 0 ||
    sourceLocale.value === '',
)

function rowKey(locale: string, field: string): string {
  return `${locale}|${field}`
}

function rowFor(locale: string, field: string): TranslationRow | null {
  return overview.value?.translations[locale]?.[field] ?? null
}

function rowsFor(locale: string): TranslationRow[] {
  const fields = overview.value?.translations[locale] ?? {}

  return Object.values(fields)
}

function draftFor(row: TranslationRow): string {
  return drafts.value[rowKey(row.locale, row.field)] ?? row.translated_text ?? ''
}

function setDraft(row: TranslationRow, value: string): void {
  drafts.value[rowKey(row.locale, row.field)] = value
}

function isDirty(row: TranslationRow): boolean {
  return draftFor(row) !== (row.translated_text ?? '')
}

function canApprove(row: TranslationRow): boolean {
  return row.id !== null && APPROVABLE.includes(row.status)
}

function sourceTextFor(field: string): string {
  return overview.value?.sources[field] ?? ''
}

function languageName(code: string | null | undefined): string {
  return code ? translationLanguageLabel(code) : t('translation.unknownLanguage')
}

function toneFor(status: TranslationStatus): BadgeTone {
  return STATUS_TONE[status] ?? 'neutral'
}

function statusLabel(row: TranslationRow): string {
  return t(`translation.status.${row.status}` as Parameters<typeof t>[0])
}

function confidenceLabel(): string {
  const detection = overview.value?.source_detection
  if (!detection || detection.locale === null) {
    return t('translation.detectionUnavailable')
  }

  return t('translation.detectionConfident', {
    locale: translationLanguageLabel(detection.locale),
    confidence: Math.round(detection.confidence * 100),
  })
}

function usageLabel(): string | null {
  if (!usage.value) return null

  return t('translation.usageSummary', {
    requests: formatNumber(usage.value.requests),
    tokens: formatNumber(usage.value.total_tokens),
    cost: formatCurrency(usage.value.estimated_cost, 'USD', { decimals: 6 }),
  })
}

function buildDrafts(data: TranslationOverview): Record<string, string> {
  const next: Record<string, string> = {}

  for (const [locale, fields] of Object.entries(data.translations)) {
    for (const [field, row] of Object.entries(fields)) {
      next[rowKey(locale, field)] = row.translated_text ?? ''
    }
  }

  return next
}

function applyOverview(data: TranslationOverview, resetSelections: boolean): void {
  overview.value = data
  drafts.value = buildDrafts(data)
  pendingRegenerate.value = null

  if (resetSelections || sourceLocale.value === '') {
    sourceLocale.value = data.source_locale ?? ''
  }

  if (resetSelections || selectedFields.value.size === 0) {
    selectedFields.value = new Set(data.fields.map((field) => field.key))
  } else {
    const known = new Set(data.fields.map((field) => field.key))
    selectedFields.value = new Set([...selectedFields.value].filter((key) => known.has(key)))
  }

  const targets = new Set(data.target_locales)

  if (resetSelections || selectedTargets.value.size === 0) {
    selectedTargets.value = new Set(data.target_locales)
  } else {
    const retained = new Set([...selectedTargets.value].filter((code) => targets.has(code)))
    selectedTargets.value = retained.size > 0 ? retained : new Set(data.target_locales)
  }

  selectedRows.value = new Set(
    Object.values(data.translations)
      .flatMap((fields) => Object.values(fields))
      .filter((row) => row.id !== null && APPROVABLE.includes(row.status))
      .map((row) => row.id as number),
  )
}

async function load(mode: 'open' | 'refresh'): Promise<void> {
  loading.value = true
  loadError.value = null
  actionError.value = null

  try {
    const options = mode === 'refresh' && sourceLocale.value !== '' ? { sourceLocale: sourceLocale.value } : {}

    const [data, usageData] = await Promise.all([
      fetchTranslations(props.surface, props.entity, props.recordId, options),
      fetchTranslationUsage(props.surface),
    ])

    applyOverview(data, mode === 'open')
    usage.value = usageData
  } catch (caught) {
    loadError.value = messageOf(caught, t('translation.loadError'))
  } finally {
    loading.value = false
  }
}

function messageOf(caught: unknown, fallback: string): string {
  return caught instanceof ApiError && caught.message ? caught.message : fallback
}

function close(): void {
  emit('update:open', false)
}

function toggleField(key: string, value: boolean): void {
  const next = new Set(selectedFields.value)
  if (value) next.add(key)
  else next.delete(key)
  selectedFields.value = next
}

function toggleTarget(code: string): void {
  const next = new Set(selectedTargets.value)
  if (next.has(code)) next.delete(code)
  else next.add(code)
  selectedTargets.value = next
}

function selectAllTargets(): void {
  selectedTargets.value = new Set(availableTargets.value)
}

function clearTargets(): void {
  selectedTargets.value = new Set()
}

function toggleRow(id: number, value: boolean): void {
  const next = new Set(selectedRows.value)
  if (value) next.add(id)
  else next.delete(id)
  selectedRows.value = next
}

async function generate(): Promise<void> {
  if (generationDisabled.value) return

  if (sourceLocale.value === '') {
    actionError.value = t('translation.sourceRequired')
    return
  }

  busy.value = 'generate'
  actionError.value = null

  try {
    await generateTranslations(props.surface, props.entity, props.recordId, {
      fields: [...selectedFields.value],
      target_locales: [...selectedTargets.value],
      source_locale: sourceLocale.value,
    })

    toast.success(t('translation.generated'))
    emit('changed')
    await load('refresh')
  } catch (caught) {
    actionError.value = messageOf(caught, t('translation.actionError'))
  } finally {
    busy.value = null
  }
}

async function saveRow(row: TranslationRow): Promise<void> {
  if (row.id === null || busy.value !== null) return

  const text = draftFor(row).trim()

  if (text === '') {
    actionError.value = t('translation.emptyTranslation')
    return
  }

  busy.value = `save:${row.id}`
  actionError.value = null

  try {
    await updateTranslation(props.surface, row.id, text)
    toast.success(t('translation.saved'))
    emit('changed')
    await load('refresh')
  } catch (caught) {
    actionError.value = messageOf(caught, t('translation.actionError'))
  } finally {
    busy.value = null
  }
}

async function approveRow(row: TranslationRow): Promise<void> {
  if (row.id === null || busy.value !== null) return

  busy.value = `approve:${row.id}`
  actionError.value = null

  try {
    await approveTranslation(props.surface, row.id)
    toast.success(t('translation.approved'))
    emit('changed')
    await load('refresh')
  } catch (caught) {
    actionError.value = messageOf(caught, t('translation.actionError'))
  } finally {
    busy.value = null
  }
}

async function approveSelected(): Promise<void> {
  const ids = [...selectedRows.value].filter((id) => approvableIds.value.includes(id))

  if (ids.length === 0 || busy.value !== null) return

  busy.value = 'approve-all'
  actionError.value = null

  try {
    await approveTranslations(props.surface, props.entity, props.recordId, ids)
    toast.success(t('translation.approvedMany'))
    emit('changed')
    await load('refresh')
  } catch (caught) {
    actionError.value = messageOf(caught, t('translation.actionError'))
  } finally {
    busy.value = null
  }
}

async function rejectRow(row: TranslationRow): Promise<void> {
  if (row.id === null || busy.value !== null) return

  busy.value = `reject:${row.id}`
  actionError.value = null

  try {
    await rejectTranslation(props.surface, row.id)
    toast.success(t('translation.rejected'))
    emit('changed')
    await load('refresh')
  } catch (caught) {
    actionError.value = messageOf(caught, t('translation.actionError'))
  } finally {
    busy.value = null
  }
}

function requestRegenerate(row: TranslationRow): void {
  if (row.id === null || busy.value !== null) return

  if (row.manually_edited || row.status === 'approved') {
    pendingRegenerate.value = row.id
    return
  }

  void regenerate(row, false)
}

async function regenerate(row: TranslationRow, confirmed: boolean): Promise<void> {
  if (row.id === null || busy.value !== null) return

  busy.value = `regenerate:${row.id}`
  actionError.value = null
  pendingRegenerate.value = null

  try {
    await regenerateTranslation(props.surface, row.id, { confirm_overwrite: confirmed })
    toast.success(t('translation.regenerated'))
    emit('changed')
    await load('refresh')
  } catch (caught) {
    actionError.value = messageOf(caught, t('translation.actionError'))
  } finally {
    busy.value = null
  }
}

watch(
  () => [props.open, props.entity, props.recordId] as const,
  ([open]) => {
    if (open) void load('open')
  },
  { immediate: true },
)
</script>

<template>
  <BaseModal
    :open="open"
    size="xl"
    :title="t('translation.title')"
    :description="t('translation.subtitle')"
    :persistent="busy !== null"
    @close="close"
  >
    <div class="space-y-5">
      <div
        v-if="entityName"
        class="flex flex-wrap items-center gap-2 text-small text-muted"
      >
        <Globe class="size-4" aria-hidden="true" />
        <span class="font-medium text-ink">{{ entityName }}</span>
        <span aria-hidden="true">·</span>
        <span>{{ overview?.entity.label ?? entity }}</span>
      </div>

      <BaseAlert v-if="loadError" tone="danger" dismissible @dismiss="loadError = null">
        {{ loadError }}
      </BaseAlert>

      <BaseAlert v-if="actionError" tone="danger" dismissible @dismiss="actionError = null">
        {{ actionError }}
      </BaseAlert>

      <div v-if="loading && !overview" class="space-y-3" aria-busy="true">
        <BaseSkeleton class="h-20 w-full" />
        <BaseSkeleton class="h-40 w-full" />
      </div>

      <template v-else-if="overview">
        <!-- Source + settings -->
        <section class="space-y-4 rounded-xl border border-line bg-surface-2/50 p-4">
          <div class="grid gap-4 md:grid-cols-2">
            <div class="space-y-1.5">
              <BaseSelect
                v-model="sourceLocale"
                :label="t('translation.sourceLanguage')"
                :options="languageOptions"
                :disabled="busy !== null"
              />
              <p class="text-small text-muted">
                {{ overview.source_required ? t('translation.sourceRequired') : confidenceLabel() }}
              </p>
            </div>

            <div class="space-y-2">
              <p class="text-sm font-medium text-ink">{{ t('translation.targetLanguages') }}</p>
              <div v-if="availableTargets.length > 0" class="flex flex-wrap gap-2">
                <button
                  v-for="code in availableTargets"
                  :key="code"
                  type="button"
                  class="rounded-full border px-3 py-1.5 text-small font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  :class="
                    selectedTargets.has(code)
                      ? 'border-brand-soft-border bg-brand-soft text-brand-ink'
                      : 'border-line bg-surface text-muted hover:border-brand hover:text-ink'
                  "
                  :aria-pressed="selectedTargets.has(code)"
                  :disabled="busy !== null"
                  @click="toggleTarget(code)"
                >
                  {{ translationLanguageLabel(code) }}
                </button>
              </div>
              <p v-else class="text-small text-muted">{{ t('translation.noTargetsEnabled') }}</p>

              <div v-if="availableTargets.length > 0" class="flex gap-3 text-small">
                <button type="button" class="text-brand-ink hover:underline" @click="selectAllTargets">
                  {{ t('translation.selectAll') }}
                </button>
                <button type="button" class="text-muted hover:underline" @click="clearTargets">
                  {{ t('translation.clear') }}
                </button>
              </div>
            </div>
          </div>

          <div class="space-y-2">
            <p class="text-sm font-medium text-ink">{{ t('translation.fields') }}</p>
            <div class="flex flex-wrap gap-x-5 gap-y-2">
              <BaseCheckbox
                v-for="field in overview.fields"
                :key="field.key"
                :model-value="selectedFields.has(field.key)"
                :label="field.label"
                :disabled="busy !== null"
                @update:model-value="toggleField(field.key, $event)"
              />
            </div>
            <p class="text-small text-muted">{{ t('translation.fieldsHint') }}</p>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <p v-if="usageLabel()" class="text-small text-muted">{{ usageLabel() }}</p>
            <p v-else class="text-small text-muted">{{ t('translation.usageUnavailable') }}</p>

            <BaseButton
              :icon="Sparkles"
              :loading="busy === 'generate'"
              :disabled="generationDisabled"
              @click="generate"
            >
              {{ busy === 'generate' ? t('translation.generating') : t('translation.generate') }}
            </BaseButton>
          </div>
        </section>

        <!-- Review -->
        <section class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 class="text-h5 font-semibold text-ink">{{ t('translation.review') }}</h3>
              <p class="text-small text-muted">{{ t('translation.reviewHint') }}</p>
            </div>

            <BaseButton
              v-if="hasSelection"
              variant="secondary"
              size="sm"
              :icon="Check"
              :loading="busy === 'approve-all'"
              :disabled="busy !== null"
              @click="approveSelected"
            >
              {{ t('translation.approveSelected', { count: selectedRows.size }) }}
            </BaseButton>
          </div>

          <BaseAlert v-if="reviewLocales.length === 0" tone="info">
            {{ t('translation.noTargetsEnabled') }}
          </BaseAlert>

          <div v-for="locale in reviewLocales" :key="locale" class="overflow-hidden rounded-xl border border-line">
            <header class="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2 px-4 py-3">
              <div class="flex items-center gap-2">
                <Globe class="size-4 text-muted" aria-hidden="true" />
                <span class="font-medium text-ink">{{ translationLanguageLabel(locale) }}</span>
                <span class="text-small text-muted">{{ locale }}</span>
              </div>
              <span class="text-small text-muted">
                {{ t('translation.rowsCount', { count: rowsFor(locale).length }) }}
              </span>
            </header>

            <div class="divide-y divide-line">
              <article
                v-for="row in rowsFor(locale)"
                :key="row.field"
                class="space-y-3 p-4"
              >
                <div class="flex flex-wrap items-center gap-2">
                  <input
                    v-if="canApprove(row)"
                    type="checkbox"
                    class="size-4 rounded border-line text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    :checked="row.id !== null && selectedRows.has(row.id)"
                    :aria-label="t('translation.selectRow')"
                    :disabled="busy !== null"
                    @change="row.id !== null && toggleRow(row.id, ($event.target as HTMLInputElement).checked)"
                  />

                  <span class="text-sm font-medium text-ink">
                    {{ overview.fields.find((field) => field.key === row.field)?.label ?? row.field }}
                  </span>

                  <BaseBadge :tone="toneFor(row.status)" size="sm" dot>
                    {{ statusLabel(row) }}
                  </BaseBadge>

                  <BaseBadge v-if="row.manually_edited" tone="accent" size="sm">
                    {{ t('translation.manual') }}
                  </BaseBadge>

                  <span v-if="row.model" class="text-caption text-subtle">
                    {{ t('translation.generatedBy', { model: row.model }) }}
                  </span>
                </div>

                <div class="rounded-lg border border-line bg-inset px-3 py-2">
                  <p class="text-caption font-medium uppercase tracking-wide text-subtle">
                    {{ t('translation.sourceText') }}
                  </p>
                  <p class="mt-1 whitespace-pre-wrap break-words text-small text-muted">
                    {{ sourceTextFor(row.field) || t('translation.emptySource') }}
                  </p>
                </div>

                <BaseTextarea
                  :model-value="draftFor(row)"
                  :label="t('translation.translationText')"
                  :rows="3"
                  :disabled="busy !== null"
                  @update:model-value="setDraft(row, $event)"
                />

                <p
                  v-if="row.published_text && row.published_text !== draftFor(row)"
                  class="flex items-start gap-2 rounded-lg border border-info-border bg-info-soft px-3 py-2 text-small text-info-ink"
                >
                  <CheckCircle2 class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    {{ t('translation.publishedStays', { text: row.published_text }) }}
                  </span>
                </p>

                <p
                  v-if="row.status === 'stale'"
                  class="flex items-start gap-2 text-small text-warning-ink"
                >
                  <AlertTriangle class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {{ t('translation.staleHint') }}
                </p>

                <p
                  v-else-if="row.status === 'failed'"
                  class="flex items-start gap-2 text-small text-danger-ink"
                >
                  <AlertTriangle class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {{ t('translation.failedHint') }}
                </p>

                <p
                  v-else-if="row.status === 'rejected'"
                  class="flex items-start gap-2 text-small text-muted"
                >
                  <X class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {{ t('translation.rejectedHint') }}
                </p>

                <div
                  v-if="pendingRegenerate !== null && pendingRegenerate === row.id"
                  class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning-border bg-warning-soft px-3 py-2"
                >
                  <p class="text-small text-warning-ink">{{ t('translation.confirmRegenerate') }}</p>
                  <div class="flex gap-2">
                    <BaseButton
                      variant="ghost"
                      size="sm"
                      :disabled="busy !== null"
                      @click="pendingRegenerate = null"
                    >
                      {{ t('translation.cancel') }}
                    </BaseButton>
                    <BaseButton
                      variant="danger"
                      size="sm"
                      :loading="busy === `regenerate:${row.id}`"
                      @click="regenerate(row, true)"
                    >
                      {{ t('translation.replaceAnyway') }}
                    </BaseButton>
                  </div>
                </div>

                <div v-else class="flex flex-wrap items-center gap-2">
                  <BaseButton
                    v-if="isDirty(row)"
                    size="sm"
                    :icon="Check"
                    :loading="busy === `save:${row.id}`"
                    :disabled="busy !== null || row.id === null"
                    @click="saveRow(row)"
                  >
                    {{ busy === `save:${row.id}` ? t('translation.saving') : t('translation.save') }}
                  </BaseButton>

                  <BaseButton
                    v-if="canApprove(row)"
                    variant="secondary"
                    size="sm"
                    :icon="CheckCircle2"
                    :loading="busy === `approve:${row.id}`"
                    :disabled="busy !== null"
                    @click="approveRow(row)"
                  >
                    {{ t('translation.approve') }}
                  </BaseButton>

                  <BaseButton
                    v-if="row.id !== null"
                    variant="ghost"
                    size="sm"
                    :icon="RefreshCw"
                    :loading="busy === `regenerate:${row.id}`"
                    :disabled="busy !== null"
                    @click="requestRegenerate(row)"
                  >
                    {{ busy === `regenerate:${row.id}` ? t('translation.regenerating') : t('translation.regenerate') }}
                  </BaseButton>

                  <BaseButton
                    v-if="row.id !== null"
                    variant="ghost"
                    size="sm"
                    class="text-danger-ink"
                    :loading="busy === `reject:${row.id}`"
                    :disabled="busy !== null"
                    @click="rejectRow(row)"
                  >
                    {{ t('translation.reject') }}
                  </BaseButton>
                </div>
              </article>
            </div>
          </div>

          <BaseEmptyState
            v-if="reviewLocales.length > 0 && rowsFor(reviewLocales[0] ?? '').length === 0"
            :icon="Globe"
            :title="t('translation.emptyTitle')"
            :description="t('translation.emptyBody')"
          />
        </section>
      </template>
    </div>

    <template #footer>
      <BaseButton variant="secondary" :disabled="busy !== null" @click="close">
        {{ t('common.close') }}
      </BaseButton>
    </template>
  </BaseModal>
</template>
