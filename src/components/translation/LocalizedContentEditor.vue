<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { CheckCircle2, Globe, RefreshCw, Sparkles } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import { translationLanguageLabel } from '@/constants/translationLanguages'
import { useI18n, type MessageKey } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  approveTranslations,
  fetchTranslations,
  saveTranslations,
} from '@/services/translationService'
import type {
  TranslationOverview,
  TranslationRow,
  TranslationStatus,
  TranslationSurface,
} from '@/types/translations'

/**
 * The inline per-language editor for one translatable record.
 *
 * It reuses the same review ledger as the AI assistant: the overview tells us
 * which languages the store enabled, which fields have source copy and the
 * status of every row. A merchant's typed save goes through the manual endpoint,
 * which approves the copy — this screen never asks the AI provider and never
 * publishes an AI draft by accident.
 *
 * Drafts live in one map keyed by locale and field, so switching tabs preserves
 * unsaved work until it is saved or the record changes.
 */

const props = withDefaults(
  defineProps<{
    entity: string
    recordId: number
    entityName?: string
    surface?: TranslationSurface
    /** The record's canonical language, when the caller already knows it. */
    sourceLocale?: string | null
    /** Restrict the editor to these registry field keys. */
    fields?: string[]
  }>(),
  {
    entityName: undefined,
    surface: 'tenant',
    sourceLocale: null,
    fields: undefined,
  },
)

const emit = defineEmits<{ changed: []; 'open-ai': [] }>()

const { t } = useI18n()
const toast = useToast()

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

const APPROVABLE: readonly TranslationStatus[] = ['generated', 'needs_review', 'stale']

const overview = ref<TranslationOverview | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const actionError = ref<string | null>(null)
const busy = ref<string | null>(null)
const activeLocale = ref('')

/** locale|field → current editor text. */
const drafts = ref<Record<string, string>>({})
/** locale|field → last loaded/saved text, used to detect unsaved changes. */
const baseline = ref<Record<string, string>>({})

const sourceLocale = computed(() => overview.value?.source_locale ?? props.sourceLocale ?? null)

const fields = computed(() => {
  const all = overview.value?.fields ?? []
  if (!props.fields || props.fields.length === 0) return all
  const allowed = new Set(props.fields)
  return all.filter((field) => allowed.has(field.key))
})

const enabledLocales = computed(() => overview.value?.enabled_locales ?? [])

/** Source first, then every other enabled language in the server's order. */
const tabs = computed(() => {
  const source = sourceLocale.value
  const rest = enabledLocales.value.filter((locale) => locale !== source)
  return source && enabledLocales.value.includes(source) ? [source, ...rest] : rest
})

const targetLocales = computed(() => tabs.value.filter((locale) => locale !== sourceLocale.value))

const isSourceTab = computed(() => activeLocale.value === sourceLocale.value)

function key(locale: string, field: string): string {
  return `${locale}|${field}`
}

function rowFor(locale: string, field: string): TranslationRow | null {
  return overview.value?.translations[locale]?.[field] ?? null
}

function sourceFor(field: string): string {
  return overview.value?.sources[field] ?? ''
}

function draftFor(locale: string, field: string): string {
  return drafts.value[key(locale, field)] ?? ''
}

function setDraft(locale: string, field: string, value: string): void {
  drafts.value[key(locale, field)] = value
}

function isDirty(locale: string, field: string): boolean {
  return draftFor(locale, field) !== (baseline.value[key(locale, field)] ?? '')
}

function dirtyFields(locale: string): string[] {
  return fields.value
    .map((field) => field.key)
    .filter((field) => isDirty(locale, field) && draftFor(locale, field).trim() !== '')
}

const dirtyCount = computed(() =>
  targetLocales.value.reduce((total, locale) => total + dirtyFields(locale).length, 0),
)

function filledCount(locale: string): number {
  return fields.value.filter((field) => draftFor(locale, field.key).trim() !== '').length
}

function missingCount(locale: string): number {
  return fields.value.length - filledCount(locale)
}

/**
 * The language-level publication state, which is deliberately separate from
 * how many fields have copy: a language can be complete but still waiting for
 * approval, or approved but stale because the source changed.
 */
