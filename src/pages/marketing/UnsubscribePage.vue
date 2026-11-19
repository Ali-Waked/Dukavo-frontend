<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { AlertTriangle, CheckCircle2, Mail, MailCheck, ShieldCheck } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useSeo } from '@/composables/useSeo'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import {
  confirmUnsubscribe,
  fetchUnsubscribeStatus,
  type UnsubscribeStatus,
} from '@/services/unsubscribeService'

/**
 * Public marketing unsubscribe.
 *
 * The token in the email is the authority, so this page works signed out. The
 * GET only reports what the link would do; nothing changes until the recipient
 * presses the button. Security and operational mail are never part of the
 * scope, and a replayed one-click POST is treated as success.
 */

const { t, tDynamic } = useI18n()
const { set: setSeo } = useSeo()
const route = useRoute()

setSeo({ title: t('unsubscribe.title'), description: t('unsubscribe.subtitle'), noindex: true })

const token = computed(() => {
  const fromPath = route.params.token
  const fromQuery = route.query.token

  if (typeof fromPath === 'string' && fromPath !== '') return fromPath
  if (typeof fromQuery === 'string' && fromQuery !== '') return fromQuery

  return ''
})

const loading = ref(true)
const working = ref(false)
const status = ref<UnsubscribeStatus | null>(null)
const invalid = ref(false)
const done = ref(false)
const error = ref<string | null>(null)

const alreadyUsed = computed(() => status.value?.already_used === true)
const expired = computed(() => status.value?.expired === true || (status.value !== null && !status.value.valid && !alreadyUsed.value))
const canConfirm = computed(
  () => token.value !== '' && status.value !== null && status.value.valid && !alreadyUsed.value && !done.value,
)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  invalid.value = false
  done.value = false
  error.value = null
  status.value = null

  if (token.value === '') {
    invalid.value = true
    loading.value = false
    return
  }

  try {
    status.value = await fetchUnsubscribeStatus(token.value)
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 410) {
      invalid.value = true
    } else {
      error.value = errorMessage(caught)
    }
  } finally {
    loading.value = false
  }
}

async function unsubscribe(): Promise<void> {
  if (!canConfirm.value) return

  working.value = true
  error.value = null

  try {
    await confirmUnsubscribe(token.value)
    done.value = true
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 410) {
      invalid.value = true
      status.value = null
    } else {
      error.value = errorMessage(caught)
    }
  } finally {
    working.value = false
  }
}

onMounted(load)
watch(token, load)
</script>

<template>
  <section class="mx-auto max-w-2xl px-6 py-16 sm:py-24">
    <div class="surface overflow-hidden">
      <div class="border-b border-line bg-surface-2 px-6 py-5">
        <div class="flex items-center gap-3">
          <span class="grid size-10 place-items-center rounded-full bg-brand-700/10 text-brand-ink">
            <Mail class="size-5" aria-hidden="true" />
          </span>
          <div>
            <h1 class="text-h2 font-semibold text-ink">{{ t('unsubscribe.title') }}</h1>
            <p class="text-small text-muted">{{ t('unsubscribe.subtitle') }}</p>
          </div>
        </div>
      </div>

      <div class="space-y-5 p-6">
        <div v-if="loading" class="grid place-items-center py-16">
          <span class="size-8 animate-spin rounded-full border-2 border-line border-t-brand-700" />
        </div>

        <BaseAlert v-else-if="error" tone="danger">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <span>{{ error }}</span>
            <BaseButton size="sm" variant="secondary" @click="load">
              {{ t('action.retry') }}
            </BaseButton>
          </div>
        </BaseAlert>

        <template v-else-if="invalid">
          <BaseAlert tone="warning">
            <p class="font-medium">{{ t('unsubscribe.invalidTitle') }}</p>
            <p class="mt-1 text-small">{{ t('unsubscribe.invalidBody') }}</p>
          </BaseAlert>
          <BaseButton variant="secondary" to="/">{{ t('unsubscribe.backHome') }}</BaseButton>
        </template>

        <template v-else-if="expired">
          <BaseAlert tone="warning">
            <p class="font-medium">{{ t('unsubscribe.expiredTitle') }}</p>
            <p class="mt-1 text-small">{{ t('unsubscribe.expiredBody') }}</p>
          </BaseAlert>
          <BaseButton variant="secondary" to="/">{{ t('unsubscribe.backHome') }}</BaseButton>
        </template>

        <template v-else-if="done">
          <div class="flex items-start gap-3 rounded-lg border border-success/30 bg-success-soft p-4">
            <CheckCircle2 class="mt-0.5 size-5 shrink-0 text-success-ink" aria-hidden="true" />
            <div>
              <p class="font-medium text-success-ink">{{ t('unsubscribe.doneTitle') }}</p>
              <p class="mt-1 text-small text-muted">{{ t('unsubscribe.doneBody') }}</p>
            </div>
          </div>
          <BaseButton variant="secondary" to="/">{{ t('unsubscribe.backHome') }}</BaseButton>
        </template>

        <template v-else-if="alreadyUsed">
          <div class="flex items-start gap-3 rounded-lg border border-line bg-surface-2 p-4">
            <MailCheck class="mt-0.5 size-5 shrink-0 text-muted" aria-hidden="true" />
            <div>
              <p class="font-medium text-ink">{{ t('unsubscribe.alreadyTitle') }}</p>
              <p class="mt-1 text-small text-muted">{{ t('unsubscribe.alreadyBody') }}</p>
            </div>
          </div>
          <BaseButton variant="secondary" to="/">{{ t('unsubscribe.backHome') }}</BaseButton>
        </template>

        <template v-else-if="status">
          <div class="rounded-lg border border-line bg-surface-2 p-4">
            <dl class="grid gap-3 text-small sm:grid-cols-2">
              <div>
                <dt class="text-caption text-muted">{{ t('unsubscribe.emailLabel') }}</dt>
                <dd class="font-medium text-ink">{{ status.email ?? '—' }}</dd>
              </div>
              <div>
                <dt class="text-caption text-muted">{{ t('unsubscribe.channelLabel') }}</dt>
                <dd class="font-medium text-ink">{{ tDynamic('unsubscribe.channel', status.channel) }}</dd>
              </div>
              <div class="sm:col-span-2">
                <dt class="text-caption text-muted">{{ t('unsubscribe.categoryLabel') }}</dt>
                <dd class="font-medium text-ink">{{ tDynamic('unsubscribe.category', status.category) }}</dd>
              </div>
            </dl>
          </div>

          <p class="text-small text-muted">{{ t('unsubscribe.confirmBody') }}</p>

          <div class="flex flex-wrap gap-2">
            <BaseButton :loading="working" :icon="MailCheck" @click="unsubscribe">
              {{ t('unsubscribe.confirm') }}
            </BaseButton>
            <BaseButton variant="ghost" to="/">
              {{ t('unsubscribe.keep') }}
            </BaseButton>
          </div>

          <BaseAlert tone="info">
            <div class="flex items-start gap-2">
              <ShieldCheck class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{{ t('unsubscribe.securityNote') }}</span>
            </div>
          </BaseAlert>
        </template>

        <BaseAlert v-else tone="danger">
          <div class="flex items-start gap-2">
            <AlertTriangle class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p class="font-medium">{{ t('unsubscribe.invalidTitle') }}</p>
              <p class="mt-1 text-small">{{ t('unsubscribe.invalidBody') }}</p>
            </div>
          </div>
        </BaseAlert>
      </div>
    </div>
  </section>
</template>
