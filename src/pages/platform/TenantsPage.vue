<script setup lang="ts">
import { computed, onMounted, reactive, ref, toRef, watch } from 'vue'
import {
  Check,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
} from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useDebounce } from '@/composables/useDebounce'
import { useTenantSlug } from '@/composables/useTenantSlug'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import CurrencySelect from '@/components/ui/CurrencySelect.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import TimezoneSelect from '@/components/ui/TimezoneSelect.vue'
import { fetchAuditLogs } from '@/services/auditService'
import { fetchPublicPricing } from '@/services/marketingService'
import { fetchTimezones } from '@/services/profileService'
import {
  activateTenant,
  approveTenant,
  checkTenantSlug,
  createTenant,
  fetchTenant,
  fetchTenantInvitations,
  fetchTenantMembers,
  fetchTenants,
  rejectTenant,
  resendTenantInvitation,
  revokeTenantInvitation,
  suspendTenant,
  updateTenant,
  type PlatformInvitation,
  type PlatformTenant,
  type PlatformTenantMember,
  type PlatformTenantPayload,
} from '@/services/platformService'
import type { Paginated } from '@/types/api'
import type { AuditLog } from '@/types/admin'
import type { PricingPlan } from '@/types/marketing'
import type { TenantStatus } from '@/types/enums'
import type { TimezoneOption } from '@/types/profile'
import { DEFAULT_CURRENCY, isSupportedCurrency } from '@/utils/currency'
import { normaliseTenantSlug, tenantSlugIssue } from '@/utils/tenantSlug'
import { statusTone } from '@/utils/status'
import { formatCurrency, formatDateTime } from '@/utils/format'

/**
 * Platform tenant administration.
 *
 * Two jobs share one screen because they are two views of the same record:
 * deciding whether a self-service workspace may open, and provisioning or
 * maintaining a workspace the platform creates itself.
 *
 * The owner is always invited, never given an administrator-chosen password.
 * Every mutation is confirmed and every list reflects the server's state after
 * the call — no optimistic status is invented here.
 */

const PER_PAGE = 15
// Server-owned defaults: UTC is TimezoneCatalog::FALLBACK, en is
// dukavo.locales.default, and USD is dukavo.currencies.default.
const DEFAULT_TIMEZONE = 'UTC'
const DEFAULT_LOCALE = 'en'

const STATUS_VALUES: TenantStatus[] = [
  'pending_email_verification',
  'pending_payment',
  'pending_admin_approval',
  'active',
  'rejected',
  'suspended',
]

const STATUS_KEYS: Record<TenantStatus, MessageKey> = {
  pending_email_verification: 'status.tenant.pending_email_verification',
  pending_payment: 'status.tenant.pending_payment',
  pending_admin_approval: 'status.tenant.pending_admin_approval',
  active: 'status.tenant.active',
  rejected: 'status.tenant.rejected',
  suspended: 'status.tenant.suspended',
}

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const rows = ref<PlatformTenant[]>([])
const meta = ref<Paginated<PlatformTenant>['meta'] | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const page = ref(1)

const query = ref('')
const debouncedQuery = useDebounce(query, 300)
const statusFilter = ref<TenantStatus | ''>('')

const plans = ref<PricingPlan[]>([])
const timezones = ref<TimezoneOption[]>([])
const timezoneOptions = computed<TimezoneOption[]>(() =>
  timezones.value.length > 0
    ? timezones.value
    : [{ value: DEFAULT_TIMEZONE, label: DEFAULT_TIMEZONE, region: 'UTC', offset: 'UTC+00:00' }],
)

/* ------------------------------------------------------------------ details */

const details = ref<PlatformTenant | null>(null)
const detailsLoading = ref(false)
const detailsError = ref<string | null>(null)
const invitations = ref<PlatformInvitation[]>([])
const invitationsLoading = ref(false)
const invitationsError = ref<string | null>(null)
const members = ref<PlatformTenantMember[]>([])
const membersLoading = ref(false)
const activity = ref<AuditLog[]>([])
const activityLoading = ref(false)

/* ---------------------------------------------------------------- mutations */

type ConfirmKind = 'approve' | 'reject' | 'suspend' | 'reactivate'

const pendingAction = ref<{ kind: ConfirmKind; tenant: PlatformTenant } | null>(null)
const actionLoading = ref(false)
const rejectReason = ref('')
const rejectReasonError = ref<string | null>(null)

const pendingInvitation = ref<{
  tenantId: number
  invitation: PlatformInvitation
  action: 'resend' | 'revoke'
} | null>(null)
const invitationLoading = ref(false)

/* --------------------------------------------------------------------- form */

const formOpen = ref(false)
const editingId = ref<number | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const idempotencyKey = ref('')

const form = reactive({
  name: '',
  slug: '',
  contactEmail: '',
  phone: '',
  currency: '',
  timezone: '',
  locale: '',
  storeName: '',
  planSlug: '',
  trialDays: '0',
  sendInvitation: true,
  ownerName: '',
  ownerEmail: '',
  ownerPhone: '',
  ownerLocale: '',
})