function publishStatus(locale: string): TranslationStatus {
  const statuses = fields.value.map((field) => rowFor(locale, field.key)?.status ?? 'not_translated')

  if (statuses.length === 0) return 'not_translated'

  if (statuses.some((status) => status === 'stale')) return 'stale'
  if (statuses.some((status) => status === 'failed')) return 'failed'
  if (statuses.some((status) => ['generating', 'generated', 'needs_review'].includes(status))) {
    return 'needs_review'
  }
  if (statuses.every((status) => status === 'approved')) return 'approved'
  if (statuses.some((status) => status === 'approved')) return 'needs_review'
  if (statuses.every((status) => status === 'not_translated')) return 'not_translated'
  if (statuses.some((status) => status === 'rejected')) return 'rejected'

  return 'not_translated'
}

function toneFor(status: TranslationStatus): BadgeTone {
  return STATUS_TONE[status] ?? 'neutral'
}

function statusLabel(status: TranslationStatus): string {
  return t(`translation.status.${status}` as MessageKey)
}

function fieldHint(field: string): string | undefined {
  if (field === 'highlights' || field === 'features') return t('productTranslations.linesHint')
  if (field === 'tags') return t('productTranslations.tagsHint')
  if (field === 'specifications') return t('productTranslations.specificationsHint')
  if (field === 'slug') return t('productTranslations.slugHint')
  return undefined
}

function fieldRows(field: string): number {
  if (field === 'description') return 5
  if (field === 'short_description' || field === 'seo_description') return 3
  if (field === 'highlights' || field === 'features' || field === 'specifications') return 4
  return 2
}

function buildTexts(data: TranslationOverview): { drafts: Record<string, string>; baseline: Record<string, string> } {
  const nextDrafts: Record<string, string> = {}
  const nextBaseline: Record<string, string> = {}

  for (const [locale, rows] of Object.entries(data.translations)) {
    for (const [field, row] of Object.entries(rows)) {
      const value = row.translated_text ?? ''
      nextDrafts[key(locale, field)] = value
      nextBaseline[key(locale, field)] = value
    }
  }

  return { drafts: nextDrafts, baseline: nextBaseline }
}

function applyOverview(data: TranslationOverview): void {
  overview.value = data
  const texts = buildTexts(data)
  drafts.value = texts.drafts
  baseline.value = texts.baseline

  if (!tabs.value.includes(activeLocale.value)) {
    activeLocale.value = targetLocales.value[0] ?? tabs.value[0] ?? ''
  }
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  actionError.value = null

  try {
    applyOverview(
      await fetchTranslations(props.surface, props.entity, props.recordId, {
        sourceLocale: props.sourceLocale ?? null,
      }),
    )
  } catch (caught) {
    loadError.value = messageOf(caught, t('productTranslations.loadError'))
  } finally {
    loading.value = false
  }
}

function messageOf(caught: unknown, fallback: string): string {
  return caught instanceof ApiError && caught.message ? caught.message : fallback
}

/** Fold freshly saved/approved rows back into the overview without dropping
 *  unsaved work in other tabs. */
function mergeRows(rows: TranslationRow[]): void {
  if (!overview.value) return

  for (const row of rows) {
    const localeRows = overview.value.translations[row.locale] ?? {}
    localeRows[row.field] = row
    overview.value.translations[row.locale] = localeRows

    drafts.value[key(row.locale, row.field)] = row.translated_text ?? ''
    baseline.value[key(row.locale, row.field)] = row.translated_text ?? ''
  }
}

async function saveLocale(locale: string): Promise<void> {
  const dirty = dirtyFields(locale)
  if (dirty.length === 0 || busy.value !== null) return

  busy.value = `save:${locale}`
  actionError.value = null

  try {
    const payload = { [locale]: Object.fromEntries(dirty.map((field) => [field, draftFor(locale, field)])) }
    const result = await saveTranslations(props.surface, props.entity, props.recordId, payload)
    mergeRows(result.translations)
    toast.success(t('productTranslations.saved'))
    emit('changed')
  } catch (caught) {
    actionError.value = messageOf(caught, t('productTranslations.actionError'))
  } finally {
    busy.value = null
  }
}

