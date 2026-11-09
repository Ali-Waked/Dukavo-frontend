<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Archive,
  Eye,
  Mail,
  MailCheck,
  Pencil,
  RefreshCw,
  Send,
  ShieldCheck,
} from '@/components/icons'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  fetchEmailTemplates,
  previewEmailTemplate,
  restoreEmailTemplate,
  testEmailTemplate,
  updateEmailTemplate,
} from '@/services/notificationAdminService'
import type {
  EmailTemplate,
  EmailTemplateCopy,
  EmailTemplateDraft,
  EmailTemplateLocale,
  EmailTemplatePreview,
  EmailTemplateTestResult,
} from '@/types/notificationAdmin'
import { formatDateTime } from '@/utils/format'

/**
 * Platform email template administration.
 *
 * The branded layouts stay in code; an operator may only change the plain-text
 * subject, heading and intro in each direction, disable an optional template,
 * preview the real render, send a test, or restore the shipped copy. Mandatory
 * account and security mail can never be switched off here — the backend
 * enforces that even if the switch is somehow submitted.
 */

const { t, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const templates = ref<EmailTemplate[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const search = ref('')
const groupFilter = ref('')

const canManage = computed(() => auth.can('notifications.manage'))

const groups = computed(() => {
  const seen = new Set<string>()
  for (const template of templates.value) {
    seen.add(template.group)
  }
  return [...seen].sort()
})

const groupOptions = computed(() => [
  { value: '', label: t('platform.emailTemplates.allGroups') },
  ...groups.value.map((group) => ({
    value: group,
    label: tDynamic('platform.emailTemplates.group', group),
  })),
])

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()

  return templates.value.filter((template) => {
    if (groupFilter.value && template.group !== groupFilter.value) return false
    if (!term) return true

    return (
      template.label.toLowerCase().includes(term) ||
      template.key.toLowerCase().includes(term) ||
      template.effective.subject.en.toLowerCase().includes(term)
    )
  })
})

const stats = computed(() => ({
  total: templates.value.length,
  optional: templates.value.filter((template) => template.optional).length,
  disabled: templates.value.filter((template) => !template.enabled).length,
}))

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    templates.value = (await fetchEmailTemplates()).templates
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

onMounted(load)

/* ------------------------------------------------------------------ editor */

const editing = ref<EmailTemplate | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)

const subjectEn = ref('')
const subjectAr = ref('')
const headingEn = ref('')
const headingAr = ref('')
const introEn = ref('')
const introAr = ref('')
const enabled = ref(true)

function copyFor(value: EmailTemplateCopy, locale: EmailTemplateLocale): string {
  return value[locale] ?? ''
}

function openEditor(template: EmailTemplate): void {
  editing.value = template
  formError.value = null
  subjectEn.value = copyFor(template.effective.subject, 'en')
  subjectAr.value = copyFor(template.effective.subject, 'ar')
  headingEn.value = copyFor(template.effective.heading, 'en')
  headingAr.value = copyFor(template.effective.heading, 'ar')
  introEn.value = copyFor(template.effective.intro, 'en')
  introAr.value = copyFor(template.effective.intro, 'ar')
  enabled.value = template.enabled
}

function draft(): EmailTemplateDraft {
  return {
    subject: { en: subjectEn.value, ar: subjectAr.value },
    heading: { en: headingEn.value, ar: headingAr.value },
    intro: { en: introEn.value, ar: introAr.value },
    ...(editing.value?.optional ? { enabled: enabled.value } : {}),
  }
}

async function save(): Promise<void> {
  if (!editing.value) return

  saving.value = true
  formError.value = null

  try {
    const updated = await updateEmailTemplate(editing.value.key, draft())
    replace(updated)
    editing.value = null
    toast.success(t('platform.emailTemplates.saved'))
  } catch (caught) {
    formError.value = errorMessage(caught)
  } finally {
    saving.value = false
  }
}

function replace(updated: EmailTemplate): void {
  const index = templates.value.findIndex((template) => template.key === updated.key)
  if (index !== -1) {
    templates.value[index] = updated
  }
}

/* ----------------------------------------------------------------- preview */

const previewOpen = ref(false)
const previewLoading = ref(false)
const preview = ref<EmailTemplatePreview | null>(null)
const previewLocale = ref<EmailTemplateLocale>('en')
const previewTarget = ref<EmailTemplate | null>(null)

