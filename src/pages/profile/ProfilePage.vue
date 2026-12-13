<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Pencil, Trash2 } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { useTheme } from '@/composables/useTheme'
import { applyDisplayPreferences } from '@/lib/displayPreferences'
import AvatarCropperModal from '@/components/ui/AvatarCropperModal.vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSpinner from '@/components/ui/BaseSpinner.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import CityCombobox from '@/components/ui/CityCombobox.vue'
import CountrySelect from '@/components/ui/CountrySelect.vue'
import CurrencySelect from '@/components/ui/CurrencySelect.vue'
import TimezoneSelect from '@/components/ui/TimezoneSelect.vue'
import UserAvatar from '@/components/ui/UserAvatar.vue'
import AccountDeletionSection from '@/components/profile/AccountDeletionSection.vue'
import { ApiError } from '@/lib/axiosClient'
import {
  fetchAccountOverview,
  fetchCountries,
  fetchProfile,
  searchCountries,
  fetchTimezones,
  removeAvatar,
  updateProfile,
  uploadAvatar,
} from '@/services/profileService'
import type { AccountOverview, CountryOption, Profile, TimezoneOption } from '@/types/profile'
import { formatDate, formatRelative } from '@/utils/format'
import { statusTone } from '@/utils/status'
import { claimLocaleFor } from '@/lib/localePreference'

/**
 * The signed-in user's own profile.
 *
 * Personal identity, contact, location and display preferences — deliberately
 * separate from workspace settings. Changing the display currency here never
 * relabels a price or a past order; it only changes how this person's own
 * surfaces read. Email is shown read-only because changing it needs a
 * verification workflow the backend does not implement.
 */

const { t, setLocale } = useI18n()
const { store: auth } = useAuth()
const { store: ui } = useTheme()
const toast = useToast()

const profile = ref<Profile | null>(null)
const overview = ref<AccountOverview | null>(null)
const countries = ref<CountryOption[]>([])
const timezones = ref<TimezoneOption[]>([])

const loading = ref(true)
const loadError = ref<string | null>(null)
const countryListError = ref<string | null>(null)
const savingIdentity = ref(false)
const savingPreferences = ref(false)
const avatarBusy = ref(false)
const generalError = ref<string | null>(null)
const photoError = ref<string | null>(null)
const cropOpen = ref(false)
const cropFile = ref<File | null>(null)
const cropError = ref<string | null>(null)
const identityErrors = reactive<Record<string, string>>({})
const preferenceErrors = reactive<Record<string, string>>({})
const fileInput = ref<HTMLInputElement | null>(null)

const identityForm = reactive({ name: '', bio: '', phone: '', phoneCountry: '' })
const preferenceForm = reactive({
  country: '',
  city: '',
  timezone: '',
  locale: 'en',
  theme: 'system',
  currency: 'USD',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',
})

const hydrating = ref(true)

const languageOptions = computed(() => [
  { value: 'en', label: t('language.en') },
  { value: 'ar', label: t('language.ar') },
])

const themeOptions = computed(() => [
  { value: 'light', label: t('settings.themeLight') },
  { value: 'dark', label: t('settings.themeDark') },
  { value: 'system', label: t('settings.themeSystem') },
])

const dateFormatOptions = computed(() => [
  { value: 'DD/MM/YYYY', label: t('profile.dateFormat.dmy') },
  { value: 'MM/DD/YYYY', label: t('profile.dateFormat.mdy') },
  { value: 'YYYY-MM-DD', label: t('profile.dateFormat.iso') },
])

const timeFormatOptions = computed(() => [
  { value: '24h', label: t('profile.timeFormat.24h') },
  { value: '12h', label: t('profile.timeFormat.12h') },
])

const completion = computed(() => profile.value?.profile_completion ?? overview.value?.profile ?? null)

