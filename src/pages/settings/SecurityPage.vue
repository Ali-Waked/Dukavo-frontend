<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  Activity,
  CheckCircle2,
  Copy,
  Download,
  Globe,
  KeyRound,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'
import { useToast } from '@/composables/useToast'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSpinner from '@/components/ui/BaseSpinner.vue'
import { ApiError } from '@/lib/axiosClient'
import {
  confirmTwoFactor,
  disableTwoFactor,
  fetchSecurityActivity,
  fetchSessions,
  fetchTwoFactorStatus,
  regenerateRecoveryCodes,
  revokeOtherSessions,
  revokeSession,
  startTwoFactorSetup,
  updatePassword,
} from '@/services/profileService'
import type { PaginationMeta } from '@/types/api'
import type {
  ProfileSession,
  SecurityEvent,
  TwoFactorSetup,
  TwoFactorStatus,
} from '@/types/profile'
import { formatDate, formatDateTime, formatRelative } from '@/utils/format'

/**
 * The Security tab: password, two-factor, devices and account history.
 *
 * Changing the password signs every other device out — a real expectation, not
 * a footnote — so the copy says so and the session list is refreshed afterwards.
 * The caller's own session never carries a revoke button, so "sign out other
 * devices" cannot lock the user out of the one they are on.
 *
 * TOTP secrets and recovery codes are shown only at the moment they are created.
 * Nothing here can read them again, because the API cannot either.
 */

const { t } = useI18n()
const toast = useToast()

/* -------------------------------------------------------------- password */

const passwordForm = reactive({
  current_password: '',
  password: '',
  password_confirmation: '',
})
const errors = reactive<Record<string, string>>({})
const generalError = ref<string | null>(null)
const savingPassword = ref(false)

const passwordStrength = computed(() => {
  const value = passwordForm.password
  const checks = [
    value.length >= 12,
    /[a-z]/.test(value) && /[A-Z]/.test(value),
    /\d/.test(value),
    /[^A-Za-z0-9]/.test(value),
  ]
  const score = value === '' ? 0 : checks.filter(Boolean).length

  const labels: MessageKey[] = [
    'security.strength.empty',
    'security.strength.weak',
    'security.strength.fair',
    'security.strength.good',
    'security.strength.strong',
  ]

  return {
    score,
    label: t(labels[score] ?? 'security.strength.weak'),
    tone: score >= 3 ? 'success' : score === 2 ? 'warning' : 'danger',
  }
})

function clearErrors(): void {
  generalError.value = null
  for (const key of Object.keys(errors)) {
    delete errors[key]
  }
}

function captureApiError(error: unknown, fallbackKey: MessageKey): void {
  if (error instanceof ApiError && error.isValidation && error.fields) {
    for (const [field, messages] of Object.entries(error.fields)) {
      if (messages[0]) errors[field] = messages[0]
    }
    return
  }

  generalError.value = error instanceof ApiError ? error.message : t(fallbackKey)
}

async function changePassword(): Promise<void> {
  clearErrors()
  savingPassword.value = true

  try {
    await updatePassword({
      current_password: passwordForm.current_password,
      password: passwordForm.password,
      password_confirmation: passwordForm.password_confirmation,
    })

    passwordForm.current_password = ''
    passwordForm.password = ''
    passwordForm.password_confirmation = ''
    toast.success(t('security.passwordUpdated'))
    await loadSessions()
  } catch (error) {
    captureApiError(error, 'security.passwordFailed')
  } finally {
    savingPassword.value = false
  }
}

/* ----------------------------------------------------------- two factor */

const twoFactor = ref<TwoFactorStatus | null>(null)
const twoFactorLoading = ref(true)
const twoFactorBusy = ref(false)
const twoFactorError = ref<string | null>(null)

const setup = ref<TwoFactorSetup | null>(null)
const setupOpen = ref(false)
const setupCode = ref('')
const setupError = ref<string | null>(null)

const recoveryCodes = ref<string[]>([])
const recoveryCodesOpen = ref(false)
const codesCopied = ref(false)

const regenerateOpen = ref(false)
const regenerateCode = ref('')
const regenerateError = ref<string | null>(null)