const fieldErrors = reactive<Record<string, string | null>>({
  name: null,
  slug: null,
  currency: null,
  timezone: null,
  locale: null,
  contact_email: null,
  phone: null,
  store_name: null,
  plan_slug: null,
  trial_days: null,
  'owner.name': null,
  'owner.email': null,
  'owner.phone': null,
})

const slugController = useTenantSlug({
  name: toRef(form, 'name'),
  slug: toRef(form, 'slug'),
  ignore: editingId,
  check: checkTenantSlug,
})

const slugHint = computed(() => {
  switch (slugController.state.value) {
    case 'checking':
      return t('slug.checking')
    case 'available':
      return t('slug.available')
    case 'taken':
      return t('slug.taken')
    case 'invalid':
      return t('slug.invalid')
    case 'error':
      return t('slug.unavailable')
    default:
      return t('slug.autoHint')
  }
})

const canManage = computed(() => auth.isPlatformUser)
const hasSearch = computed(() => query.value.trim() !== '')
const inApprovalQueue = computed(() => statusFilter.value === 'pending_admin_approval')

const statusOptions = computed(() => [
  { value: '', label: t('platform.allStatuses') },
  ...STATUS_VALUES.map((value) => ({ value, label: t(STATUS_KEYS[value]) })),
])

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('common.name') },
  { key: 'status', label: t('common.status'), width: '12rem' },
  { key: 'plan', label: t('platform.plan') },
  { key: 'created', label: t('common.createdAt') },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '12rem' },
])

const planOptions = computed(() => [
  { value: '', label: t('platform.subscriptionNone') },
  ...plans.value.map((plan) => ({
    value: plan.slug,
    label: `${plan.name} · ${plan.billing_interval_label || plan.billing_interval}`,
  })),
])

const selectedPlan = computed(() => plans.value.find((plan) => plan.slug === form.planSlug) ?? null)
const selectedPlanIsFree = computed(
  () => selectedPlan.value !== null && selectedPlan.value.price !== null && selectedPlan.value.price <= 0,
)

const localeOptions = computed(() => [
  { value: '', label: t('common.none') },
  { value: 'en', label: t('language.en') },
  { value: 'ar', label: t('language.ar') },
])

const intervalLabel = computed(() => {
  const interval = selectedPlan.value?.billing_interval
  if (interval === 'yearly') return t('billing.perYear')
  if (interval === 'one_time') return t('billing.once')
  return t('billing.perMonth')
})

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function statusLabel(tenant: PlatformTenant): string {
  return tenant.status_label ?? t(STATUS_KEYS[tenant.status])
}

function planLabel(tenant: PlatformTenant): string {
  return tenant.subscription?.plan ?? t('platform.subscriptionNone')
}

function onboardingPercent(tenant: PlatformTenant): number {
  const onboarding = tenant.onboarding
  if (!onboarding) return 0

  const done = new Set([...onboarding.completed_steps, ...onboarding.skipped_steps])
  return Math.round((done.size / 13) * 100)
}

/* --------------------------------------------------------------------- load */

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const result = await fetchTenants({
      page: page.value,
      per_page: PER_PAGE,
      search: debouncedQuery.value || undefined,
      status: statusFilter.value || undefined,
    })
    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    error.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function loadPlans(): Promise<void> {
  try {
    plans.value = (await fetchPublicPricing()).filter((plan) => plan.active)
  } catch {
    // Plan selection is optional at creation: a workspace can be provisioned
    // first and subscribed later. An unavailable catalogue degrades to "none".
    plans.value = []
  }
}

async function loadTimezones(): Promise<void> {
  try {
    timezones.value = (await fetchTimezones()).timezones
  } catch {
    // UTC remains selectable, and the backend still validates any stored zone.
    timezones.value = []
  }
}

watch(debouncedQuery, () => {
  page.value = 1
  void load()
})

watch(statusFilter, () => {
  page.value = 1
  void load()
})

watch(page, () => void load())

function clearSearch(): void {
  query.value = ''
}

function setStatus(next: TenantStatus | ''): void {
  statusFilter.value = next
}

/* ------------------------------------------------------------------ details */

async function openDetails(tenant: PlatformTenant): Promise<void> {
  details.value = tenant
  detailsError.value = null
  invitations.value = []
  members.value = []
  activity.value = []
  detailsLoading.value = true
  invitationsLoading.value = true
  membersLoading.value = true
  activityLoading.value = true

  try {
    details.value = await fetchTenant(tenant.id)
  } catch (caught) {
    detailsError.value = errorMessage(caught)
  } finally {
    detailsLoading.value = false
  }

  void loadInvitations(tenant.id)
  void loadMembers(tenant.id)
  void loadActivity(tenant.id)
}

async function loadInvitations(tenantId: number): Promise<void> {
  invitationsLoading.value = true
  invitationsError.value = null
  try {
    invitations.value = await fetchTenantInvitations(tenantId)
  } catch (caught) {
    invitationsError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : t('platform.loadInvitationsFailed')
  } finally {
    invitationsLoading.value = false
  }
}

async function loadMembers(tenantId: number): Promise<void> {
  membersLoading.value = true
  try {
    members.value = await fetchTenantMembers(tenantId)
  } catch {
    members.value = []
  } finally {
    membersLoading.value = false
  }
}

