<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Sparkles } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSpinner from '@/components/ui/BaseSpinner.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import CityCombobox from '@/components/ui/CityCombobox.vue'
import CountrySelect from '@/components/ui/CountrySelect.vue'
import CurrencySelect from '@/components/ui/CurrencySelect.vue'
import PreferenceSourceNote from '@/components/ui/PreferenceSourceNote.vue'
import TimezoneSelect from '@/components/ui/TimezoneSelect.vue'
import { completeOnboarding, fetchCountries, fetchOnboardingStatus, fetchTimezones, skipOnboarding } from '@/services/profileService'
import type { CountryOption, DetectedPreferences, OnboardingStatus, TimezoneOption } from '@/types/profile'

/**
 * The one-time first-login confirmation.
 *
 * Every value shown here was detected, not decreed: the server reports where it
 * came from and how sure it is, and the badge beside each field repeats that.
 * Nothing is locked — the person may confirm, edit or skip — and skipping marks
 * the flow complete so it never returns. Every field remains editable later on
 * the profile screen.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()
const router = useRouter()

const loading = ref(true)
const saving = ref(false)
const skipping = ref(false)
const loadError = ref<string | null>(null)
const formError = ref<string | null>(null)
const status = ref<OnboardingStatus | null>(null)
const countries = ref<CountryOption[]>([])
const timezones = ref<TimezoneOption[]>([])
const errors = reactive<Record<string, string>>({})
const hydrating = ref(true)
const currencyTouched = ref(false)

const form = reactive({
  name: '',
  bio: '',
  phone: '',
  phoneCountry: '',
  country: '',
  city: '',
  timezone: '',
  locale: 'en',
  theme: 'system',
  currency: 'USD',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',
})

const detected = computed<DetectedPreferences | null>(() => status.value?.detected ?? null)
const selectedCountry = computed(() =>
  countries.value.find((country) => country.iso2 === form.country) ?? null,
)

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

function blankToNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

function applyDetected(next: OnboardingStatus): void {
  const values = next.detected

  form.name = auth.user?.name ?? ''
  form.bio = ''
  form.phone = auth.user?.phone ?? ''
  form.country = values.country.value ?? ''
  form.phoneCountry = values.phone_country_code.value ?? values.country.value ?? ''
  form.city = values.city.value ?? ''
  form.timezone = values.timezone.value ?? ''
  form.locale = values.locale.value ?? 'en'
  form.theme = values.theme.value ?? 'system'
  form.currency = values.currency.value ?? 'USD'
  form.dateFormat = values.date_format.value ?? 'DD/MM/YYYY'
  form.timeFormat = values.time_format.value ?? '24h'
}

onMounted(async () => {
  try {
    const [state, countryList, timezoneList] = await Promise.all([
      fetchOnboardingStatus(),
      fetchCountries().catch(() => null),
      fetchTimezones().catch(() => null),
    ])

    if (!state.required) {
      // Completed or dismissed elsewhere (another tab). There is nothing left
      // to confirm, so leave the screen instead of replaying stale data.
      await router.replace(auth.homeDestination)
      return
    }

    status.value = state
    if (countryList) countries.value = countryList.countries
    if (timezoneList) timezones.value = timezoneList.timezones

    applyDetected(state)
  } catch (error) {
    loadError.value = error instanceof ApiError ? error.message : t('error.title')
  } finally {
    loading.value = false
    // Let the initial values settle before the country watcher starts reacting.
    requestAnimationFrame(() => {
      hydrating.value = false
    })
  }
})

watch(
  () => form.country,
  (next, previous) => {
    if (hydrating.value) return

    // A city belongs to a country. Changing the country clears a city that was
    // suggested for the old one; leaving the country untouched preserves it.
    if (previous !== '' && next !== previous) {
      form.city = ''
    }

    if (form.phoneCountry === '' || form.phoneCountry === previous) {
      form.phoneCountry = next
    }

    // Follow the country's currency only until the person makes an explicit
    // choice; after that the selector is theirs.
    if (!currencyTouched.value && selectedCountry.value) {
      form.currency = selectedCountry.value.currency
    }
  },
)

function capture(error: unknown): void {
  for (const key of Object.keys(errors)) delete errors[key]

  if (error instanceof ApiError && error.isValidation && error.fields) {
    for (const [field, messages] of Object.entries(error.fields)) {
      if (messages[0]) errors[field] = messages[0]
    }
    return
  }

  formError.value = error instanceof ApiError ? error.message : t('profile.saveFailed')
}

async function submit(): Promise<void> {
  formError.value = null
  saving.value = true

  try {
    await completeOnboarding({
      name: form.name.trim(),
      bio: blankToNull(form.bio),
      phone: blankToNull(form.phone),
      phone_country_code: blankToNull(form.phoneCountry),
      country_code: blankToNull(form.country),
      city: blankToNull(form.city),
      timezone: form.timezone || null,
      locale: form.locale,
      theme: form.theme as 'light' | 'dark' | 'system',
      preferred_currency: form.currency,
      date_format: form.dateFormat,
      time_format: form.timeFormat,
    })

    await auth.refreshSession()
    toast.success(t('onboarding.preferencesSaved'))

    // A brand-new account may still need its first workspace; the account
    // resolver knows which destination comes next.
    await router.replace(auth.homeDestination)
  } catch (error) {
    capture(error)
  } finally {
    saving.value = false
  }
}

async function skip(): Promise<void> {
  formError.value = null
  skipping.value = true

  try {
    await skipOnboarding()
    await auth.refreshSession()
    toast.info(t('onboarding.preferencesSkipped'))
    await router.replace(auth.homeDestination)
  } catch (error) {
    formError.value = error instanceof ApiError ? error.message : t('error.title')
  } finally {
    skipping.value = false
  }
}
</script>

<template>
  <div class="surface p-6 shadow-xs sm:p-8">
    <div v-if="loading" class="grid place-items-center py-20">
      <BaseSpinner />
    </div>

    <BaseAlert v-else-if="loadError" tone="danger" :title="t('profile.loadFailed')">
      {{ loadError }}
    </BaseAlert>

    <template v-else-if="status && detected">
      <header class="mb-6">
        <span
          class="inline-flex items-center gap-1.5 rounded-full border border-brand-soft-border bg-brand-soft px-2.5 py-1 text-caption font-medium text-brand-ink"
        >
          <Sparkles class="size-3.5" aria-hidden="true" />
          {{ t('onboarding.preferencesBadge') }}
        </span>
        <h1 class="mt-3 text-h1 font-semibold tracking-tight text-ink">
          {{ t('onboarding.preferencesTitle') }}
        </h1>
        <p class="mt-1.5 text-body text-muted">{{ t('onboarding.preferencesSubtitle') }}</p>
      </header>

      <BaseAlert v-if="formError" tone="danger" dismissible class="mb-4" @dismiss="formError = null">
        {{ formError }}
      </BaseAlert>

      <form class="space-y-6" novalidate @submit.prevent="submit">
        <!-- About you -->
        <section class="space-y-4">
          <div>
            <h2 class="text-h4 font-semibold text-ink">{{ t('profile.personal') }}</h2>
            <p class="mt-1 text-small text-muted">{{ t('onboarding.preferencesPersonalHint') }}</p>
          </div>

          <BaseInput
            v-model="form.name"
            :label="t('common.name')"
            :error="errors.name"
            autocomplete="name"
            required
          />

          <BaseTextarea
            v-model="form.bio"
            :label="t('profile.bio')"
            :hint="t('profile.bioHint')"
            :error="errors.bio"
            :placeholder="t('profile.bioPlaceholder')"
            :maxlength="500"
            :rows="3"
          />
        </section>

        <!-- Location -->
        <section class="space-y-4 border-t border-line pt-6">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 class="text-h4 font-semibold text-ink">{{ t('profile.location') }}</h2>
              <p class="mt-1 text-small text-muted">{{ t('onboarding.preferencesLocationHint') }}</p>
            </div>
            <PreferenceSourceNote
              :source="detected.country.source"
              :confidence="detected.country.confidence"
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <CountrySelect
                v-model="form.country"
                :countries="countries"
                :label="t('profile.country')"
                :error="errors.country_code"
                :placeholder="t('profile.countryPlaceholder')"
              />
            </div>

            <div class="space-y-1.5">
              <CityCombobox
                v-model="form.city"
                :country-code="form.country || null"
                :label="t('profile.city')"
                :hint="t('profile.cityHint')"
                :error="errors.city"
              />
              <PreferenceSourceNote
                v-if="detected.city.value"
                :source="detected.city.source"
                :confidence="detected.city.confidence"
              />
            </div>

            <TimezoneSelect
              v-model="form.timezone"
              :timezones="timezones"
              :label="t('profile.timezone')"
              :hint="t('profile.timezoneHint')"
              :error="errors.timezone"
            />

            <CountrySelect
              v-model="form.phoneCountry"
              :countries="countries"
              :label="t('profile.phoneCountry')"
              :error="errors.phone_country_code"
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <BaseInput
              v-model="form.phone"
              type="tel"
              :label="t('common.phone')"
              :placeholder="t('common.optional')"
              :error="errors.phone"
              autocomplete="tel"
            />
          </div>
        </section>

        <!-- Language, theme and formats -->
        <section class="space-y-4 border-t border-line pt-6">
          <div>
            <h2 class="text-h4 font-semibold text-ink">{{ t('profile.preferences') }}</h2>
            <p class="mt-1 text-small text-muted">{{ t('onboarding.preferencesDisplayHint') }}</p>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <BaseSelect
                v-model="form.locale"
                :label="t('settings.language')"
                :options="languageOptions"
                :error="errors.locale"
              />
              <PreferenceSourceNote
                :source="detected.locale.source"
                :confidence="detected.locale.confidence"
              />
            </div>

            <div class="space-y-1.5">
              <BaseSelect
                v-model="form.theme"
                :label="t('settings.theme')"
                :options="themeOptions"
                :error="errors.theme"
              />
            </div>

            <div class="space-y-1.5">
              <CurrencySelect
                v-model="form.currency"
                :label="t('currency.personalTitle')"
                :hint="t('currency.personalHint')"
                :error="errors.preferred_currency"
                @update:model-value="currencyTouched = true"
              />
              <PreferenceSourceNote
                :source="detected.currency.source"
                :confidence="detected.currency.confidence"
              />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <BaseSelect
                v-model="form.dateFormat"
                :label="t('profile.dateFormat.label')"
                :options="dateFormatOptions"
                :error="errors.date_format"
              />
              <BaseSelect
                v-model="form.timeFormat"
                :label="t('profile.timeFormat.label')"
                :options="timeFormatOptions"
                :error="errors.time_format"
              />
            </div>
          </div>
        </section>

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          <BaseButton variant="ghost" :disabled="saving" :loading="skipping" @click="skip">
            {{ t('onboarding.skipPreferences') }}
          </BaseButton>

          <BaseButton type="submit" :icon="ArrowRight" :loading="saving" :disabled="skipping">
            {{ t('onboarding.confirmPreferences') }}
          </BaseButton>
        </div>

        <p class="text-caption text-subtle">{{ t('onboarding.preferencesFootnote') }}</p>
      </form>
    </template>
  </div>
</template>