const disableOpen = ref(false)
const disablePassword = ref('')
const disableCode = ref('')
const disableRecovery = ref('')
const disableUseRecovery = ref(false)
const disableError = ref<string | null>(null)

const isEnabled = computed(() => twoFactor.value?.enabled === true)
const canRestartSetup = computed(
  () => !isEnabled.value && twoFactor.value?.pending === true,
)

async function loadTwoFactor(): Promise<void> {
  twoFactorLoading.value = true
  twoFactorError.value = null

  try {
    twoFactor.value = await fetchTwoFactorStatus()
  } catch (error) {
    twoFactorError.value = error instanceof ApiError ? error.message : t('security.twoFactorLoadFailed')
  } finally {
    twoFactorLoading.value = false
  }
}

function resetSetup(): void {
  setup.value = null
  setupCode.value = ''
  setupError.value = null
  setupOpen.value = false
}

async function beginSetup(): Promise<void> {
  twoFactorBusy.value = true
  twoFactorError.value = null
  setupError.value = null

  try {
    setup.value = await startTwoFactorSetup()
    setupCode.value = ''
    setupOpen.value = true
  } catch (error) {
    twoFactorError.value = error instanceof ApiError ? error.message : t('security.twoFactorSetupFailed')
  } finally {
    twoFactorBusy.value = false
  }
}

async function confirmSetup(): Promise<void> {
  setupError.value = null

  if (!setupCode.value.trim()) {
    setupError.value = t('validation.required')
    return
  }

  twoFactorBusy.value = true

  try {
    const result = await confirmTwoFactor(setupCode.value.trim())
    recoveryCodes.value = result.codes
    twoFactor.value = result.two_factor
    resetSetup()
    recoveryCodesOpen.value = true
    toast.success(t('security.twoFactorEnabled'))
  } catch (error) {
    setupError.value = error instanceof ApiError ? error.message : t('security.twoFactorConfirmFailed')
  } finally {
    twoFactorBusy.value = false
  }
}

function closeRecoveryCodes(): void {
  recoveryCodesOpen.value = false
  recoveryCodes.value = []
  codesCopied.value = false
}

function openRegenerate(): void {
  regenerateCode.value = ''
  regenerateError.value = null
  regenerateOpen.value = true
}

async function submitRegenerate(): Promise<void> {
  regenerateError.value = null

  if (!regenerateCode.value.trim()) {
    regenerateError.value = t('validation.required')
    return
  }

  twoFactorBusy.value = true

  try {
    const result = await regenerateRecoveryCodes(regenerateCode.value.trim())
    recoveryCodes.value = result.codes
    if (twoFactor.value) {
      twoFactor.value = { ...twoFactor.value, recovery_codes_count: result.recovery_codes_count }
    }
    regenerateOpen.value = false
    regenerateCode.value = ''
    recoveryCodesOpen.value = true
    toast.success(t('security.recoveryCodesRegenerated'))
  } catch (error) {
    regenerateError.value = error instanceof ApiError ? error.message : t('security.recoveryCodesFailed')
  } finally {
    twoFactorBusy.value = false
  }
}

function openDisable(): void {
  disablePassword.value = ''
  disableCode.value = ''
  disableRecovery.value = ''
  disableUseRecovery.value = false
  disableError.value = null
  disableOpen.value = true
}

async function submitDisable(): Promise<void> {
  disableError.value = null

  if (!disablePassword.value) {
    disableError.value = t('security.currentPasswordRequired')
    return
  }

  if (
    (disableUseRecovery.value && !disableRecovery.value.trim()) ||
    (!disableUseRecovery.value && !disableCode.value.trim())
  ) {
    disableError.value = t('security.factorRequired')
    return
  }

  twoFactorBusy.value = true

  try {
    const result = await disableTwoFactor({
      password: disablePassword.value,
      code: disableUseRecovery.value ? null : disableCode.value.trim(),
      recovery_code: disableUseRecovery.value ? disableRecovery.value.trim() : null,
    })

    twoFactor.value = result.two_factor
    disableOpen.value = false
    toast.success(t('security.twoFactorDisabled'))
  } catch (error) {
    disableError.value = error instanceof ApiError ? error.message : t('security.twoFactorDisableFailed')
  } finally {
    twoFactorBusy.value = false
  }
}