async function loadActivity(tenantId: number): Promise<void> {
  activityLoading.value = true
  try {
    const result = await fetchAuditLogs(
      {
        auditable_type: 'App\\Models\\Tenant',
        auditable_id: tenantId,
        per_page: 10,
      },
      'platform',
    )
    activity.value = result.data
  } catch {
    activity.value = []
  } finally {
    activityLoading.value = false
  }
}

async function refreshDetails(): Promise<void> {
  const tenant = details.value
  if (!tenant) return
  await openDetails(tenant)
}

/* ------------------------------------------------------------------ actions */

function requestAction(kind: ConfirmKind, tenant: PlatformTenant): void {
  rejectReason.value = ''
  rejectReasonError.value = null
  pendingAction.value = { kind, tenant }
}

async function runAction(): Promise<void> {
  const pending = pendingAction.value
  if (!pending) return

  if (pending.kind === 'reject' && rejectReason.value.trim() === '') {
    rejectReasonError.value = t('platform.rejectReasonRequired')
    return
  }

  actionLoading.value = true
  try {
    if (pending.kind === 'approve') {
      await approveTenant(pending.tenant.id)
      toast.success(t('platform.approved'))
    } else if (pending.kind === 'reject') {
      await rejectTenant(pending.tenant.id, rejectReason.value.trim())
      toast.success(t('platform.rejected'))
    } else if (pending.kind === 'suspend') {
      await suspendTenant(pending.tenant.id)
      toast.success(t('platform.suspended'))
    } else {
      await activateTenant(pending.tenant.id)
      toast.success(t('platform.activated'))
    }

    pendingAction.value = null
    await load()
    if (details.value?.id === pending.tenant.id) {
      await refreshDetails()
    }
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    actionLoading.value = false
  }
}

function requestInvitation(
  tenantId: number,
  invitation: PlatformInvitation,
  action: 'resend' | 'revoke',
): void {
  pendingInvitation.value = { tenantId, invitation, action }
}

async function runInvitationAction(): Promise<void> {
  const pending = pendingInvitation.value
  if (!pending) return

  invitationLoading.value = true
  try {
    if (pending.action === 'resend') {
      await resendTenantInvitation(pending.tenantId, pending.invitation.id)
      toast.success(t('platform.invitationResent'))
    } else {
      await revokeTenantInvitation(pending.tenantId, pending.invitation.id)
      toast.success(t('platform.invitationRevoked'))
    }

    pendingInvitation.value = null
    await loadInvitations(pending.tenantId)
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    invitationLoading.value = false
  }
}

