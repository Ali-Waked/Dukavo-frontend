<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { CheckCircle2, LoaderCircle, ShieldAlert, UserPlus } from '@/components/icons'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { acceptInvitation, fetchInvitation } from '@/services/registrationService'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import type { InvitationPreview } from '@/types/registration'
import { formatDateTime } from '@/utils/format'

/**
 * Invitation acceptance.
 *
 * The token is the authority, and the invited email is a second factor: the
 * server refuses a token used from a different address. This page never asks
 * for an account id, never accepts a token that failed inspection, and keeps
 * the password fields out of the DOM after success.
 */

const { t } = useI18n()
const route = useRoute()

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const hintedEmail = computed(() => (typeof route.query.email === 'string' ? route.query.email : ''))

const preview = ref<InvitationPreview | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const emailMismatch = ref(false)
const success = ref(false)

const form = reactive({
  email: '',
  name: '',
  password: '',
  password_confirmation: '',
})

const errors = reactive<Record<string, string>>({})

const workspaceName = computed(() => preview.value?.tenant.name ?? '')

async function load(): Promise<void> {
  if (!token.value) {
    loadError.value = t('invitation.missingToken')
    loading.value = false
    return
  }

  try {
    preview.value = await fetchInvitation(token.value)
    form.email = hintedEmail.value || ''
  } catch (caught) {
    loadError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : t('invitation.invalidBody')
  } finally {
    loading.value = false
  }
}

function clearErrors(): void {
  formError.value = null
  emailMismatch.value = false
  for (const key of Object.keys(errors)) delete errors[key]
}

function validate(): boolean {
  clearErrors()
  if (!form.email.trim()) errors.email = t('validation.required')
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = t('validation.email')
  if (!form.password) errors.password = t('validation.required')
  else if (form.password.length < 8) errors.password = t('validation.passwordMin')
  if (!form.password_confirmation) errors.password_confirmation = t('validation.required')
  else if (form.password_confirmation !== form.password) {
    errors.password_confirmation = t('validation.passwordMatch')
  }

  return Object.keys(errors).length === 0
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  submitting.value = true
  try {
    await acceptInvitation(token.value, {
      email: form.email.trim().toLowerCase(),
      name: form.name.trim() || null,
      password: form.password,
      password_confirmation: form.password_confirmation,
    })
    form.password = ''
    form.password_confirmation = ''
    success.value = true
  } catch (caught) {
    if (caught instanceof ApiError && caught.isNetworkError) {
      formError.value = t('auth.networkError')
    } else if (caught instanceof ApiError && caught.status === 429) {
      formError.value = t('auth.rateLimited')
    } else if (caught instanceof ApiError && caught.fields) {
      for (const [field, messages] of Object.entries(caught.fields)) {
        if (messages[0]) errors[field] = messages[0]
      }
      if (errors.email) emailMismatch.value = true
      if (!Object.keys(errors).length) formError.value = caught.message || t('error.title')
    } else {
      formError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
    }
  } finally {
    submitting.value = false
  }
}

onMounted(() => void load())
</script>