const avatarActionLabel = computed(() =>
  profile.value?.avatar_url ? t('profile.changePhoto') : t('profile.uploadPhoto'),
)

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
const ACCEPTED_EXTENSIONS = /\.(jpe?g|png|webp)$/i
const MAX_SOURCE_BYTES = 20 * 1024 * 1024

const ACCOUNT_TYPE_KEYS = {
  platform: 'profile.accountType.platform',
  merchant: 'profile.accountType.merchant',
  staff: 'profile.accountType.staff',
  member: 'profile.accountType.member',
} as const

function applyProfile(next: Profile): void {
  profile.value = next

  identityForm.name = next.name
  identityForm.bio = next.bio ?? ''
  identityForm.phone = next.phone ?? ''
  identityForm.phoneCountry = next.phone_country_code ?? next.location.country_code ?? ''

  hydrating.value = true
  preferenceForm.country = next.location.country_code ?? ''
  preferenceForm.city = next.location.city ?? ''
  preferenceForm.timezone = next.location.timezone ?? ''
  preferenceForm.locale = next.locale ?? 'en'
  preferenceForm.theme = next.display.theme
  preferenceForm.currency = next.preferred_currency
  preferenceForm.dateFormat = next.display.date_format
  preferenceForm.timeFormat = next.display.time_format
  requestAnimationFrame(() => {
    hydrating.value = false
  })
}

function clearErrors(target: Record<string, string>): void {
  for (const key of Object.keys(target)) delete target[key]
}

function captureApiError(
  error: unknown,
  target: Record<string, string>,
  fallbackKey: 'profile.saveFailed' | 'profile.loadFailed',
): void {
  clearErrors(target)

  if (error instanceof ApiError && error.isValidation && error.fields) {
    for (const [field, messages] of Object.entries(error.fields)) {
      if (messages[0]) target[field] = messages[0]
    }
    return
  }

  generalError.value = error instanceof ApiError ? error.message : t(fallbackKey)
}

onMounted(async () => {
  try {
    const [loaded, accountOverview, countryList, timezoneList] = await Promise.all([
      fetchProfile(),
      fetchAccountOverview().catch(() => null),
      fetchCountries()
        .then((list) => {
          countryListError.value = null
          return list
        })
        .catch(() => {
          countryListError.value = t('profile.countrySearchFailed')
          return null
        }),
      fetchTimezones().catch(() => null),
    ])

    applyProfile(loaded)
    overview.value = accountOverview
    if (countryList) countries.value = countryList.countries
    if (timezoneList) timezones.value = timezoneList.timezones
  } catch (error) {
    loadError.value = error instanceof ApiError ? error.message : t('error.title')
  } finally {
    loading.value = false
  }
})

watch(
  () => preferenceForm.country,
  (next, previous) => {
    if (hydrating.value) return

    // A city belongs to its country: clear it only when the country actually
    // changed, so editing an unrelated preference preserves the typed city.
    if (previous !== '' && next !== previous) {
      preferenceForm.city = ''
    }
  },
)

async function refreshAccount(): Promise<void> {
  await auth.refreshSession()
  void fetchAccountOverview()
    .then((next) => {
      overview.value = next
    })
    .catch(() => undefined)
}

async function saveIdentity(): Promise<void> {
  generalError.value = null
  savingIdentity.value = true

  try {
    const updated = await updateProfile({
      name: identityForm.name.trim(),
      bio: identityForm.bio.trim() || null,
      phone: identityForm.phone.trim() || null,
      phone_country_code: identityForm.phoneCountry || null,
    })

    applyProfile(updated)
    await refreshAccount()
    toast.success(t('profile.saved'))
  } catch (error) {
    captureApiError(error, identityErrors, 'profile.saveFailed')
  } finally {
    savingIdentity.value = false
  }
}