async function copySecret(): Promise<void> {
  if (!setup.value) return

  try {
    await navigator.clipboard.writeText(setup.value.secret)
    toast.success(t('action.copied'))
  } catch {
    toast.error(t('security.copyFailed'))
  }
}

async function copyCodes(): Promise<void> {
  try {
    await navigator.clipboard.writeText(recoveryCodes.value.join('\n'))
    codesCopied.value = true
    toast.success(t('action.copied'))
  } catch {
    toast.error(t('security.copyFailed'))
  }
}

function downloadCodes(): void {
  const blob = new Blob(
    [
      `${t('security.recoveryCodesTitle')}\n\n`,
      recoveryCodes.value.join('\n'),
      `\n\n${t('security.recoveryCodesOnce')}\n`,
    ],
    { type: 'text/plain' },
  )
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'dukavo-recovery-codes.txt'
  anchor.click()
  URL.revokeObjectURL(url)
}

/* ------------------------------------------------------------- sessions */

const sessions = ref<ProfileSession[]>([])
const sessionsLoading = ref(true)
const sessionsError = ref<string | null>(null)
const revokingId = ref<number | string | null>(null)
const revokingOthers = ref(false)
const pendingRevoke = ref<ProfileSession | null>(null)
const confirmingRevokeOthers = ref(false)

const otherSessions = computed(() => sessions.value.filter((session) => !session.is_current))

async function loadSessions(): Promise<void> {
  sessionsLoading.value = true
  sessionsError.value = null

  try {
    sessions.value = await fetchSessions()
  } catch (error) {
    sessionsError.value = error instanceof ApiError ? error.message : t('security.sessionsFailed')
  } finally {
    sessionsLoading.value = false
  }
}

async function confirmRevoke(): Promise<void> {
  const session = pendingRevoke.value
  if (!session) return

  revokingId.value = session.id

  try {
    await revokeSession(session.id)
    sessions.value = sessions.value.filter((entry) => entry.id !== session.id)
    pendingRevoke.value = null
    toast.success(t('security.sessionRevoked'))
  } catch (error) {
    generalError.value = error instanceof ApiError ? error.message : t('security.revokeFailed')
  } finally {
    revokingId.value = null
  }
}

async function confirmRevokeOthers(): Promise<void> {
  revokingOthers.value = true

  try {
    await revokeOtherSessions()
    await loadSessions()
    confirmingRevokeOthers.value = false
    toast.success(t('security.sessionsRevoked'))
  } catch (error) {
    generalError.value = error instanceof ApiError ? error.message : t('security.revokeFailed')
  } finally {
    revokingOthers.value = false
  }
}

function describeSession(session: ProfileSession): string {
  return session.last_activity_at
    ? t('security.lastUsed', { time: formatRelative(session.last_activity_at) })
    : t('security.neverUsed')
}

function sessionMeta(session: ProfileSession): string[] {
  return [
    session.browser,
    session.platform,
    session.country_name,
    session.ip_address,
  ].filter((value): value is string => Boolean(value))
}

/* ------------------------------------------------------------- activity */

const WEB_PER_PAGE = 10
const activity = ref<SecurityEvent[]>([])
const activityMeta = ref<PaginationMeta | null>(null)
const activityLoading = ref(true)
const activityError = ref<string | null>(null)

const hasMoreActivity = computed(
  () => activityMeta.value !== null && activityMeta.value.current_page < activityMeta.value.last_page,
)

const EVENT_KEYS: Record<string, MessageKey> = {
  login_successful: 'security.event.loginSuccessful',
  login_failed: 'security.event.loginFailed',
  logout: 'security.event.logout',
  password_changed: 'security.event.passwordChanged',
  two_factor_enabled: 'security.event.twoFactorEnabled',
  two_factor_disabled: 'security.event.twoFactorDisabled',
  two_factor_challenge_failed: 'security.event.twoFactorChallengeFailed',
  recovery_codes_regenerated: 'security.event.recoveryCodesRegenerated',
  session_revoked: 'security.event.sessionRevoked',
  sessions_revoked: 'security.event.sessionsRevoked',
  email_verified: 'security.event.emailVerified',
  phone_verified: 'security.event.phoneVerified',
  preferences_updated: 'security.event.preferencesUpdated',
}