/* --------------------------------------------------------------------- form */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function clearFieldErrors(): void {
  for (const key of Object.keys(fieldErrors)) fieldErrors[key] = null
  formError.value = null
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function resetForm(): void {
  form.name = ''
  form.slug = ''
  form.contactEmail = ''
  form.phone = ''
  form.currency = DEFAULT_CURRENCY
  form.timezone = DEFAULT_TIMEZONE
  form.locale = DEFAULT_LOCALE
  form.storeName = ''
  form.planSlug = plans.value[0]?.slug ?? ''
  form.trialDays = '0'
  form.sendInvitation = true
  form.ownerName = ''
  form.ownerEmail = ''
  form.ownerPhone = ''
  form.ownerLocale = ''
  slugController.reset()
  idempotencyKey.value = newIdempotencyKey()
  clearFieldErrors()
}

function openCreate(): void {
  editingId.value = null
  resetForm()
  formOpen.value = true
}

function openEdit(tenant: PlatformTenant): void {
  editingId.value = tenant.id
  resetForm()
  form.name = tenant.name
  form.slug = tenant.slug
  form.contactEmail = tenant.contact_email ?? ''
  form.phone = tenant.phone ?? ''
  form.currency = isSupportedCurrency(tenant.currency) ? tenant.currency.toUpperCase() : DEFAULT_CURRENCY
  form.timezone = tenant.timezone || DEFAULT_TIMEZONE
  form.locale = tenant.locale || DEFAULT_LOCALE
  // An existing slug is deliberately manual: renaming the tenant must not
  // silently change the stable public identifier.
  slugController.markManual()
  slugController.checkCurrent()
  formOpen.value = true
}

function closeForm(): void {
  formOpen.value = false
}

function setSlugValue(value: string): void {
  form.slug = value
  slugController.markManual()
}

function validateForm(): boolean {
  clearFieldErrors()

  if (!form.name.trim()) {
    fieldErrors.name = t('validation.required')
  }

  const slugValue = form.slug.trim()
  const slugIssue = tenantSlugIssue(slugValue)
  if (slugIssue === 'invalid' || slugIssue === 'too_long') {
    fieldErrors.slug = t('slug.invalid')
  } else if (slugIssue === null && slugController.state.value === 'taken') {
    fieldErrors.slug = t('slug.taken')
  }

  if (!isSupportedCurrency(form.currency)) {
    fieldErrors.currency = t('validation.invalid')
  }

  const timezone = form.timezone.trim()
  if (timezone === '') {
    fieldErrors.timezone = t('validation.required')
  } else if (timezones.value.length > 0 && !timezones.value.some((zone) => zone.value === timezone)) {
    fieldErrors.timezone = t('validation.invalid')
  }

  const contactEmail = form.contactEmail.trim()
  if (contactEmail && !EMAIL_PATTERN.test(contactEmail)) {
    fieldErrors.contact_email = t('validation.email')
  }

  const trialDays = Number(form.trialDays)
  if (!Number.isInteger(trialDays) || trialDays < 0 || trialDays > 90) {
    fieldErrors.trial_days = t('validation.invalid')
  }

  // The owner block is all-or-nothing. Half an owner cannot be invited.
  const ownerName = form.ownerName.trim()
  const ownerEmail = form.ownerEmail.trim()
  if (ownerName || ownerEmail) {
    if (!ownerName) fieldErrors['owner.name'] = t('validation.required')
    if (!ownerEmail) {
      fieldErrors['owner.email'] = t('validation.required')
    } else if (!EMAIL_PATTERN.test(ownerEmail)) {
      fieldErrors['owner.email'] = t('validation.email')
    }
  }

  return Object.values(fieldErrors).every((value) => value === null)
}

function buildPayload(mode: 'create' | 'edit'): PlatformTenantPayload {
  const payload: PlatformTenantPayload = {
    name: form.name.trim(),
    slug: normaliseTenantSlug(form.slug) || undefined,
    contact_email: form.contactEmail.trim() || null,
    phone: form.phone.trim() || null,
    currency: form.currency.trim().toUpperCase(),
    timezone: form.timezone.trim(),
    locale: form.locale || DEFAULT_LOCALE,
  }

  if (mode === 'create') {
    payload.store_name = form.storeName.trim() || null
    payload.plan_slug = form.planSlug || null
    payload.billing_interval = selectedPlan.value?.billing_interval ?? null
    payload.trial_days = Math.max(0, Math.min(90, Number(form.trialDays) || 0))
    payload.send_invitation = form.sendInvitation

    const ownerName = form.ownerName.trim()
    const ownerEmail = form.ownerEmail.trim()
    if (ownerName && ownerEmail) {
      payload.owner = {
        name: ownerName,
        email: ownerEmail,
        phone: form.ownerPhone.trim() || null,
        locale: form.ownerLocale || null,
      }
    }
  }

  return payload
}

function showFormError(caught: unknown): void {
  if (caught instanceof ApiError && caught.fields) {
    let mapped = false
    for (const [field, messages] of Object.entries(caught.fields)) {
      if (messages[0] && field in fieldErrors) {
        fieldErrors[field] = messages[0]
        mapped = true

        if (field === 'slug') {
          slugController.markManual()
          slugController.state.value = 'taken'
        }
      }
    }
    if (!mapped) formError.value = caught.message || t('error.title')
    return
  }

  formError.value = errorMessage(caught)
}

async function submitForm(): Promise<void> {
  // A second click while the first request is in flight would provision two
  // workspaces; the idempotency key is the server-side backstop.
  if (saving.value || !validateForm()) return

  saving.value = true
  try {
    if (editingId.value !== null) {
      await updateTenant(editingId.value, buildPayload('edit'))
      toast.success(t('platform.updated'))
    } else {
      await createTenant(buildPayload('create'), idempotencyKey.value)
      toast.success(t('platform.created'))
    }
    closeForm()
    await load()
  } catch (caught) {
    showFormError(caught)
  } finally {
    saving.value = false
    // A failed attempt may be retried with the same key (the server returns the
    // first tenant); a successful close starts a fresh attempt next time.
    if (!formOpen.value) {
      idempotencyKey.value = newIdempotencyKey()
    }
  }
}

onMounted(() => {
  void load()
  void loadPlans()
  void loadTimezones()
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('platform.title')" :description="t('platform.subtitle')">
      <template #actions>
        <BaseButton v-if="canManage" :icon="Plus" @click="openCreate">
          {{ t('platform.create') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <!-- Filters and views -->
    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseInput
        v-model="query"
        class="min-w-56 flex-1"
        type="search"
        :label="t('filter.search')"
        :placeholder="t('filter.searchPlaceholder')"
      />

      <div class="w-56">
        <BaseSelect
          v-model="statusFilter"
          :label="t('platform.filters.status')"
          :options="statusOptions"
        />
      </div>

      <BaseButton v-if="hasSearch" variant="ghost" @click="clearSearch">
        {{ t('action.clearAll') }}
      </BaseButton>

      <div class="ms-auto flex flex-wrap items-center gap-2">
        <BaseButton
          size="sm"
          :variant="statusFilter === '' ? 'primary' : 'secondary'"
          @click="setStatus('')"
        >
          {{ t('platform.allTenants') }}
        </BaseButton>
        <BaseButton
          size="sm"
          :variant="inApprovalQueue ? 'primary' : 'secondary'"
          :icon="ShieldCheck"
          @click="setStatus('pending_admin_approval')"
        >
          {{ t('platform.approvalQueue') }}
        </BaseButton>
      </div>
    </div>

    <p v-if="inApprovalQueue" class="text-small text-muted">{{ t('platform.approvalQueueHint') }}</p>

    <!-- Table -->
    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="tenant in rows" :key="tenant.id">
          <td class="px-4 py-3">
            <button type="button" class="text-start" @click="openDetails(tenant)">
              <span class="block font-medium text-ink hover:underline">{{ tenant.name }}</span>
              <span class="mt-0.5 block font-mono text-caption text-subtle">
                {{ tenant.slug }}
              </span>
            </button>
          </td>

          <td class="px-4 py-3">
            <BaseBadge :tone="statusTone(tenant.status)" dot>
              {{ statusLabel(tenant) }}
            </BaseBadge>
          </td>

          <td class="px-4 py-3">
            <span class="block text-sm text-ink">{{ planLabel(tenant) }}</span>
            <span v-if="tenant.subscription" class="text-caption text-muted">
              {{ tenant.subscription.status_label }}
            </span>
          </td>

          <td class="px-4 py-3 text-muted tabular-nums">
            {{ formatDateTime(tenant.created_at) }}
          </td>

          <td class="px-4 py-3">
            <div class="flex items-center justify-end gap-1">
              <BaseButton size="sm" variant="secondary" @click="openDetails(tenant)">
                {{ tenant.status === 'pending_admin_approval' ? t('platform.review') : t('platform.details') }}
              </BaseButton>

              <BaseDropdown v-if="canManage" align="end">
                <template #trigger>
                  <span
                    class="btn-icon"
                    role="button"
                    :aria-label="t('action.moreActions')"
                    :title="t('action.moreActions')"
                  >
                    <MoreHorizontal class="size-5" />
                  </span>
                </template>

                <template #default="{ close }">
                  <button
                    v-if="tenant.status === 'pending_admin_approval'"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); requestAction('approve', tenant)"
                  >
                    <Check class="size-4 text-muted" />
                    {{ t('platform.approve') }}
                  </button>

                  <button
                    v-if="tenant.status.startsWith('pending') || tenant.status === 'rejected'"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-danger-ink transition hover:bg-danger-soft"
                    @click="close(); requestAction('reject', tenant)"
                  >
                    <ShieldCheck class="size-4" />
                    {{ t('platform.reject') }}
                  </button>

                  <button
                    v-if="tenant.status === 'active'"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); requestAction('suspend', tenant)"
                  >
                    <Lock class="size-4 text-muted" />
                    {{ t('platform.suspend') }}
                  </button>

                  <button
                    v-if="tenant.status === 'rejected' || tenant.status === 'suspended'"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); requestAction('reactivate', tenant)"
                  >
                    <Check class="size-4 text-muted" />
                    {{ t('platform.activate') }}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openEdit(tenant)"
                  >
                    <Pencil class="size-4 text-muted" />
                    {{ t('action.edit') }}
                  </button>
                </template>
              </BaseDropdown>
            </div>
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState
            v-if="error && !loading"
            :title="t('state.loadFailed')"
            :description="t('state.loadFailedBody')"
          >
            <template #action>
              <BaseButton variant="secondary" :icon="RefreshCw" @click="load">
                {{ t('action.retry') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState v-else-if="rows.length === 0 && hasSearch" :title="t('common.noResults')">
            <template #action>
              <BaseButton variant="secondary" @click="clearSearch">
                {{ t('action.clearAll') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState
            v-else-if="rows.length === 0 && inApprovalQueue"
            :title="t('platform.approvalQueue')"
            :description="t('platform.approvalQueueHint')"
          />

          <BaseEmptyState
            v-else-if="rows.length === 0"
            :title="t('platform.emptyTitle')"
            :description="t('platform.emptyBody')"
          >
            <template v-if="canManage" #action>
              <BaseButton :icon="Plus" @click="openCreate">
                {{ t('platform.create') }}
              </BaseButton>
            </template>
          </BaseEmptyState>
        </template>

        <template #footer>
          <BasePagination
            v-if="meta"
            :meta="meta"
            :disabled="loading"
            @change="page = $event"
          />
        </template>
      </BaseTable>
    </div>

    <!-- Details -->
    <BaseModal
      :open="details !== null"
      :title="details?.name ?? t('platform.details')"
      :description="details?.slug"
      size="xl"
      @close="details = null"
    >
      <div v-if="detailsLoading" class="space-y-3">
        <BaseSkeleton :rows="6" height="h-5" />
      </div>

      <BaseAlert v-else-if="detailsError" tone="danger" :title="t('error.title')">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <span>{{ detailsError }}</span>
          <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="refreshDetails">
            {{ t('action.retry') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <div v-else-if="details" class="space-y-6">
        <!-- Lifecycle -->
        <section class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <BaseBadge :tone="statusTone(details.status)" dot>
              {{ statusLabel(details) }}
            </BaseBadge>
            <BaseBadge v-if="details.requires_email_verification" tone="warning" size="sm">
              {{ t('platform.requiresEmail') }}
            </BaseBadge>
            <BaseBadge v-if="details.requires_payment" tone="warning" size="sm">
              {{ t('platform.requiresPayment') }}
            </BaseBadge>
            <BaseBadge v-if="details.requires_admin_approval" tone="warning" size="sm">
              {{ t('platform.requiresApproval') }}
            </BaseBadge>
          </div>

          <p v-if="details.rejection_reason" class="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger-ink">
            <span class="font-medium">{{ t('platform.rejectionReasonLabel') }}:</span>
            {{ details.rejection_reason }}
          </p>

          <dl class="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt class="text-caption text-subtle">{{ t('common.email') }}</dt>
              <dd class="break-words text-ink">{{ details.contact_email ?? t('common.none') }}</dd>
            </div>
            <div>
              <dt class="text-caption text-subtle">{{ t('common.phone') }}</dt>
              <dd class="text-ink">{{ details.phone ?? t('common.none') }}</dd>
            </div>
            <div>
              <dt class="text-caption text-subtle">{{ t('common.currency') }}</dt>
              <dd class="text-ink">{{ details.currency }}</dd>
            </div>
            <div>
              <dt class="text-caption text-subtle">{{ t('common.timezone') }}</dt>
              <dd class="text-ink">{{ details.timezone }}</dd>
            </div>
            <div>
              <dt class="text-caption text-subtle">{{ t('platform.stores') }}</dt>
              <dd class="text-ink">{{ details.stores_count ?? 0 }}</dd>
            </div>
            <div>
              <dt class="text-caption text-subtle">{{ t('platform.membersCount') }}</dt>
              <dd class="text-ink">{{ details.users_count ?? 0 }}</dd>
            </div>
          </dl>
        </section>

        <!-- Subscription and setup -->
        <section class="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
          <div>
            <h3 class="text-sm font-semibold text-ink">{{ t('platform.subscription') }}</h3>
            <div v-if="details.subscription" class="mt-2 space-y-1 text-sm">
              <p class="text-ink">{{ details.subscription.plan ?? t('platform.subscriptionNone') }}</p>
              <p class="text-muted">
                {{ details.subscription.status_label }} ·
                {{ formatCurrency(details.subscription.price, details.subscription.currency) }}
              </p>
              <p v-if="details.subscription.trial_ends_at" class="text-caption text-muted">
                {{ t('platform.trialDays') }}: {{ formatDateTime(details.subscription.trial_ends_at) }}
              </p>
            </div>
            <p v-else class="mt-2 text-sm text-muted">{{ t('platform.subscriptionNone') }}</p>
          </div>

          <div>
            <h3 class="text-sm font-semibold text-ink">{{ t('platform.onboardingProgress') }}</h3>
            <p v-if="!details.onboarding" class="mt-2 text-sm text-muted">
              {{ t('platform.onboardingEmpty') }}
            </p>
            <template v-else>
              <p class="mt-2 text-sm text-ink">
                {{ details.onboarding.completed_at
                  ? t('platform.onboardingCompleted')
                  : t('platform.onboardingPercent', { percent: onboardingPercent(details) }) }}
              </p>
              <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                <div
                  class="h-full rounded-full bg-brand-600"
                  :style="{ width: `${details.onboarding.completed_at ? 100 : onboardingPercent(details)}%` }"
                />
              </div>
            </template>
          </div>
        </section>

        <!-- Invitations -->
        <section class="border-t border-line pt-4">
          <h3 class="text-sm font-semibold text-ink">{{ t('platform.invitations') }}</h3>

          <div v-if="invitationsLoading" class="mt-3 space-y-2">
            <BaseSkeleton :rows="2" height="h-4" />
          </div>

          <BaseAlert v-else-if="invitationsError" tone="danger" class="mt-3">
            {{ invitationsError }}
          </BaseAlert>

          <BaseEmptyState
            v-else-if="invitations.length === 0"
            compact
            class="mt-3"
            :title="t('platform.invitationsEmpty')"
          />

          <ul v-else class="mt-3 divide-y divide-line">
            <li
              v-for="invitation in invitations"
              :key="invitation.id"
              class="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div class="min-w-0">
                <p class="break-words text-sm font-medium text-ink">{{ invitation.email }}</p>
                <p class="text-caption text-muted">
                  {{ invitation.role ?? t('common.none') }}
                  <span v-if="invitation.is_owner"> · {{ t('common.owner') }}</span>
                  <span v-if="invitation.expires_at">
                    · {{ t('platform.invitationExpires') }} {{ formatDateTime(invitation.expires_at) }}
                  </span>
                </p>
              </div>

              <div class="flex items-center gap-2">
                <BaseBadge :tone="statusTone(invitation.status)" size="sm">
                  {{ invitation.status_label ?? invitation.status }}
                </BaseBadge>

                <template v-if="canManage && invitation.status === 'pending'">
                  <BaseButton
                    size="sm"
                    variant="ghost"
                    :disabled="invitationLoading"
                    @click="requestInvitation(details.id, invitation, 'resend')"
                  >
                    {{ t('platform.resendInvitation') }}
                  </BaseButton>
                  <BaseButton
                    size="sm"
                    variant="ghost"
                    :disabled="invitationLoading"
                    @click="requestInvitation(details.id, invitation, 'revoke')"
                  >
                    {{ t('platform.revokeInvitation') }}
                  </BaseButton>
                </template>
              </div>
            </li>
          </ul>
        </section>

        <!-- Members -->
        <section class="border-t border-line pt-4">
          <h3 class="text-sm font-semibold text-ink">{{ t('platform.members') }}</h3>

          <div v-if="membersLoading" class="mt-3 space-y-2">
            <BaseSkeleton :rows="2" height="h-4" />
          </div>

          <BaseEmptyState
            v-else-if="members.length === 0"
            compact
            class="mt-3"
            :title="t('platform.noMembers')"
            :description="t('platform.noMembersBody')"
          />

          <ul v-else class="mt-3 divide-y divide-line">
            <li
              v-for="member in members"
              :key="member.id"
              class="flex flex-wrap items-center justify-between gap-2 py-2.5"
            >
              <div class="min-w-0">
                <p class="break-words text-sm text-ink">{{ member.name }}</p>
                <p class="break-words text-caption text-muted">{{ member.email }}</p>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <BaseBadge v-for="role in member.roles" :key="role" size="sm" tone="brand">
                  {{ role }}
                </BaseBadge>
              </div>
            </li>
          </ul>
        </section>

        <!-- Audit -->
        <section class="border-t border-line pt-4">
          <h3 class="text-sm font-semibold text-ink">{{ t('audit.title') }}</h3>

          <div v-if="activityLoading" class="mt-3 space-y-2">
            <BaseSkeleton :rows="2" height="h-4" />
          </div>

          <BaseEmptyState
            v-else-if="activity.length === 0"
            compact
            class="mt-3"
            :title="t('audit.emptyTitle')"
          />

          <ul v-else class="mt-3 divide-y divide-line">
            <li v-for="entry in activity" :key="entry.id" class="py-2.5">
              <p class="text-sm text-ink">{{ entry.action_label }}</p>
              <p class="text-caption text-muted">
                {{ entry.user?.name ?? t('common.none') }}
                <span v-if="entry.created_at"> · {{ formatDateTime(entry.created_at) }}</span>
              </p>
            </li>
          </ul>
        </section>
      </div>

      <template #footer>
        <div class="flex w-full flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-2">
            <BaseButton
              v-if="canManage && details?.status === 'pending_admin_approval'"
              :icon="Check"
              variant="primary"
              @click="details && requestAction('approve', details)"
            >
              {{ t('platform.approve') }}
            </BaseButton>
            <BaseButton
              v-if="canManage && details && (details.status.startsWith('pending') || details.status === 'rejected')"
              variant="danger"
              @click="requestAction('reject', details)"
            >
              {{ t('platform.reject') }}
            </BaseButton>
          </div>

          <BaseButton variant="secondary" @click="details = null">
            {{ t('action.close') }}
          </BaseButton>
        </div>
      </template>
    </BaseModal>

    <!-- Create / edit -->
    <BaseModal
      :open="formOpen"
      :title="editingId === null ? t('platform.create') : t('platform.edit')"
      size="lg"
      @close="closeForm"
    >
      <div class="space-y-4">
        <BaseAlert v-if="formError" tone="danger" dismissible @dismiss="formError = null">
          {{ formError }}
        </BaseAlert>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="form.name" :label="t('common.name')" :error="fieldErrors.name" required />
          <div class="space-y-1.5">
            <BaseInput
              :model-value="form.slug"
              :label="t('common.slug')"
              :hint="slugHint"
              :error="fieldErrors.slug"
              :success="slugController.state.value === 'available'"
              field-dir="ltr"
              @update:model-value="setSlugValue"
              @blur="slugController.checkCurrent()"
            />
            <BaseButton
              variant="link"
              size="sm"
              :icon="RefreshCw"
              @click="slugController.regenerate()"
            >
              {{ t('platform.regenerateSlug') }}
            </BaseButton>
          </div>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="form.contactEmail"
            type="email"
            :label="t('common.email')"
            :hint="t('common.optional')"
            :error="fieldErrors.contact_email"
          />
          <BaseInput
            v-model="form.phone"
            type="tel"
            :label="t('common.phone')"
            :hint="t('common.optional')"
            :error="fieldErrors.phone"
            autocomplete="tel"
          />
        </div>

        <div class="grid gap-4 sm:grid-cols-3">
          <CurrencySelect
            v-model="form.currency"
            :label="t('common.currency')"
            :hint="t('platform.currencyHint')"
            :error="fieldErrors.currency"
            required
          />
          <TimezoneSelect
            v-model="form.timezone"
            :timezones="timezoneOptions"
            :label="t('common.timezone')"
            :hint="t('platform.timezoneHint')"
            :error="fieldErrors.timezone"
            required
          />
          <BaseSelect
            v-model="form.locale"
            :label="t('common.locale')"
            :options="localeOptions"
            :error="fieldErrors.locale"
            required
          />
        </div>

        <BaseInput
          v-if="editingId === null"
          v-model="form.storeName"
          :label="t('platform.storeName')"
          :hint="t('common.optional')"
          :error="fieldErrors.store_name"
        />

        <template v-if="editingId === null">
          <div class="rounded-lg border border-line p-4">
            <p class="text-sm font-medium text-ink">{{ t('platform.planSection') }}</p>

            <div class="mt-3 space-y-3">
              <BaseSelect
                v-model="form.planSlug"
                :label="t('platform.plan')"
                :options="planOptions"
                :error="fieldErrors.plan_slug"
              />

              <div v-if="selectedPlan" class="flex flex-wrap items-baseline gap-2 text-sm text-muted">
                <span>{{ t('platform.billingInterval') }}: {{ intervalLabel }}</span>
                <span>·</span>
                <span>
                  {{ selectedPlan.price === null
                    ? t('pricing.comingSoon')
                    : formatCurrency(selectedPlan.price, selectedPlan.currency) }}
                </span>
              </div>

              <BaseInput
                v-model="form.trialDays"
                type="number"
                min="0"
                max="90"
                step="1"
                :label="t('platform.trialDays')"
                :hint="t('platform.trialDaysHint')"
                :error="fieldErrors.trial_days"
              />

              <BaseAlert v-if="selectedPlan && selectedPlanIsFree" tone="success">
                {{ t('platform.planFreeNotice') }}
              </BaseAlert>
              <BaseAlert v-else-if="selectedPlan" tone="info">
                {{ t('platform.planPaidNotice') }}
              </BaseAlert>
            </div>
          </div>

          <div class="rounded-lg border border-line p-4">
            <p class="text-sm font-medium text-ink">{{ t('platform.inviteOwner') }}</p>
            <p class="mt-0.5 text-small text-muted">{{ t('platform.ownerInviteHint') }}</p>

            <div class="mt-3 grid gap-4 sm:grid-cols-2">
              <BaseInput
                v-model="form.ownerName"
                :label="t('platform.ownerName')"
                :hint="t('common.optional')"
                :error="fieldErrors['owner.name']"
                :required="Boolean(form.ownerName || form.ownerEmail)"
              />
              <BaseInput
                v-model="form.ownerEmail"
                type="email"
                :label="t('platform.ownerEmail')"
                :hint="t('common.optional')"
                :error="fieldErrors['owner.email']"
                :required="Boolean(form.ownerName || form.ownerEmail)"
              />
              <BaseInput
                v-model="form.ownerPhone"
                type="tel"
                :label="t('platform.ownerPhone')"
                :hint="t('common.optional')"
                :error="fieldErrors['owner.phone']"
              />
              <BaseSelect
                v-model="form.ownerLocale"
                :label="t('platform.ownerLocale')"
                :hint="t('common.optional')"
                :options="localeOptions"
              />
            </div>

            <div class="mt-3">
              <BaseCheckbox
                v-model="form.sendInvitation"
                :label="t('platform.sendInvitation')"
                :hint="t('platform.sendInvitationHint')"
              />
            </div>
          </div>
        </template>
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="saving" @click="closeForm">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton :loading="saving" @click="submitForm">
          {{ editingId === null ? t('action.create') : t('action.saveChanges') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Approve / reject / suspend / reactivate -->
    <BaseModal
      :open="pendingAction !== null"
      :title="
        pendingAction?.kind === 'approve'
          ? t('platform.approveTitle')
          : pendingAction?.kind === 'reject'
            ? t('platform.rejectTitle')
            : pendingAction?.kind === 'suspend'
              ? t('platform.suspendTitle')
              : t('platform.reactivationTitle')
      "
      size="sm"
      @close="pendingAction = null"
    >
      <div class="space-y-3 text-sm text-muted">
        <p v-if="pendingAction?.kind === 'approve'">
          {{ t('platform.approveBody', { name: pendingAction.tenant.name }) }}
        </p>
        <p v-else-if="pendingAction?.kind === 'reject'">
          {{ t('platform.rejectBody') }}
        </p>
        <p v-else-if="pendingAction?.kind === 'suspend'">
          {{ t('platform.suspendBody', { name: pendingAction.tenant.name }) }}
        </p>
        <p v-else>
          {{ t('platform.reactivationBody', { name: pendingAction?.tenant.name ?? '' }) }}
        </p>

        <BaseTextarea
          v-if="pendingAction?.kind === 'reject'"
          v-model="rejectReason"
          :label="t('platform.rejectReason')"
          :hint="t('platform.rejectReasonHint')"
          :error="rejectReasonError"
          :rows="3"
          required
        />
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="actionLoading" @click="pendingAction = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton
          :variant="pendingAction?.kind === 'reject' || pendingAction?.kind === 'suspend' ? 'danger' : 'primary'"
          :loading="actionLoading"
          @click="runAction"
        >
          {{
            pendingAction?.kind === 'approve'
              ? t('platform.approve')
              : pendingAction?.kind === 'reject'
                ? t('platform.reject')
                : pendingAction?.kind === 'suspend'
                  ? t('platform.suspend')
                  : t('platform.activate')
          }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Invitation resend / revoke -->
    <BaseModal
      :open="pendingInvitation !== null"
      :title="
        pendingInvitation?.action === 'resend'
          ? t('platform.confirmResendTitle')
          : t('platform.confirmRevokeTitle')
      "
      size="sm"
      @close="pendingInvitation = null"
    >
      <p class="text-sm text-muted">
        {{
          pendingInvitation?.action === 'resend'
            ? t('platform.confirmResendBody')
            : t('platform.confirmRevokeBody')
        }}
      </p>

      <template #footer>
        <BaseButton variant="secondary" :disabled="invitationLoading" @click="pendingInvitation = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton
          :variant="pendingInvitation?.action === 'revoke' ? 'danger' : 'primary'"
          :loading="invitationLoading"
          @click="runInvitationAction"
        >
          {{
            pendingInvitation?.action === 'resend'
              ? t('platform.resendInvitation')
              : t('platform.revokeInvitation')
          }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