async function savePreferences(): Promise<void> {
  generalError.value = null
  savingPreferences.value = true

  try {
    const updated = await updateProfile({
      country_code: preferenceForm.country || null,
      city: preferenceForm.city.trim() || null,
      timezone: preferenceForm.timezone || null,
      locale: preferenceForm.locale,
      theme: preferenceForm.theme as 'light' | 'dark' | 'system',
      preferred_currency: preferenceForm.currency,
      date_format: preferenceForm.dateFormat,
      time_format: preferenceForm.timeFormat,
    })

    applyProfile(updated)
    // Apply immediately, in this tab, before the session round-trip finishes.
    if (preferenceForm.locale === 'en' || preferenceForm.locale === 'ar') {
      setLocale(preferenceForm.locale)
    }
    // The form just wrote `locale` to the account, so this browser's stored
    // language now belongs to this user rather than to the previous one.
    claimLocaleFor(auth.user?.id ?? null)
    ui.setTheme(preferenceForm.theme as 'light' | 'dark' | 'system')
    applyDisplayPreferences(preferenceForm.dateFormat, preferenceForm.timeFormat)

    await refreshAccount()
    toast.success(t('profile.saved'))
  } catch (error) {
    captureApiError(error, preferenceErrors, 'profile.saveFailed')
  } finally {
    savingPreferences.value = false
  }
}

function triggerFilePicker(): void {
  if (avatarBusy.value) return
  photoError.value = null
  fileInput.value?.click()
}

function isSupportedImage(file: File): boolean {
  if (ACCEPTED_TYPES.includes(file.type as (typeof ACCEPTED_TYPES)[number])) {
    return true
  }

  return file.type === '' && ACCEPTED_EXTENSIONS.test(file.name)
}

function onFileSelected(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''

  if (!file) return

  photoError.value = null

  if (!isSupportedImage(file)) {
    photoError.value = t('profile.avatarType')
    return
  }

  if (file.size > MAX_SOURCE_BYTES) {
    photoError.value = t('profile.avatarTooLarge')
    return
  }

  cropError.value = null
  cropFile.value = file
  cropOpen.value = true
}

function closeCropper(): void {
  if (avatarBusy.value) return
  cropOpen.value = false
  cropFile.value = null
  cropError.value = null
}

function avatarErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.isValidation && error.fields?.avatar?.[0]) {
    return error.fields.avatar[0]
  }

  return error instanceof ApiError ? error.message : t('profile.photoFailed')
}

async function saveCroppedAvatar(file: File): Promise<void> {
  cropError.value = null
  avatarBusy.value = true

  try {
    const updated = await uploadAvatar(file)
    applyProfile(updated)
    cropOpen.value = false
    cropFile.value = null
    photoError.value = null
    toast.success(t('profile.photoUpdated'))
    void refreshAccount().catch(() => undefined)
  } catch (error) {
    cropError.value = avatarErrorMessage(error)
  } finally {
    avatarBusy.value = false
  }
}

async function removePhoto(): Promise<void> {
  photoError.value = null
  avatarBusy.value = true

  try {
    applyProfile(await removeAvatar())
    toast.success(t('profile.photoRemoved'))
    void refreshAccount().catch(() => undefined)
  } catch (error) {
    photoError.value = avatarErrorMessage(error)
  } finally {
    avatarBusy.value = false
  }
}