function eventLabel(event: SecurityEvent): string {
  const key = EVENT_KEYS[event.event]
  return key ? t(key) : event.label
}

async function loadActivity(reset = true): Promise<void> {
  activityLoading.value = true
  activityError.value = null

  try {
    const page = reset ? 1 : (activityMeta.value?.current_page ?? 0) + 1
    const result = await fetchSecurityActivity({ page, per_page: WEB_PER_PAGE })
    activity.value = reset ? result.data : [...activity.value, ...result.data]
    activityMeta.value = result.meta
  } catch (error) {
    activityError.value = error instanceof ApiError ? error.message : t('security.activityFailed')
  } finally {
    activityLoading.value = false
  }
}

onMounted(() => {
  void loadTwoFactor()
  void loadSessions()
  void loadActivity()
})
</script>

<template>
  <div class="space-y-5">
    <BaseAlert v-if="generalError" tone="danger" dismissible @dismiss="generalError = null">
      {{ generalError }}
    </BaseAlert>

    <!-- Password -->
    <section class="surface p-5" :aria-label="t('security.changePassword')">
      <div class="flex items-start gap-3">
        <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
          <KeyRound class="size-5" aria-hidden="true" />
        </span>
        <div class="min-w-0">
          <h2 class="text-h4 font-semibold text-ink">{{ t('security.changePassword') }}</h2>
          <p class="mt-1 text-small text-muted">{{ t('security.changePasswordDesc') }}</p>
        </div>
      </div>

      <form class="mt-4 max-w-md space-y-4" novalidate @submit.prevent="changePassword">
        <BaseInput
          v-model="passwordForm.current_password"
          type="password"
          :label="t('security.currentPassword')"
          :error="errors.current_password"
          autocomplete="current-password"
          required
        />

        <div>
          <BaseInput
            v-model="passwordForm.password"
            type="password"
            :label="t('security.newPassword')"
            :error="errors.password"
            autocomplete="new-password"
            required
          />

          <div v-if="passwordForm.password" class="mt-2">
            <div class="flex gap-1" aria-hidden="true">
              <span
                v-for="index in 4"
                :key="index"
                class="h-1.5 flex-1 rounded-full"
                :class="
                  index <= passwordStrength.score
                    ? passwordStrength.tone === 'success'
                      ? 'bg-success'
                      : passwordStrength.tone === 'warning'
                        ? 'bg-warning'
                        : 'bg-danger'
                    : 'bg-inset'
                "
              />
            </div>
            <p class="mt-1 text-caption text-muted">{{ passwordStrength.label }}</p>
          </div>
        </div>

        <BaseInput
          v-model="passwordForm.password_confirmation"
          type="password"
          :label="t('security.confirmPassword')"
          autocomplete="new-password"
          required
        />

        <p class="text-caption text-subtle">{{ t('security.passwordRulesHint') }}</p>

        <div class="flex justify-end">
          <BaseButton type="submit" :loading="savingPassword">
            {{ t('security.updatePassword') }}
          </BaseButton>
        </div>
      </form>
    </section>

    <!-- Two-factor -->
    <section class="surface p-5" :aria-label="t('security.twoFactor')">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex items-start gap-3">
          <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
            <ShieldCheck class="size-5" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <h2 class="text-h4 font-semibold text-ink">{{ t('security.twoFactor') }}</h2>
            <p class="mt-1 text-small text-muted">{{ t('security.twoFactorDesc') }}</p>
          </div>
        </div>

        <div v-if="!twoFactorLoading" class="flex flex-wrap items-center gap-2">
          <BaseBadge :tone="isEnabled ? 'success' : 'neutral'" dot>
            {{ isEnabled ? t('security.twoFactorOn') : t('security.twoFactorOff') }}
          </BaseBadge>

          <BaseButton
            v-if="!isEnabled"
            size="sm"
            :loading="twoFactorBusy"
            @click="beginSetup"
          >
            {{ canRestartSetup ? t('security.twoFactorRestart') : t('security.twoFactorEnable') }}
          </BaseButton>
        </div>
      </div>

      <div v-if="twoFactorLoading" class="grid place-items-center py-8">
        <BaseSpinner />
      </div>

      <BaseAlert v-else-if="twoFactorError" tone="danger" class="mt-4">
        {{ twoFactorError }}
      </BaseAlert>

      <div v-else-if="isEnabled" class="mt-4 space-y-3">
        <p class="text-small text-muted">
          {{ t('security.twoFactorActiveSince', { time: formatDate(twoFactor?.confirmed_at) }) }}
        </p>
        <p class="text-small text-muted">
          {{ t('security.recoveryCodesRemaining', { count: twoFactor?.recovery_codes_count ?? 0 }) }}
        </p>

        <div class="flex flex-wrap gap-2">
          <BaseButton variant="secondary" size="sm" :icon="RefreshCw" @click="openRegenerate">
            {{ t('security.regenerateRecoveryCodes') }}
          </BaseButton>
          <BaseButton variant="ghost" size="sm" @click="openDisable">
            {{ t('security.disableTwoFactor') }}
          </BaseButton>
        </div>
      </div>
    </section>

    <!-- Sessions -->
    <section class="surface p-5" :aria-label="t('security.sessions')">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex items-start gap-3">
          <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted">
            <Monitor class="size-5" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <h2 class="text-h4 font-semibold text-ink">{{ t('security.sessions') }}</h2>
            <p class="mt-1 text-small text-muted">{{ t('security.sessionsDesc') }}</p>
          </div>
        </div>

        <BaseButton
          v-if="otherSessions.length > 0"
          variant="secondary"
          :icon="LogOut"
          :disabled="sessionsLoading"
          @click="confirmingRevokeOthers = true"
        >
          {{ t('security.revokeOthers') }}
        </BaseButton>
      </div>

      <div v-if="sessionsLoading" class="grid place-items-center py-10">
        <BaseSpinner />
      </div>

      <BaseAlert v-else-if="sessionsError" tone="danger" class="mt-4">
        {{ sessionsError }}
      </BaseAlert>

      <ul v-else class="mt-4 divide-y divide-line">
        <li
          v-for="session in sessions"
          :key="session.id"
          class="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
        >
          <div class="flex min-w-0 items-start gap-3">
            <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted">
              <Monitor class="size-5" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <p class="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                <span class="truncate">{{ session.device || t('security.unknownDevice') }}</span>
                <span
                  v-if="session.is_current"
                  class="rounded-full bg-success-soft px-2 py-0.5 text-caption font-semibold text-success-ink"
                >
                  {{ t('security.currentSession') }}
                </span>
              </p>
              <p class="mt-0.5 text-small text-muted">{{ describeSession(session) }}</p>
              <p v-if="sessionMeta(session).length > 0" class="mt-0.5 flex flex-wrap items-center gap-x-2 text-caption text-subtle">
                <Globe class="size-3.5 shrink-0" aria-hidden="true" />
                {{ sessionMeta(session).join(' · ') }}
              </p>
              <p v-if="session.first_login_at" class="mt-0.5 text-caption text-subtle">
                {{ t('security.signedInOn', { time: formatDateTime(session.first_login_at) }) }}
              </p>
            </div>
          </div>

          <BaseButton
            v-if="!session.is_current"
            variant="ghost"
            size="sm"
            :loading="revokingId === session.id"
            @click="pendingRevoke = session"
          >
            {{ t('security.revoke') }}
          </BaseButton>
        </li>
      </ul>
    </section>

    <!-- Security activity -->
    <section class="surface p-5" :aria-label="t('security.activity')">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex items-start gap-3">
          <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted">
            <Activity class="size-5" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <h2 class="text-h4 font-semibold text-ink">{{ t('security.activity') }}</h2>
            <p class="mt-1 text-small text-muted">{{ t('security.activityDesc') }}</p>
          </div>
        </div>

        <BaseButton variant="ghost" size="sm" :icon="RefreshCw" :loading="activityLoading" @click="loadActivity(true)">
          {{ t('action.refresh') }}
        </BaseButton>
      </div>

      <div v-if="activityLoading && activity.length === 0" class="grid place-items-center py-10">
        <BaseSpinner />
      </div>

      <BaseAlert v-else-if="activityError" tone="danger" class="mt-4">
        {{ activityError }}
      </BaseAlert>

      <p v-else-if="activity.length === 0" class="mt-4 text-sm text-muted">
        {{ t('security.activityEmpty') }}
      </p>

      <ul v-else class="mt-4 divide-y divide-line">
        <li
          v-for="event in activity"
          :key="event.id"
          class="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
        >
          <div class="flex min-w-0 items-start gap-3">
            <span
              class="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full"
              :class="event.status === 'success' ? 'bg-success-soft text-success-ink' : 'bg-danger-soft text-danger-ink'"
              aria-hidden="true"
            >
              <CheckCircle2 v-if="event.status === 'success'" class="size-4" />
              <XCircle v-else class="size-4" />
            </span>

            <div class="min-w-0">
              <p class="text-sm font-medium text-ink">{{ eventLabel(event) }}</p>
              <p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-caption text-subtle">
                <span>{{ formatDateTime(event.created_at) }}</span>
                <span v-if="event.ip_address">· {{ event.ip_address }}</span>
                <span v-if="event.device">· {{ event.device }}</span>
                <span v-if="event.country_code">· {{ event.country_code }}</span>
              </p>
            </div>
          </div>

          <BaseBadge :tone="event.status === 'success' ? 'success' : 'danger'" size="sm">
            {{ event.status === 'success' ? t('security.status.success') : t('security.status.failure') }}
          </BaseBadge>
        </li>
      </ul>

      <div v-if="hasMoreActivity" class="mt-4 flex justify-center">
        <BaseButton variant="secondary" size="sm" :loading="activityLoading" @click="loadActivity(false)">
          {{ t('action.loadMore') }}
        </BaseButton>
      </div>
    </section>

    <!-- Two-factor setup -->
    <BaseModal
      :open="setupOpen"
      :title="t('security.twoFactorSetupTitle')"
      size="lg"
      @close="resetSetup"
    >
      <div v-if="setup" class="space-y-5">
        <p class="text-sm text-muted">{{ t('security.twoFactorSetupIntro') }}</p>

        <div class="flex flex-col items-center gap-3 rounded-lg border border-line bg-surface-2 p-4">
          <img
            :src="setup.qr_svg"
            :alt="t('security.twoFactorQrAlt')"
            class="size-48 rounded-md bg-white p-2"
          />
          <p class="text-caption text-muted">{{ t('security.twoFactorManualHint') }}</p>
          <div class="flex w-full items-center justify-center gap-2">
            <code class="select-all break-all rounded-md bg-surface px-3 py-1.5 font-mono text-sm tracking-wider text-ink">{{ setup.secret }}</code>
            <BaseButton variant="ghost" size="sm" :icon="Copy" :aria-label="t('action.copy')" @click="copySecret" />
          </div>
        </div>

        <BaseAlert v-if="setupError" tone="danger">{{ setupError }}</BaseAlert>

        <BaseInput
          v-model="setupCode"
          :label="t('security.twoFactorCodeLabel')"
          :placeholder="t('security.twoFactorCodePlaceholder')"
          autocomplete="one-time-code"
          required
        />

        <p class="text-caption text-subtle">{{ t('security.twoFactorSecretOnce') }}</p>
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="twoFactorBusy" @click="resetSetup">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton :loading="twoFactorBusy" @click="confirmSetup">
          {{ t('security.twoFactorConfirm') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Recovery codes (shown once) -->
    <BaseModal
      :open="recoveryCodesOpen"
      :title="t('security.recoveryCodesTitle')"
      size="md"
      @close="closeRecoveryCodes"
    >
      <BaseAlert tone="warning" class="mb-4">{{ t('security.recoveryCodesOnce') }}</BaseAlert>

      <ul class="grid grid-cols-2 gap-2">
        <li
          v-for="code in recoveryCodes"
          :key="code"
          class="select-all rounded-md border border-line bg-surface-2 px-3 py-2 text-center font-mono text-sm tracking-wide text-ink"
        >
          {{ code }}
        </li>
      </ul>

      <div class="mt-4 flex flex-wrap gap-2">
        <BaseButton variant="secondary" size="sm" :icon="Copy" @click="copyCodes">
          {{ codesCopied ? t('action.copied') : t('action.copy') }}
        </BaseButton>
        <BaseButton variant="ghost" size="sm" :icon="Download" @click="downloadCodes">
          {{ t('security.downloadCodes') }}
        </BaseButton>
      </div>

      <template #footer>
        <BaseButton @click="closeRecoveryCodes">{{ t('security.savedCodes') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Regenerate recovery codes -->
    <BaseModal
      :open="regenerateOpen"
      :title="t('security.regenerateRecoveryCodes')"
      size="sm"
      @close="regenerateOpen = false"
    >
      <p class="text-sm text-muted">{{ t('security.regenerateIntro') }}</p>

      <BaseAlert v-if="regenerateError" tone="danger" class="mt-4">{{ regenerateError }}</BaseAlert>

      <div class="mt-4">
        <BaseInput
          v-model="regenerateCode"
          :label="t('security.twoFactorCodeLabel')"
          autocomplete="one-time-code"
          required
        />
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="twoFactorBusy" @click="regenerateOpen = false">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton :loading="twoFactorBusy" @click="submitRegenerate">
          {{ t('security.regenerateRecoveryCodes') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Disable two-factor -->
    <BaseModal
      :open="disableOpen"
      :title="t('security.disableTwoFactor')"
      size="md"
      @close="disableOpen = false"
    >
      <BaseAlert tone="warning" class="mb-4">{{ t('security.disableWarning') }}</BaseAlert>

      <BaseAlert v-if="disableError" tone="danger" class="mb-4">{{ disableError }}</BaseAlert>

      <div class="space-y-4">
        <BaseInput
          v-model="disablePassword"
          type="password"
          :label="t('security.currentPassword')"
          autocomplete="current-password"
          required
        />

        <BaseInput
          v-if="!disableUseRecovery"
          v-model="disableCode"
          :label="t('security.twoFactorCodeLabel')"
          autocomplete="one-time-code"
          required
        />
        <BaseInput
          v-else
          v-model="disableRecovery"
          :label="t('security.recoveryCode')"
          autocomplete="one-time-code"
          required
        />

        <button
          type="button"
          class="text-sm font-medium text-brand-ink underline-offset-4 hover:underline"
          @click="disableUseRecovery = !disableUseRecovery"
        >
          {{ disableUseRecovery ? t('security.useAuthenticatorCode') : t('security.useRecoveryCode') }}
        </button>
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="twoFactorBusy" @click="disableOpen = false">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="twoFactorBusy" @click="submitDisable">
          {{ t('security.disableTwoFactor') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Revoke one session -->
    <BaseModal
      :open="pendingRevoke !== null"
      :title="t('security.revokeSessionTitle')"
      size="sm"
      @close="pendingRevoke = null"
    >
      <p class="text-sm text-muted">
        {{ t('security.revokeSessionBody', { name: pendingRevoke?.device || t('security.unknownDevice') }) }}
      </p>

      <template #footer>
        <BaseButton variant="secondary" :disabled="revokingId !== null" @click="pendingRevoke = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="revokingId !== null" @click="confirmRevoke">
          {{ t('security.revoke') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Revoke others -->
    <BaseModal
      :open="confirmingRevokeOthers"
      :title="t('security.revokeOthersTitle')"
      size="sm"
      @close="confirmingRevokeOthers = false"
    >
      <p class="text-sm text-muted">{{ t('security.revokeOthersBody') }}</p>

      <template #footer>
        <BaseButton variant="secondary" :disabled="revokingOthers" @click="confirmingRevokeOthers = false">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="revokingOthers" @click="confirmRevokeOthers">
          {{ t('security.revokeOthers') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