async function runPreview(template: EmailTemplate, locale: EmailTemplateLocale): Promise<void> {
  previewTarget.value = template

  previewLocale.value = locale
  preview.value = null
  previewOpen.value = true
  previewLoading.value = true

  try {
    const payload: { locale: EmailTemplateLocale } & EmailTemplateDraft =
      editing.value?.key === template.key
        ? { locale, ...draft() }
        : { locale }

    preview.value = await previewEmailTemplate(template.key, payload)
  } catch (caught) {
    toast.error(errorMessage(caught))
    previewOpen.value = false
  } finally {
    previewLoading.value = false
  }
}

async function switchPreviewLocale(locale: EmailTemplateLocale): Promise<void> {
  if (!previewTarget.value) return
  await runPreview(previewTarget.value, locale)
}

function previewCurrent(locale: EmailTemplateLocale): void {
  if (editing.value) {
    void runPreview(editing.value, locale)
  }
}

function testCurrent(): void {
  if (editing.value) {
    openTest(editing.value, 'en')
  }
}

/* --------------------------------------------------------------- test send */

const testOpen = ref(false)
const testTarget = ref<EmailTemplate | null>(null)
const testEmail = ref('')
const testLocale = ref<EmailTemplateLocale>('en')
const testing = ref(false)
const testResult = ref<EmailTemplateTestResult | null>(null)

const localeOptions = computed(() => [
  { value: 'en', label: t('platform.emailTemplates.localeEn') },
  { value: 'ar', label: t('platform.emailTemplates.localeAr') },
])

function openTest(template: EmailTemplate, locale: EmailTemplateLocale): void {
  testTarget.value = template
  testLocale.value = locale
  testEmail.value = auth.user?.email ?? ''
  testResult.value = null
  testOpen.value = true
}

async function sendTest(): Promise<void> {
  if (!testTarget.value) return

  testing.value = true
  testResult.value = null

  try {
    testResult.value = await testEmailTemplate(testTarget.value.key, {
      locale: testLocale.value,
      email: testEmail.value.trim() || null,
    })
    toast.success(t('platform.emailTemplates.testSent'))
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    testing.value = false
  }
}

/* ----------------------------------------------------------------- restore */

const restoreTarget = ref<EmailTemplate | null>(null)
const restoring = ref(false)

async function restore(): Promise<void> {
  if (!restoreTarget.value) return

  restoring.value = true

  try {
    const restored = await restoreEmailTemplate(restoreTarget.value.key)
    replace(restored)
    restoreTarget.value = null
    toast.success(t('platform.emailTemplates.restored'))
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    restoring.value = false
  }
}