<template>
  <div class="surface p-6 shadow-xs sm:p-8">
    <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-muted" role="status">
      <LoaderCircle class="size-5 animate-spin" aria-hidden="true" />
      <span>{{ t('invitation.loading') }}</span>
    </div>

    <template v-else-if="success">
      <div class="text-center">
        <span class="mx-auto mb-4 grid size-12 place-items-center rounded-xl bg-success-soft text-success-ink ring-1 ring-success-border">
          <CheckCircle2 class="size-6" aria-hidden="true" />
        </span>
        <h1 class="text-h1 font-semibold tracking-tight text-ink">{{ t('invitation.successTitle') }}</h1>
        <p class="mx-auto mt-2 max-w-md text-body text-muted">
          {{ t('invitation.successBody', { workspace: workspaceName }) }}
        </p>
        <BaseButton variant="accent" class="mt-6" to="/login">{{ t('invitation.signIn') }}</BaseButton>
      </div>
    </template>

    <template v-else-if="loadError || !preview">
      <div class="text-center">
        <span class="mx-auto mb-4 grid size-12 place-items-center rounded-xl bg-danger-soft text-danger-ink">
          <ShieldAlert class="size-6" aria-hidden="true" />
        </span>
        <h1 class="text-h1 font-semibold tracking-tight text-ink">{{ t('invitation.invalidTitle') }}</h1>
        <p class="mx-auto mt-2 max-w-md text-body text-muted">{{ loadError ?? t('invitation.invalidBody') }}</p>
        <div class="mt-6 flex flex-wrap justify-center gap-3">
          <BaseButton to="/login" variant="secondary">{{ t('register.signIn') }}</BaseButton>
          <BaseButton to="/contact" variant="ghost">{{ t('registrationStatus.contactSupport') }}</BaseButton>
        </div>
      </div>
    </template>

    <template v-else>
      <header>
        <p class="text-caption font-semibold uppercase tracking-widest text-brand-ink">
          {{ t('invitation.eyebrow') }}
        </p>
        <h1 class="mt-2 text-h1 font-semibold tracking-tight text-ink">
          {{ t('invitation.title', { workspace: workspaceName }) }}
        </h1>
        <p class="mt-2 text-body text-muted">{{ t('invitation.subtitle') }}</p>
      </header>

      <dl class="mt-5 space-y-2 rounded-xl border border-line p-4 text-sm">
        <div class="flex items-center justify-between gap-4">
          <dt class="text-muted">{{ t('invitation.role') }}</dt>
          <dd class="text-end font-medium text-ink">{{ preview.role ?? '—' }}</dd>
        </div>
        <div class="flex items-center justify-between gap-4">
          <dt class="text-muted">{{ t('invitation.expires') }}</dt>
          <dd class="text-end font-medium text-ink">{{ formatDateTime(preview.expires_at) }}</dd>
        </div>
      </dl>

      <BaseAlert v-if="emailMismatch" tone="warning" class="mt-5" :title="t('invitation.emailMismatchTitle')">
        {{ t('invitation.emailMismatchBody') }}
      </BaseAlert>
      <BaseAlert v-if="formError" tone="danger" class="mt-5" dismissible @dismiss="formError = null">
        {{ formError }}
      </BaseAlert>

      <form class="mt-5 space-y-4" novalidate @submit.prevent="submit">
        <BaseInput
          v-model="form.email"
          name="email"
          type="email"
          :label="t('invitation.email')"
          :hint="t('invitation.emailHint')"
          :error="errors.email"
          autocomplete="email"
          required
        />

        <BaseInput
          v-model="form.name"
          name="name"
          :label="t('invitation.name')"
          :hint="t('common.optional')"
          :error="errors.name"
          autocomplete="name"
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="form.password"
            name="password"
            type="password"
            :label="t('invitation.password')"
            :hint="t('invitation.passwordHint')"
            :error="errors.password"
            autocomplete="new-password"
            required
          />
          <BaseInput
            v-model="form.password_confirmation"
            name="password_confirmation"
            type="password"
            :label="t('invitation.passwordConfirmation')"
            :error="errors.password_confirmation"
            autocomplete="new-password"
            required
          />
        </div>

        <BaseButton variant="accent" type="submit" block :loading="submitting" :icon="UserPlus">
          {{ submitting ? t('invitation.accepting') : t('invitation.accept') }}
        </BaseButton>
      </form>

      <p class="mt-5 border-t border-line pt-4 text-small text-muted">
        {{ t('invitation.existingAccount') }}
        <RouterLink to="/login" class="font-medium text-brand-ink underline-offset-4 hover:underline">
          {{ t('invitation.signIn') }}
        </RouterLink>
      </p>
    </template>
  </div>
</template>
