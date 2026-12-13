<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSpinner from '@/components/ui/BaseSpinner.vue'
import { ApiError } from '@/lib/axiosClient'
import { useI18n } from '@/i18n'
import { cancelAccountDeletion, fetchAccountDeletionStatus, requestAccountDeletion } from '@/services/profileService'
import type { AccountDeletionEligibility } from '@/types/profile'

const { t } = useI18n()

const loading = ref(true)
const submitting = ref(false)
const cancelling = ref(false)
const error = ref<string | null>(null)
const status = ref<AccountDeletionEligibility | null>(null)
const form = reactive({ current_password: '', confirmation: '', reason: '' })
const fieldErrors = reactive<Record<string, string>>({})

const request = computed(() => status.value?.current_request ?? null)
const blockers = computed(() => status.value?.blockers ?? [])

function blockerLabel(code: string): string {
  const map: Record<string, string> = {
    tenant_owner_transfer_required: t('profile.deletion.blockerOwner'),
    last_super_admin: t('profile.deletion.blockerLastAdmin'),
  }
  return map[code] ?? code
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    status.value = await fetchAccountDeletionStatus()
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : t('profile.deletion.loadError')
  } finally {
    loading.value = false
  }
}

async function submit(): Promise<void> {
  submitting.value = true
  error.value = null
  fieldErrors.current_password = ''
  fieldErrors.confirmation = ''
  try {
    const result = await requestAccountDeletion({
      current_password: form.current_password,
      confirmation: form.confirmation,
      reason: form.reason || undefined,
    })
    status.value = result.eligibility
    form.current_password = ''
    form.confirmation = ''
    form.reason = ''
  } catch (e) {
    if (e instanceof ApiError && e.fields) {
      fieldErrors.current_password = e.fields.current_password?.[0] ?? ''
      fieldErrors.confirmation = e.fields.confirmation?.[0] ?? ''
      if (!fieldErrors.current_password && !fieldErrors.confirmation) error.value = e.message
    } else {
      error.value = e instanceof ApiError ? e.message : t('profile.deletion.requestError')
    }
  } finally {
    submitting.value = false
  }
}

async function cancelRequest(): Promise<void> {
  if (!request.value) return
  cancelling.value = true
  error.value = null
  try {
    const result = await cancelAccountDeletion(request.value.id)
    status.value = result.eligibility
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : t('profile.deletion.cancelError')
  } finally {
    cancelling.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="card border-danger/30 p-5 sm:p-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="section-title text-danger">{{ t('profile.deletion.title') }}</h2>
        <p class="section-subtitle">{{ t('profile.deletion.subtitle') }}</p>
      </div>
      <BaseBadge v-if="request" :tone="request.status === 'completed' ? 'danger' : request.status === 'cancelled' ? 'neutral' : 'warning'">
        {{ request.status_label }}
      </BaseBadge>
    </div>

    <BaseAlert v-if="error" tone="danger" class="mt-4">{{ error }}</BaseAlert>

    <div v-if="loading" class="mt-4 flex items-center gap-2 text-sm text-subtle">
      <BaseSpinner size="sm" /> {{ t('common.loading') }}
    </div>

    <template v-else-if="status">
      <div class="mt-4 rounded-lg border border-line bg-surface-muted p-4 text-sm text-muted">
        <p class="font-medium text-ink">{{ t('profile.deletion.whatHappens') }}</p>
        <ul class="mt-2 list-disc space-y-1 ps-5">
          <li>{{ t('profile.deletion.itemAnonymize') }}</li>
          <li>{{ t('profile.deletion.itemSessions') }}</li>
          <li>{{ t('profile.deletion.itemBusiness') }}</li>
          <li>{{ t('profile.deletion.itemAudit') }}</li>
        </ul>
        <p v-if="status.policy.grace_period_days > 0" class="mt-3">
          {{ t('profile.deletion.gracePeriod', { days: String(status.policy.grace_period_days) }) }}
        </p>
      </div>

      <div v-if="blockers.length > 0" class="mt-4">
        <BaseAlert tone="warning">
          <p class="font-medium">{{ t('profile.deletion.blockedTitle') }}</p>
          <ul class="mt-2 list-disc space-y-1 ps-5">
            <li v-for="(b, i) in blockers" :key="i">{{ blockerLabel(b.code) }}<span v-if="b.tenant_name">: {{ b.tenant_name }}</span></li>
          </ul>
        </BaseAlert>
      </div>

      <div v-if="request && request.status !== 'cancelled'" class="mt-4 rounded-lg border border-line p-4 text-sm">
        <p class="font-medium text-ink">{{ t('profile.deletion.currentRequest') }}</p>
        <p class="mt-1 text-muted">{{ t('profile.deletion.status') }}: {{ request.status_label }}</p>
        <p v-if="request.scheduled_for" class="mt-1 text-muted">{{ t('profile.deletion.scheduledFor') }}: {{ request.scheduled_for }}</p>
        <p v-if="request.failure_reason" class="mt-1 text-danger">{{ request.failure_reason }}</p>
        <div v-if="request.can_cancel" class="mt-3">
          <BaseButton variant="secondary" :loading="cancelling" @click="cancelRequest">{{ t('profile.deletion.cancel') }}</BaseButton>
        </div>
      </div>

      <form v-else class="mt-5 space-y-4" @submit.prevent="submit">
        <BaseInput
          v-model="form.current_password"
          type="password"
          :label="t('profile.deletion.currentPassword')"
          :error="fieldErrors.current_password"
          autocomplete="current-password"
          required
        />
        <BaseInput
          v-model="form.confirmation"
          :label="t('profile.deletion.confirmationLabel', { phrase: status.policy.confirmation_phrase })"
          :error="fieldErrors.confirmation"
          :placeholder="status.policy.confirmation_phrase"
          required
        />
        <BaseInput
          v-model="form.reason"
          :label="t('profile.deletion.reason')"
          :placeholder="t('profile.deletion.reasonPlaceholder')"
        />
        <BaseAlert v-if="!status.eligible" tone="warning">{{ t('profile.deletion.blockedSubmit') }}</BaseAlert>
        <div class="flex items-center gap-3">
          <BaseButton type="submit" variant="danger" :loading="submitting" :disabled="!status.eligible">
            {{ t('profile.deletion.submit') }}
          </BaseButton>
        </div>
      </form>
    </template>
  </section>
</template>