function isOverridden(template: EmailTemplate): boolean {
  return (
    Object.keys(template.overrides.subject).length > 0 ||
    Object.keys(template.overrides.heading).length > 0 ||
    Object.keys(template.overrides.intro).length > 0 ||
    !template.enabled
  )
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('platform.emailTemplates.title')"
      :description="t('platform.emailTemplates.subtitle')"
    >
      <template #actions>
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <div class="grid gap-3 sm:grid-cols-3">
      <div class="surface p-4">
        <p class="text-caption text-muted">{{ t('platform.emailTemplates.statTotal') }}</p>
        <p class="text-h3 font-semibold text-ink">{{ stats.total }}</p>
      </div>
      <div class="surface p-4">
        <p class="text-caption text-muted">{{ t('platform.emailTemplates.statOptional') }}</p>
        <p class="text-h3 font-semibold text-ink">{{ stats.optional }}</p>
      </div>
      <div class="surface p-4">
        <p class="text-caption text-muted">{{ t('platform.emailTemplates.statDisabled') }}</p>
        <p class="text-h3 font-semibold" :class="stats.disabled > 0 ? 'text-warning-ink' : 'text-ink'">
          {{ stats.disabled }}
        </p>
      </div>
    </div>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseInput
        v-model="search"
        class="min-w-56 flex-1"
        type="search"
        :label="t('action.search')"
        :placeholder="t('platform.emailTemplates.searchPlaceholder')"
      />
      <BaseSelect v-model="groupFilter" class="w-56" :label="t('platform.emailTemplates.groupLabel')" :options="groupOptions" />
    </div>

    <div v-if="loading" class="grid place-items-center py-24">
      <span class="size-8 animate-spin rounded-full border-2 border-line border-t-brand-700" />
    </div>

    <BaseEmptyState
      v-else-if="filtered.length === 0"
      :icon="Mail"
      :title="t('platform.emailTemplates.empty')"
      :description="t('platform.emailTemplates.emptyBody')"
    />

    <div v-else class="space-y-3">
      <article
        v-for="template in filtered"
        :key="template.key"
        class="surface p-5"
        :class="template.enabled ? '' : 'opacity-80'"
      >
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-h4 font-semibold text-ink">{{ template.label }}</h2>
              <BaseBadge :tone="template.enabled ? 'success' : 'neutral'">
                {{ template.enabled ? t('platform.emailTemplates.enabled') : t('platform.emailTemplates.disabled') }}
              </BaseBadge>
              <BaseBadge :tone="template.optional ? 'info' : 'brand'">
                <ShieldCheck v-if="!template.optional" class="size-3.5" aria-hidden="true" />
                {{ template.optional ? t('platform.emailTemplates.optional') : t('platform.emailTemplates.mandatory') }}
              </BaseBadge>
              <BaseBadge v-if="isOverridden(template)" tone="warning">
                {{ t('platform.emailTemplates.customised') }}
              </BaseBadge>
            </div>

            <p class="mt-1 font-mono text-caption text-subtle">{{ template.key }}</p>
            <p class="mt-2 line-clamp-2 max-w-3xl text-small text-muted">
              {{ template.effective.subject.en }}
            </p>

            <div class="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-caption text-subtle">
              <span>{{ tDynamic('platform.emailTemplates.group', template.group) }}</span>
              <span>
                {{ template.updated_at
                  ? t('platform.emailTemplates.updated', { date: formatDateTime(template.updated_at) })
                  : t('platform.emailTemplates.neverUpdated') }}
              </span>
            </div>
          </div>

          <div class="flex shrink-0 flex-wrap items-center gap-1">
            <BaseButton size="sm" variant="ghost" :icon="Eye" @click="runPreview(template, 'en')">
              {{ t('platform.emailTemplates.preview') }}
            </BaseButton>
            <BaseButton
              v-if="canManage"
              size="sm"
              variant="ghost"
              :icon="Send"
              @click="openTest(template, 'en')"
            >
              {{ t('platform.emailTemplates.test') }}
            </BaseButton>
            <BaseButton
              v-if="canManage"
              size="sm"
              variant="secondary"
              :icon="Pencil"
              @click="openEditor(template)"
            >
              {{ t('action.edit') }}
            </BaseButton>
            <BaseButton
              v-if="canManage && isOverridden(template)"
              size="sm"
              variant="ghost"
              :icon="Archive"
              @click="restoreTarget = template"
            >
              {{ t('action.restore') }}
            </BaseButton>
          </div>
        </div>
      </article>
    </div>

    <!-- edit -->
    <BaseModal
      :open="editing !== null"
      :title="t('platform.emailTemplates.editTitle')"
      size="xl"
      @close="editing = null"
    >
      <div v-if="editing" class="space-y-5">
        <BaseAlert v-if="formError" tone="danger" dismissible @dismiss="formError = null">
          {{ formError }}
        </BaseAlert>

        <div class="rounded-lg border border-line bg-surface-2 p-3">
          <p class="font-mono text-caption text-subtle">{{ editing.key }}</p>
          <p class="mt-1 text-small text-muted">
            {{ t('platform.emailTemplates.variablesHint') }}
          </p>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <code
              v-for="variable in editing.variables"
              :key="variable"
              class="rounded bg-inset px-1.5 py-0.5 font-mono text-caption text-ink"
            >{ {{ variable }} }</code>
          </div>
        </div>

        <div v-if="editing.optional" class="rounded-lg border border-line p-3">
          <BaseSwitch
            v-model="enabled"
            :label="t('platform.emailTemplates.enable')"
            :hint="t('platform.emailTemplates.enableHint')"
          />
        </div>
        <BaseAlert v-else tone="info">
          {{ t('platform.emailTemplates.securityLocked') }}
        </BaseAlert>

        <div class="grid gap-5 lg:grid-cols-2">
          <div class="space-y-4 rounded-lg border border-line p-4" dir="ltr">
            <h3 class="text-sm font-semibold text-ink">{{ t('platform.emailTemplates.localeEn') }}</h3>
            <BaseInput v-model="subjectEn" :label="t('platform.emailTemplates.subject')" :maxlength="180" />
            <BaseInput v-model="headingEn" :label="t('platform.emailTemplates.heading')" :maxlength="180" />
            <BaseTextarea v-model="introEn" :label="t('platform.emailTemplates.intro')" :rows="4" :maxlength="2000" />
          </div>

          <div class="space-y-4 rounded-lg border border-line p-4" dir="rtl">
            <h3 class="text-sm font-semibold text-ink">{{ t('platform.emailTemplates.localeAr') }}</h3>
            <BaseInput v-model="subjectAr" :label="t('platform.emailTemplates.subject')" :maxlength="180" />
            <BaseInput v-model="headingAr" :label="t('platform.emailTemplates.heading')" :maxlength="180" />
            <BaseTextarea v-model="introAr" :label="t('platform.emailTemplates.intro')" :rows="4" :maxlength="2000" />
          </div>
        </div>

        <p class="text-caption text-subtle">{{ t('platform.emailTemplates.sampleNote') }}</p>

        <div class="flex flex-wrap justify-between gap-3 border-t border-line pt-4">
          <div class="flex flex-wrap gap-2">
            <BaseButton variant="secondary" :icon="Eye" @click="previewCurrent('en')">
              {{ t('platform.emailTemplates.previewEn') }}
            </BaseButton>
            <BaseButton variant="secondary" :icon="Eye" @click="previewCurrent('ar')">
              {{ t('platform.emailTemplates.previewAr') }}
            </BaseButton>
            <BaseButton variant="ghost" :icon="Send" @click="testCurrent">
              {{ t('platform.emailTemplates.test') }}
            </BaseButton>
          </div>
          <div class="flex gap-2">
            <BaseButton variant="ghost" @click="editing = null">{{ t('action.cancel') }}</BaseButton>
            <BaseButton :loading="saving" @click="save">{{ t('action.saveChanges') }}</BaseButton>
          </div>
        </div>
      </div>
    </BaseModal>

    <!-- preview -->
    <BaseModal
      :open="previewOpen"
      :title="t('platform.emailTemplates.previewTitle')"
      size="xl"
      @close="previewOpen = false"
    >
      <div v-if="previewLoading" class="grid place-items-center py-24">
        <span class="size-8 animate-spin rounded-full border-2 border-line border-t-brand-700" />
      </div>

      <div v-else-if="preview" class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex gap-2">
            <BaseButton
              size="sm"
              :variant="previewLocale === 'en' ? 'primary' : 'secondary'"
              @click="switchPreviewLocale('en')"
            >
              {{ t('platform.emailTemplates.localeEn') }}
            </BaseButton>
            <BaseButton
              size="sm"
              :variant="previewLocale === 'ar' ? 'primary' : 'secondary'"
              @click="switchPreviewLocale('ar')"
            >
              {{ t('platform.emailTemplates.localeAr') }}
            </BaseButton>
          </div>
          <p class="min-w-0 flex-1 truncate text-end text-caption text-subtle">
            {{ t('platform.emailTemplates.subjectLine', { subject: preview.subject }) }}
          </p>
        </div>

        <iframe
          :srcdoc="preview.html"
          sandbox=""
          :title="t('platform.emailTemplates.previewTitle')"
          class="h-[32rem] w-full rounded-lg border border-line bg-white"
        />
      </div>
    </BaseModal>

    <!-- test send -->
    <BaseModal
      :open="testOpen"
      :title="t('platform.emailTemplates.testTitle')"
      @close="testOpen = false"
    >
      <div v-if="testTarget" class="space-y-4">
        <p class="text-small text-muted">{{ t('platform.emailTemplates.testBody') }}</p>

        <BaseInput v-model="testEmail" type="email" :label="t('platform.emailTemplates.testEmail')" />
        <BaseSelect v-model="testLocale" :label="t('platform.emailTemplates.locale')" :options="localeOptions" />

        <BaseAlert v-if="testResult" tone="success">
          <p>{{ t('platform.emailTemplates.testSentTo', { email: testResult.email, transport: testResult.transport }) }}</p>
          <p class="mt-1 text-caption">{{ t('platform.emailTemplates.testUnconfirmed') }}</p>
        </BaseAlert>

        <div class="flex justify-end gap-2 border-t border-line pt-4">
          <BaseButton variant="ghost" @click="testOpen = false">{{ t('action.close') }}</BaseButton>
          <BaseButton :loading="testing" :icon="MailCheck" @click="sendTest">
            {{ t('platform.emailTemplates.sendTest') }}
          </BaseButton>
        </div>
      </div>
    </BaseModal>

    <!-- restore -->
    <BaseModal
      :open="restoreTarget !== null"
      :title="t('platform.emailTemplates.restoreTitle')"
      @close="restoreTarget = null"
    >
      <p class="text-small text-muted">{{ t('platform.emailTemplates.restoreBody') }}</p>
      <div class="mt-5 flex justify-end gap-2">
        <BaseButton variant="ghost" @click="restoreTarget = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="restoring" :icon="Archive" @click="restore">
          {{ t('action.restore') }}
        </BaseButton>
      </div>
    </BaseModal>
  </div>
</template>