async function saveAll(): Promise<void> {
  if (dirtyCount.value === 0 || busy.value !== null) return

  const payload: Record<string, Record<string, string | null>> = {}

  for (const locale of targetLocales.value) {
    const dirty = dirtyFields(locale)
    if (dirty.length === 0) continue
    payload[locale] = Object.fromEntries(dirty.map((field) => [field, draftFor(locale, field)]))
  }

  busy.value = 'save-all'
  actionError.value = null

  try {
    const result = await saveTranslations(props.surface, props.entity, props.recordId, payload)
    mergeRows(result.translations)
    toast.success(t('productTranslations.savedAll'))
    emit('changed')
  } catch (caught) {
    actionError.value = messageOf(caught, t('productTranslations.actionError'))
  } finally {
    busy.value = null
  }
}

async function approveLocale(locale: string): Promise<void> {
  const ids = fields.value
    .map((field) => rowFor(locale, field.key))
    .filter((row): row is TranslationRow => row !== null && row.id !== null)
    .filter((row) => APPROVABLE.includes(row.status))
    .map((row) => row.id as number)

  if (ids.length === 0 || busy.value !== null) return

  busy.value = `approve:${locale}`
  actionError.value = null

  try {
    const result = await approveTranslations(props.surface, props.entity, props.recordId, ids)
    mergeRows(result.approved)
    toast.success(t('translation.approvedMany'))
    emit('changed')
  } catch (caught) {
    actionError.value = messageOf(caught, t('productTranslations.actionError'))
  } finally {
    busy.value = null
  }
}

function canApprove(locale: string): boolean {
  return fields.value.some((field) => {
    const row = rowFor(locale, field.key)
    return row !== null && row.id !== null && APPROVABLE.includes(row.status)
  })
}

function languageName(code: string): string {
  return translationLanguageLabel(code)
}

function selectLocale(locale: string): void {
  activeLocale.value = locale
  actionError.value = null
}

watch(
  () => [props.entity, props.recordId],
  () => {
    overview.value = null
    drafts.value = {}
    baseline.value = {}
    activeLocale.value = ''
    void load()
  },
)