function roleLabel(role: string): string {
  return role.replace(/[_.-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
}
</script>

<template>
  <div class="max-w-5xl space-y-5">
    <div v-if="loading" class="grid place-items-center py-24">
      <BaseSpinner />
    </div>

    <BaseAlert v-else-if="loadError" tone="danger" :title="t('profile.loadFailed')">
      {{ loadError }}
    </BaseAlert>

    <BaseAlert v-else-if="countryListError" tone="warning" dismissible @dismiss="countryListError = null">
      {{ countryListError }}
    </BaseAlert>

    <template v-else-if="profile">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div class="min-w-0">
          <h1 class="text-h1 font-semibold tracking-tight text-ink">{{ t('profile.title') }}</h1>
          <p class="mt-1.5 text-body text-muted">{{ t('profile.subtitle') }}</p>
        </div>

        <div v-if="completion" class="w-full max-w-xs">
          <div class="flex items-center justify-between gap-3 text-small">
            <span class="font-medium text-ink">{{ t('profile.completion') }}</span>
            <span class="tabular-nums text-muted">{{ completion.percentage }}%</span>
          </div>
          <div
            class="mt-1.5 h-2 overflow-hidden rounded-full bg-inset"
            role="progressbar"
            :aria-valuenow="completion.percentage"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="t('profile.completion')"
          >
            <div class="h-full rounded-full bg-brand-700 transition-all" :style="{ width: `${completion.percentage}%` }" />
          </div>
          <p v-if="completion.missing.length > 0" class="mt-1.5 text-caption text-subtle">
            {{ t('profile.completionMissing', { count: completion.missing.length }) }}
          </p>
        </div>
      </header>

      <BaseAlert v-if="generalError" tone="danger" dismissible @dismiss="generalError = null">
        {{ generalError }}
      </BaseAlert>

      <!-- Photo and identity -->
      <section class="surface p-5" :aria-label="t('profile.personal')">
        <h2 class="text-h4 font-semibold text-ink">{{ t('profile.personal') }}</h2>
        <p class="mt-1 text-small text-muted">{{ t('profile.personalDesc') }}</p>

        <BaseAlert v-if="photoError" tone="danger" dismissible class="mt-4" @dismiss="photoError = null">
          {{ photoError }}
        </BaseAlert>

        <div class="mt-4 flex flex-wrap items-center gap-5">
          <button
            type="button"
            class="relative block shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-default"
            :disabled="avatarBusy"
            :aria-label="avatarActionLabel"
            :title="avatarActionLabel"
            @click="triggerFilePicker"
          >
            <UserAvatar :name="profile.name" :src="profile.avatar_url" size="xl" />
            <span
              v-if="avatarBusy"
              class="absolute inset-0 grid place-items-center rounded-full bg-scrim/60"
            >
              <BaseSpinner size="lg" />
            </span>
          </button>

          <div class="flex flex-wrap gap-2">
            <BaseButton variant="secondary" :icon="Pencil" :loading="avatarBusy" @click="triggerFilePicker">
              {{ avatarActionLabel }}
            </BaseButton>

            <BaseButton
              v-if="profile.avatar_url"
              variant="ghost"
              :icon="Trash2"
              :disabled="avatarBusy"
              @click="removePhoto"
            >
              {{ t('profile.removePhoto') }}
            </BaseButton>
          </div>

          <input
            ref="fileInput"
            type="file"
            class="sr-only"
            accept="image/jpeg,image/png,image/webp"
            @change="onFileSelected"
          />
        </div>

        <form class="mt-5 space-y-4" novalidate @submit.prevent="saveIdentity">
          <div class="grid gap-4 sm:grid-cols-2">
            <BaseInput
              v-model="identityForm.name"
              :label="t('common.name')"
              :error="identityErrors.name"
              autocomplete="name"
              required
            />

            <BaseInput
              v-model="identityForm.phone"
              type="tel"
              :label="t('common.phone')"
              :placeholder="t('common.optional')"
              :error="identityErrors.phone"
              autocomplete="tel"
            />
          </div>

          <BaseTextarea
            v-model="identityForm.bio"
            :label="t('profile.bio')"
            :hint="t('profile.bioHint')"
            :error="identityErrors.bio"
            :placeholder="t('profile.bioPlaceholder')"
            :maxlength="500"
            :rows="3"
          />

          <div class="grid gap-4 sm:grid-cols-2">
            <BaseInput
              :model-value="profile.email"
              type="email"
              :label="t('common.email')"
              :hint="t('profile.emailReadonly')"
              disabled
            />

            <div>
              <p class="text-sm font-medium text-ink">{{ t('profile.emailStatus') }}</p>
              <div class="mt-2">
                <BaseBadge :tone="profile.email_verified_at ? 'success' : 'warning'" dot>
                  {{ profile.email_verified_at ? t('profile.emailVerified') : t('profile.emailUnverified') }}
                </BaseBadge>
              </div>
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <CountrySelect
              v-model="identityForm.phoneCountry"
              :countries="countries"
              :search="searchCountries"
              :label="t('profile.phoneCountry')"
              :hint="t('profile.phoneCountryHint')"
              :error="identityErrors.phone_country_code"
            />

            <div>
              <p class="text-sm font-medium text-ink">{{ t('profile.phoneStatus') }}</p>
              <div class="mt-2">
                <BaseBadge :tone="profile.phone_verified_at ? 'success' : 'neutral'" dot>
                  {{ profile.phone_verified_at ? t('profile.phoneVerified') : t('profile.phoneUnverified') }}
                </BaseBadge>
              </div>
            </div>
          </div>

          <div class="flex justify-end">
            <BaseButton type="submit" :loading="savingIdentity">
              {{ t('action.saveChanges') }}
            </BaseButton>
          </div>
        </form>
      </section>

      <!-- Location and display preferences -->
      <section class="surface p-5" :aria-label="t('profile.locationAndPreferences')">
        <h2 class="text-h4 font-semibold text-ink">{{ t('profile.locationAndPreferences') }}</h2>
        <p class="mt-1 text-small text-muted">{{ t('profile.locationAndPreferencesDesc') }}</p>

        <form class="mt-4 space-y-6" novalidate @submit.prevent="savePreferences">
          <div>
            <h3 class="text-sm font-semibold text-ink">{{ t('profile.location') }}</h3>
            <p class="mt-0.5 text-small text-muted">{{ t('profile.locationDesc') }}</p>

            <div class="mt-3 grid gap-4 sm:grid-cols-2">
              <CountrySelect
                v-model="preferenceForm.country"
                :countries="countries"
                :search="searchCountries"
                :label="t('profile.country')"
                :error="preferenceErrors.country_code"
              />

              <CityCombobox
                v-model="preferenceForm.city"
                :country-code="preferenceForm.country || null"
                :label="t('profile.city')"
                :hint="t('profile.cityHint')"
                :error="preferenceErrors.city"
              />

              <TimezoneSelect
                v-model="preferenceForm.timezone"
                :timezones="timezones"
                :label="t('profile.timezone')"
                :hint="t('profile.timezoneHint')"
                :error="preferenceErrors.timezone"
              />
            </div>
          </div>

          <div class="border-t border-line pt-5">
            <h3 class="text-sm font-semibold text-ink">{{ t('profile.preferences') }}</h3>
            <p class="mt-0.5 text-small text-muted">{{ t('profile.preferencesDesc') }}</p>

            <div class="mt-3 grid gap-4 sm:grid-cols-2">
              <BaseSelect
                v-model="preferenceForm.locale"
                :label="t('settings.language')"
                :options="languageOptions"
                :hint="t('profile.languageHint')"
                :error="preferenceErrors.locale"
              />

              <BaseSelect
                v-model="preferenceForm.theme"
                :label="t('settings.theme')"
                :options="themeOptions"
                :hint="t('settings.appearanceDesc')"
                :error="preferenceErrors.theme"
              />

              <CurrencySelect
                v-model="preferenceForm.currency"
                :label="t('currency.personalTitle')"
                :hint="t('currency.personalHint')"
                :error="preferenceErrors.preferred_currency"
              />

              <div class="grid grid-cols-2 gap-3">
                <BaseSelect
                  v-model="preferenceForm.dateFormat"
                  :label="t('profile.dateFormat.label')"
                  :options="dateFormatOptions"
                  :error="preferenceErrors.date_format"
                />
                <BaseSelect
                  v-model="preferenceForm.timeFormat"
                  :label="t('profile.timeFormat.label')"
                  :options="timeFormatOptions"
                  :error="preferenceErrors.time_format"
                />
              </div>
            </div>

            <p class="mt-3 text-caption text-subtle">{{ t('profile.workspaceSeparationHint') }}</p>
          </div>

          <div class="flex justify-end">
            <BaseButton type="submit" :loading="savingPreferences">
              {{ t('action.saveChanges') }}
            </BaseButton>
          </div>
        </form>
      </section>

      <!-- Account -->
      <section class="surface p-5" :aria-label="t('profile.accountMeta')">
        <h2 class="text-h4 font-semibold text-ink">{{ t('profile.accountMeta') }}</h2>
        <p class="mt-1 text-small text-muted">{{ t('profile.accountMetaDesc') }}</p>

        <dl class="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('common.status') }}</dt>
            <dd class="mt-1">
              <BaseBadge :tone="statusTone(profile.status)" dot>{{ profile.status_label }}</BaseBadge>
            </dd>
          </div>

          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('profile.memberSince') }}</dt>
            <dd class="mt-1 text-sm text-ink">{{ formatDate(overview?.account.member_since ?? profile.created_at) }}</dd>
          </div>

          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('users.lastSignIn') }}</dt>
            <dd class="mt-1 text-sm text-ink">
              {{ profile.last_login_at ? formatRelative(profile.last_login_at) : t('users.neverSignedIn') }}
            </dd>
          </div>

          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('profile.accountType') }}</dt>
            <dd class="mt-1 text-sm text-ink">
              {{ overview ? t(ACCOUNT_TYPE_KEYS[overview.account.type]) : '—' }}
            </dd>
          </div>

          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('profile.workspaces') }}</dt>
            <dd class="mt-1 text-sm text-ink">
              {{ overview ? t('profile.workspacesCount', { count: overview.workspaces.count }) : '—' }}
            </dd>
          </div>

          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('profile.storesCount') }}</dt>
            <dd class="mt-1 text-sm text-ink">{{ overview?.workspaces.stores_count ?? '—' }}</dd>
          </div>

          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('profile.passwordChanged') }}</dt>
            <dd class="mt-1 text-sm text-ink">
              {{ profile.password_changed_at ? formatRelative(profile.password_changed_at) : t('profile.passwordNever') }}
            </dd>
          </div>

          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('profile.twoFactor') }}</dt>
            <dd class="mt-1">
              <BaseBadge :tone="profile.two_factor.enabled ? 'success' : 'neutral'" dot>
                {{ profile.two_factor.enabled ? t('profile.twoFactorOn') : t('profile.twoFactorOff') }}
              </BaseBadge>
            </dd>
          </div>
        </dl>

        <div v-if="overview && overview.workspaces.items.length > 0" class="mt-5 border-t border-line pt-5">
          <h3 class="text-sm font-semibold text-ink">{{ t('profile.workspaces') }}</h3>
          <ul class="mt-2 space-y-2">
            <li
              v-for="workspace in overview.workspaces.items"
              :key="workspace.id"
              class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2"
            >
              <div class="min-w-0">
                <p class="truncate text-sm font-medium text-ink">{{ workspace.name }}</p>
                <p class="mt-0.5 truncate text-caption text-subtle">
                  {{ workspace.roles.length > 0 ? workspace.roles.map(roleLabel).join(', ') : t('profile.noRole') }}
                </p>
              </div>

              <BaseBadge v-if="workspace.is_owner" tone="brand" size="sm">
                {{ t('profile.owner') }}
              </BaseBadge>
            </li>
          </ul>
        </div>

        <div class="mt-5 flex flex-wrap gap-2 border-t border-line pt-5">
          <BaseButton variant="secondary" to="/settings/security">
            {{ t('settings.manageSecurity') }}
          </BaseButton>
        </div>
      </section>

      <AccountDeletionSection />

      <AvatarCropperModal
        :open="cropOpen"
        :file="cropFile"
        :saving="avatarBusy"
        :error="cropError"
        @close="closeCropper"
        @save="saveCroppedAvatar"
      />
    </template>
  </div>
</template>