onMounted(load)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-h4 font-semibold text-ink">{{ t('productTranslations.title') }}</h2>
        <p class="mt-1 text-small text-muted">{{ t('productTranslations.hint') }}</p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <BaseButton
          v-if="overview && targetLocales.length > 0"
          size="sm"
          variant="secondary"
          :icon="Sparkles"
          @click="emit('open-ai')"
        >
          {{ t('productTranslations.openAi') }}
        </BaseButton>
        <BaseButton
          v-if="targetLocales.length > 0"
          size="sm"
          :loading="busy === 'save-all'"
          :disabled="dirtyCount === 0 || busy !== null"
          @click="saveAll"
        >
          {{ t('productTranslations.saveAll') }}
        </BaseButton>
      </div>
    </div>

    <BaseAlert v-if="actionError" tone="danger" dismissible @dismiss="actionError = null">
      {{ actionError }}
    </BaseAlert>

    <div v-if="loading" class="space-y-3">
      <BaseSkeleton block height="h-9" />
      <BaseSkeleton :rows="4" height="h-14" />
    </div>

    <BaseAlert v-else-if="loadError" tone="danger" :title="t('productTranslations.loadError')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ loadError }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <template v-else-if="overview">
      <div
        v-if="tabs.length === 0"
        class="rounded-lg border border-dashed border-line bg-surface-2 px-4 py-6 text-center text-sm text-subtle"
      >
        {{ t('productTranslations.noLanguages') }}
      </div>

      <template v-else>
        <!-- Language tabs -->
        <div
          class="flex flex-wrap gap-1 border-b border-line"
          role="tablist"
          :aria-label="t('productTranslations.title')"
        >
          <button
            v-for="locale in tabs"
            :key="locale"
            type="button"
            role="tab"
            :aria-selected="activeLocale === locale"
            class="relative inline-flex items-center gap-2 rounded-t-lg px-3 py-2 text-sm font-medium transition"
            :class="
              activeLocale === locale
                ? 'bg-surface text-brand-ink after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:bg-brand-700'
                : 'text-muted hover:bg-surface-2 hover:text-ink'
            "
            @click="selectLocale(locale)"
          >
            <Globe class="size-4" aria-hidden="true" />
            {{ languageName(locale) }}
            <BaseBadge
              v-if="locale !== sourceLocale"
              :tone="toneFor(publishStatus(locale))"
              size="sm"
              dot
            >
              {{ statusLabel(publishStatus(locale)) }}
            </BaseBadge>
            <span
              v-if="locale !== sourceLocale && dirtyFields(locale).length > 0"
              class="size-2 rounded-full bg-warning"
              :title="t('productTranslations.unsaved', { count: dirtyFields(locale).length })"
              aria-hidden="true"
            />
          </button>
        </div>

        <!-- Source language: canonical copy is edited on the form itself. -->
        <div v-if="isSourceTab" class="space-y-4">
          <p class="rounded-lg bg-surface-2 px-3 py-2 text-small text-muted">
            {{ t('productTranslations.sourceNote', { language: languageName(activeLocale) }) }}
          </p>

          <div
            v-for="field in fields"
            :key="`source-${field.key}`"
            class="rounded-lg border border-line bg-surface p-3"
          >
            <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ field.label }}
            </p>
            <p class="mt-1 whitespace-pre-line break-words text-sm text-ink">
              {{ sourceFor(field.key) || '—' }}
            </p>
          </div>
        </div>

        <!-- Target language: editable copy with a per-field review status. -->
        <div v-else class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2">
            <div class="flex flex-wrap items-center gap-2 text-sm">
              <CheckCircle2 class="size-4 text-brand-ink" aria-hidden="true" />
              <span class="font-medium text-ink">
                {{ t('productTranslations.progress', { done: filledCount(activeLocale), total: fields.length }) }}
              </span>
              <span v-if="missingCount(activeLocale) > 0" class="text-muted">
                · {{ t('productTranslations.missing', { count: missingCount(activeLocale) }) }}
              </span>
              <span v-if="dirtyFields(activeLocale).length > 0" class="text-warning-ink">
                · {{ t('productTranslations.unsaved', { count: dirtyFields(activeLocale).length }) }}
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <BaseButton
                v-if="canApprove(activeLocale)"
                size="sm"
                variant="secondary"
                :loading="busy === `approve:${activeLocale}`"
                :disabled="busy !== null"
                @click="approveLocale(activeLocale)"
              >
                {{ t('translation.approve') }}
              </BaseButton>
              <BaseButton
                size="sm"
                :loading="busy === `save:${activeLocale}`"
                :disabled="dirtyFields(activeLocale).length === 0 || busy !== null"
                @click="saveLocale(activeLocale)"
              >
                {{ t('productTranslations.saveLanguage', { language: languageName(activeLocale) }) }}
              </BaseButton>
            </div>
          </div>

          <div
            v-for="field in fields"
            :key="`${activeLocale}-${field.key}`"
            class="rounded-lg border border-line bg-surface p-3"
            :class="isDirty(activeLocale, field.key) ? 'border-warning-border' : ''"
          >
            <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p class="text-sm font-medium text-ink">{{ field.label }}</p>
              <BaseBadge :tone="toneFor(rowFor(activeLocale, field.key)?.status ?? 'not_translated')" size="sm" dot>
                {{ statusLabel(rowFor(activeLocale, field.key)?.status ?? 'not_translated') }}
              </BaseBadge>
            </div>

            <p v-if="!sourceFor(field.key)" class="mb-2 text-small text-subtle">
              {{ t('translation.emptySource') }}
            </p>

            <BaseTextarea
              :model-value="draftFor(activeLocale, field.key)"
              :rows="fieldRows(field.key)"
              :hint="fieldHint(field.key)"
              :placeholder="sourceFor(field.key) || field.label"
              @update:model-value="setDraft(activeLocale, field.key, $event)"
            />

            <p
              v-if="rowFor(activeLocale, field.key)?.status === 'stale' && rowFor(activeLocale, field.key)?.published_text"
              class="mt-2 text-small text-warning-ink"
            >
              {{ t('translation.publishedStays', { text: rowFor(activeLocale, field.key)?.published_text ?? '' }) }}
            </p>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>
