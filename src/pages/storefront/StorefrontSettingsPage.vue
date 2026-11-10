<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  ExternalLink,
  Globe,
  ImagePlus,
  Mail,
  RefreshCw,
  Save,
  Store,
} from '@/components/icons'
import MerchantStoreSelector from '@/components/storefront/MerchantStoreSelector.vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import LanguageTabs from '@/components/ui/LanguageTabs.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import AITranslationAssistant from '@/components/translation/AITranslationAssistant.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { useMerchantStore } from '@/composables/useMerchantStore'
import { ApiError } from '@/lib/axiosClient'
import {
  fetchMerchantStorefront,
  updateMerchantStorefront,
} from '@/services/storefrontService'
import type { Locale } from '@/types/enums'
import type {
  MerchantStorefrontPayload,
  MerchantStorefrontSettings,
} from '@/types/storefront'

/**
 * The merchant's editor for the public shop.
 *
 * Everything here is presentation: wording, contact details, policies and
 * whether the shop is listed. Prices, stock and delivery fees are owned by the
 * catalogue and shipping screens, so this page cannot silently change money.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const {
  stores,
  selectedId,
  selectedStore,
  loading: storesLoading,
  error: storesError,
  load: loadStores,
} = useMerchantStore()

const canManage = computed(() => auth.can('storefront.manage'))
const tenantSlug = computed(() => auth.activeTenant?.slug ?? '')

const resource = ref<MerchantStorefrontSettings | null>(null)
const loading = ref(false)
const loadError = ref<string | null>(null)
const saving = ref(false)
const activeLanguage = ref<Locale>('en')
const fieldErrors = ref<Record<string, string[]>>({})
const translationOpen = ref(false)

const form = reactive({
  storefront_enabled: true,
  name: '',
  name_ar: '',
  description: '',
  description_ar: '',
  logo_url: '',
  settings: {
    tagline: '',
    tagline_ar: '',
    about: '',
    about_ar: '',
    hero_image_url: '',
    contact_email: '',
    contact_phone: '',
    whatsapp_number: '',
    address: '',
    address_ar: '',
    social: {
      facebook: '',
      instagram: '',
      tiktok: '',
    },
    opening_hours: '',
    opening_hours_ar: '',
    delivery_note: '',
    delivery_note_ar: '',
    return_policy: '',
    return_policy_ar: '',
    show_out_of_stock: true,
    meta_title: '',
    meta_title_ar: '',
    meta_description: '',
    meta_description_ar: '',
  },
})

let requestId = 0

const publicUrl = computed(() => {
  if (!resource.value || tenantSlug.value === '') return null
  return `/shop/${tenantSlug.value}/${resource.value.slug}`
})

const isLive = computed(
  () => form.storefront_enabled && resource.value?.status === 'active',
)

const disabled = computed(() => !canManage.value || saving.value)

function nullable(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

function errorFor(key: string): string | null {
  return fieldErrors.value[key]?.[0] ?? null
}

function apply(next: MerchantStorefrontSettings): void {
  resource.value = next
  form.storefront_enabled = next.storefront_enabled
  form.name = next.name
  form.name_ar = next.name_ar ?? ''
  form.description = next.description ?? ''
  form.description_ar = next.description_ar ?? ''
  form.logo_url = next.logo_url ?? ''

  const settings = next.settings
  form.settings.tagline = settings.tagline ?? ''
  form.settings.tagline_ar = settings.tagline_ar ?? ''
  form.settings.about = settings.about ?? ''
  form.settings.about_ar = settings.about_ar ?? ''
  form.settings.hero_image_url = settings.hero_image_url ?? ''
  form.settings.contact_email = settings.contact_email ?? ''
  form.settings.contact_phone = settings.contact_phone ?? ''
  form.settings.whatsapp_number = settings.whatsapp_number ?? ''
  form.settings.address = settings.address ?? ''
  form.settings.address_ar = settings.address_ar ?? ''
  form.settings.social.facebook = settings.social?.facebook ?? ''
  form.settings.social.instagram = settings.social?.instagram ?? ''
  form.settings.social.tiktok = settings.social?.tiktok ?? ''
  form.settings.opening_hours = settings.opening_hours ?? ''
  form.settings.opening_hours_ar = settings.opening_hours_ar ?? ''
  form.settings.delivery_note = settings.delivery_note ?? ''
  form.settings.delivery_note_ar = settings.delivery_note_ar ?? ''
  form.settings.return_policy = settings.return_policy ?? ''
  form.settings.return_policy_ar = settings.return_policy_ar ?? ''
  form.settings.show_out_of_stock = settings.show_out_of_stock !== false
  form.settings.meta_title = settings.meta_title ?? ''
  form.settings.meta_title_ar = settings.meta_title_ar ?? ''
  form.settings.meta_description = settings.meta_description ?? ''
  form.settings.meta_description_ar = settings.meta_description_ar ?? ''
}

async function load(): Promise<void> {
  if (selectedId.value === '') {
    resource.value = null
    return
  }

  const id = ++requestId
  loading.value = true
  loadError.value = null
  fieldErrors.value = {}

  try {
    const result = await fetchMerchantStorefront(selectedId.value)
    if (id !== requestId) return
    apply(result)
  } catch (caught) {
    if (id !== requestId) return
    loadError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('shop.common.networkError')
        : caught instanceof ApiError
          ? caught.message
          : t('shop.common.error')
  } finally {
    if (id === requestId) loading.value = false
  }
}

function buildPayload(): MerchantStorefrontPayload {
  return {
    storefront_enabled: form.storefront_enabled,
    name: form.name.trim(),
    name_ar: nullable(form.name_ar),
    description: nullable(form.description),
    description_ar: nullable(form.description_ar),
    logo_url: nullable(form.logo_url),
    settings: {
      tagline: nullable(form.settings.tagline),
      tagline_ar: nullable(form.settings.tagline_ar),
      about: nullable(form.settings.about),
      about_ar: nullable(form.settings.about_ar),
      hero_image_url: nullable(form.settings.hero_image_url),
      contact_email: nullable(form.settings.contact_email),
      contact_phone: nullable(form.settings.contact_phone),
      whatsapp_number: nullable(form.settings.whatsapp_number),
      address: nullable(form.settings.address),
      address_ar: nullable(form.settings.address_ar),
      social: {
        facebook: nullable(form.settings.social.facebook),
        instagram: nullable(form.settings.social.instagram),
        tiktok: nullable(form.settings.social.tiktok),
      },
      opening_hours: nullable(form.settings.opening_hours),
      opening_hours_ar: nullable(form.settings.opening_hours_ar),
      delivery_note: nullable(form.settings.delivery_note),
      delivery_note_ar: nullable(form.settings.delivery_note_ar),
      return_policy: nullable(form.settings.return_policy),
      return_policy_ar: nullable(form.settings.return_policy_ar),
      show_out_of_stock: form.settings.show_out_of_stock,
      meta_title: nullable(form.settings.meta_title),
      meta_title_ar: nullable(form.settings.meta_title_ar),
      meta_description: nullable(form.settings.meta_description),
      meta_description_ar: nullable(form.settings.meta_description_ar),
    },
  }
}

async function save(): Promise<void> {
  if (!canManage.value || selectedId.value === '' || saving.value) return

  saving.value = true
  fieldErrors.value = {}

  try {
    const result = await updateMerchantStorefront(selectedId.value, buildPayload())
    apply(result)
    toast.success(t('shop.admin.saved'))
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      fieldErrors.value = caught.fields ?? {}
      toast.error(caught.message)
    } else {
      toast.error(
        caught instanceof ApiError && caught.isNetworkError
          ? t('shop.common.networkError')
          : caught instanceof ApiError
            ? caught.message
            : t('shop.common.error'),
      )
    }
  } finally {
    saving.value = false
  }
}

watch(selectedId, () => {
  if (!storesLoading.value) void load()
})

onMounted(loadStores)
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('shop.admin.storefront.title')" :description="t('shop.admin.storefront.subtitle')">
      <template #actions>
        <BaseButton
          v-if="resource && auth.can('translations.generate')"
          variant="secondary"
          :icon="Globe"
          @click="translationOpen = true"
        >
          {{ t('translation.open') }}
        </BaseButton>
        <BaseButton
          v-if="publicUrl && isLive"
          :to="publicUrl"
          variant="secondary"
          :icon="ExternalLink"
        >
          {{ t('shop.admin.openStorefront') }}
        </BaseButton>
        <BaseButton
          v-if="canManage && resource"
          :icon="Save"
          :loading="saving"
          @click="save"
        >
          {{ t('shop.admin.save') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="!canManage" tone="info">
      {{ t('shop.admin.readOnly') }}
    </BaseAlert>

    <MerchantStoreSelector
      v-model="selectedId"
      :stores="stores"
      :loading="storesLoading"
      :hint="t('shop.admin.storeHint')"
    />

    <BaseAlert v-if="storesError" tone="danger" dismissible @dismiss="storesError = null">
      {{ storesError }}
    </BaseAlert>

    <div v-if="storesLoading" class="space-y-4">
      <BaseSkeleton block height="h-20" />
      <BaseSkeleton block height="h-80" />
    </div>

    <BaseAlert v-else-if="stores.length === 0" tone="warning">
      {{ t('shop.admin.noStoresBody') }}
      <BaseButton to="/stores" variant="link" size="sm" class="px-0">
        {{ t('shop.admin.goToStores') }}
      </BaseButton>
    </BaseAlert>

    <div v-else-if="loading" class="space-y-4">
      <BaseSkeleton block height="h-20" />
      <BaseSkeleton block height="h-80" />
    </div>

    <div v-else-if="loadError" class="surface">
      <BaseEmptyState :icon="Globe" :title="t('shop.common.error')" :description="loadError">
        <template #action>
          <BaseButton variant="secondary" :icon="RefreshCw" @click="load">
            {{ t('shop.common.retry') }}
          </BaseButton>
        </template>
      </BaseEmptyState>
    </div>

    <template v-else-if="resource">
      <BaseAlert v-if="resource.status !== 'active'" tone="warning">
        {{ t('shop.admin.storefront.inactiveStore') }}
      </BaseAlert>
      <BaseAlert v-else-if="!form.storefront_enabled" tone="info">
        {{ t('shop.admin.storefront.hidden') }}
      </BaseAlert>

      <form class="space-y-5" @submit.prevent="save">
        <!-- Visibility -->
        <section class="surface space-y-4 p-5">
          <div class="flex items-center gap-2">
            <Store class="size-5 text-brand-ink" aria-hidden="true" />
            <h2 class="text-h4 font-semibold text-ink">{{ t('shop.admin.storefront.visibility') }}</h2>
          </div>

          <BaseSwitch
            v-model="form.storefront_enabled"
            :label="t('shop.admin.storefront.enabled')"
            :hint="t('shop.admin.storefront.enabledHint')"
            :disabled="disabled"
          />

          <div v-if="publicUrl" class="rounded-lg border border-line bg-surface-2 p-3">
            <p class="text-caption text-subtle">{{ t('shop.admin.storefront.publicLink') }}</p>
            <p class="mt-1 break-all text-sm text-ink" dir="ltr">{{ publicUrl }}</p>
          </div>
        </section>

        <!-- Content language -->
        <section class="surface space-y-3 p-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-h4 font-semibold text-ink">{{ t('content.language') }}</h2>
            <LanguageTabs v-model="activeLanguage" />
          </div>
          <p class="text-small text-muted">
            {{ activeLanguage === 'en' ? t('content.englishHint') : t('content.arabicHint') }}
          </p>
          <p class="rounded-lg bg-inset px-3 py-2 text-small text-muted">
            {{ t('content.sharedFacts') }}
          </p>
        </section>

        <!-- Identity -->
        <section class="space-y-4">
          <div class="flex items-center gap-2">
            <ImagePlus class="size-5 text-brand-ink" aria-hidden="true" />
            <h2 class="text-h4 font-semibold text-ink">{{ t('shop.admin.storefront.identity') }}</h2>
          </div>

          <div class="surface grid gap-4 p-5 sm:grid-cols-2">
            <template v-if="activeLanguage === 'en'">
              <BaseInput
                v-model="form.name"
                :label="t('shop.admin.storefront.name')"
                :hint="t('shop.admin.storefront.nameHint')"
                :error="errorFor('name')"
                :disabled="disabled"
              />
              <BaseInput
                v-model="form.settings.tagline"
                :label="t('shop.admin.storefront.tagline')"
                :hint="t('shop.admin.storefront.taglineHint')"
                :error="errorFor('settings.tagline')"
                :disabled="disabled"
              />
            </template>

            <template v-else>
              <BaseInput
                v-model="form.name_ar"
                dir="rtl"
                :label="
                  t('content.fieldInLanguage', {
                    field: t('shop.admin.storefront.name'),
                    language: t('language.arabic'),
                  })
                "
                :hint="t('shop.admin.storefront.nameHint')"
                :error="errorFor('name_ar')"
                :disabled="disabled"
              />
              <BaseInput
                v-model="form.settings.tagline_ar"
                dir="rtl"
                :label="
                  t('content.fieldInLanguage', {
                    field: t('shop.admin.storefront.tagline'),
                    language: t('language.arabic'),
                  })
                "
                :hint="t('shop.admin.storefront.taglineHint')"
                :error="errorFor('settings.tagline_ar')"
                :disabled="disabled"
              />
            </template>

            <BaseInput
              v-model="form.logo_url"
              type="url"
              :label="t('shop.admin.storefront.logoUrl')"
              :hint="t('shop.admin.storefront.logoHint')"
              :error="errorFor('logo_url')"
              :disabled="disabled"
            />
            <BaseInput
              v-model="form.settings.hero_image_url"
              type="url"
              :label="t('shop.admin.storefront.heroUrl')"
              :hint="t('shop.admin.storefront.heroHint')"
              :error="errorFor('settings.hero_image_url')"
              :disabled="disabled"
            />

            <template v-if="activeLanguage === 'en'">
              <BaseTextarea
                v-model="form.description"
                class="sm:col-span-2"
                :label="t('shop.admin.storefront.description')"
                :hint="t('shop.admin.storefront.descriptionHint')"
                :error="errorFor('description')"
                :rows="3"
                :disabled="disabled"
              />
              <BaseTextarea
                v-model="form.settings.about"
                class="sm:col-span-2"
                :label="t('shop.admin.storefront.about')"
                :hint="t('shop.admin.storefront.aboutHint')"
                :error="errorFor('settings.about')"
                :rows="6"
                :disabled="disabled"
              />
            </template>

            <template v-else>
              <BaseTextarea
                v-model="form.description_ar"
                dir="rtl"
                class="sm:col-span-2"
                :label="
                  t('content.fieldInLanguage', {
                    field: t('shop.admin.storefront.description'),
                    language: t('language.arabic'),
                  })
                "
                :hint="t('shop.admin.storefront.descriptionHint')"
                :error="errorFor('description_ar')"
                :rows="3"
                :disabled="disabled"
              />
              <BaseTextarea
                v-model="form.settings.about_ar"
                dir="rtl"
                class="sm:col-span-2"
                :label="
                  t('content.fieldInLanguage', {
                    field: t('shop.admin.storefront.about'),
                    language: t('language.arabic'),
                  })
                "
                :hint="t('shop.admin.storefront.aboutHint')"
                :error="errorFor('settings.about_ar')"
                :rows="6"
                :disabled="disabled"
              />
            </template>
          </div>
        </section>

        <!-- Contact -->
        <section class="space-y-4">
          <div class="flex items-center gap-2">
            <Mail class="size-5 text-brand-ink" aria-hidden="true" />
            <h2 class="text-h4 font-semibold text-ink">{{ t('shop.admin.storefront.contact') }}</h2>
          </div>

          <div class="surface grid gap-4 p-5 sm:grid-cols-2">
            <BaseInput
              v-model="form.settings.contact_email"
              type="email"
              :label="t('shop.admin.storefront.contactEmail')"
              :error="errorFor('settings.contact_email')"
              :disabled="disabled"
            />
            <BaseInput
              v-model="form.settings.contact_phone"
              type="tel"
              :label="t('shop.admin.storefront.contactPhone')"
              :error="errorFor('settings.contact_phone')"
              :disabled="disabled"
            />
            <BaseInput
              v-model="form.settings.whatsapp_number"
              :label="t('shop.admin.storefront.whatsapp')"
              :hint="t('shop.admin.storefront.whatsappHint')"
              :error="errorFor('settings.whatsapp_number')"
              :disabled="disabled"
            />
            <template v-if="activeLanguage === 'en'">
              <BaseInput
                v-model="form.settings.opening_hours"
                :label="t('shop.admin.storefront.openingHours')"
                :hint="t('shop.admin.storefront.openingHoursHint')"
                :error="errorFor('settings.opening_hours')"
                :disabled="disabled"
              />
              <BaseTextarea
                v-model="form.settings.address"
                class="sm:col-span-2"
                :label="t('shop.admin.storefront.address')"
                :error="errorFor('settings.address')"
                :rows="2"
                :disabled="disabled"
              />
            </template>

            <template v-else>
              <BaseInput
                v-model="form.settings.opening_hours_ar"
                dir="rtl"
                :label="
                  t('content.fieldInLanguage', {
                    field: t('shop.admin.storefront.openingHours'),
                    language: t('language.arabic'),
                  })
                "
                :hint="t('shop.admin.storefront.openingHoursHint')"
                :error="errorFor('settings.opening_hours_ar')"
                :disabled="disabled"
              />
              <BaseTextarea
                v-model="form.settings.address_ar"
                dir="rtl"
                class="sm:col-span-2"
                :label="
                  t('content.fieldInLanguage', {
                    field: t('shop.admin.storefront.address'),
                    language: t('language.arabic'),
                  })
                "
                :error="errorFor('settings.address_ar')"
                :rows="2"
                :disabled="disabled"
              />
            </template>
          </div>
        </section>

        <!-- Social -->
        <section class="surface grid gap-4 p-5 sm:grid-cols-3">
          <h2 class="text-h4 font-semibold text-ink sm:col-span-3">
            {{ t('shop.admin.storefront.social') }}
          </h2>
          <BaseInput
            v-model="form.settings.social.facebook"
            type="url"
            label="Facebook"
            :error="errorFor('settings.social.facebook')"
            :disabled="disabled"
          />
          <BaseInput
            v-model="form.settings.social.instagram"
            type="url"
            label="Instagram"
            :error="errorFor('settings.social.instagram')"
            :disabled="disabled"
          />
          <BaseInput
            v-model="form.settings.social.tiktok"
            type="url"
            label="TikTok"
            :error="errorFor('settings.social.tiktok')"
            :disabled="disabled"
          />
        </section>

        <!-- Policies -->
        <section class="space-y-4">
          <h2 class="text-h4 font-semibold text-ink">{{ t('shop.admin.storefront.policies') }}</h2>
          <div class="surface grid gap-4 p-5">
            <template v-if="activeLanguage === 'en'">
              <BaseTextarea
                v-model="form.settings.delivery_note"
                :label="t('shop.admin.storefront.deliveryNote')"
                :hint="t('shop.admin.storefront.deliveryNoteHint')"
                :error="errorFor('settings.delivery_note')"
                :rows="3"
                :disabled="disabled"
              />
              <BaseTextarea
                v-model="form.settings.return_policy"
                :label="t('shop.admin.storefront.returnPolicy')"
                :error="errorFor('settings.return_policy')"
                :rows="5"
                :disabled="disabled"
              />
            </template>

            <template v-else>
              <BaseTextarea
                v-model="form.settings.delivery_note_ar"
                dir="rtl"
                :label="
                  t('content.fieldInLanguage', {
                    field: t('shop.admin.storefront.deliveryNote'),
                    language: t('language.arabic'),
                  })
                "
                :hint="t('shop.admin.storefront.deliveryNoteHint')"
                :error="errorFor('settings.delivery_note_ar')"
                :rows="3"
                :disabled="disabled"
              />
              <BaseTextarea
                v-model="form.settings.return_policy_ar"
                dir="rtl"
                :label="
                  t('content.fieldInLanguage', {
                    field: t('shop.admin.storefront.returnPolicy'),
                    language: t('language.arabic'),
                  })
                "
                :error="errorFor('settings.return_policy_ar')"
                :rows="5"
                :disabled="disabled"
              />
            </template>
          </div>
        </section>

        <!-- Display & SEO -->
        <section class="surface space-y-4 p-5">
          <h2 class="text-h4 font-semibold text-ink">{{ t('shop.admin.storefront.display') }}</h2>

          <BaseSwitch
            v-model="form.settings.show_out_of_stock"
            :label="t('shop.admin.storefront.showOutOfStock')"
            :hint="t('shop.admin.storefront.showOutOfStockHint')"
            :disabled="disabled"
          />

          <div class="grid gap-4 sm:grid-cols-2">
            <template v-if="activeLanguage === 'en'">
              <BaseInput
                v-model="form.settings.meta_title"
                :label="t('shop.admin.storefront.metaTitle')"
                :hint="t('shop.admin.storefront.metaTitleHint')"
                :error="errorFor('settings.meta_title')"
                :disabled="disabled"
              />
              <BaseInput
                v-model="form.settings.meta_description"
                :label="t('shop.admin.storefront.metaDescription')"
                :hint="t('shop.admin.storefront.metaDescriptionHint')"
                :error="errorFor('settings.meta_description')"
                :disabled="disabled"
              />
            </template>

            <template v-else>
              <BaseInput
                v-model="form.settings.meta_title_ar"
                dir="rtl"
                :label="
                  t('content.fieldInLanguage', {
                    field: t('shop.admin.storefront.metaTitle'),
                    language: t('language.arabic'),
                  })
                "
                :hint="t('shop.admin.storefront.metaTitleHint')"
                :error="errorFor('settings.meta_title_ar')"
                :disabled="disabled"
              />
              <BaseInput
                v-model="form.settings.meta_description_ar"
                dir="rtl"
                :label="
                  t('content.fieldInLanguage', {
                    field: t('shop.admin.storefront.metaDescription'),
                    language: t('language.arabic'),
                  })
                "
                :hint="t('shop.admin.storefront.metaDescriptionHint')"
                :error="errorFor('settings.meta_description_ar')"
                :disabled="disabled"
              />
            </template>
          </div>
        </section>

        <div v-if="canManage" class="flex justify-end gap-2">
          <BaseButton type="submit" :icon="Save" :loading="saving" :disabled="saving">
            {{ t('shop.admin.save') }}
          </BaseButton>
        </div>
      </form>
    </template>

    <AITranslationAssistant
      v-if="resource"
      v-model:open="translationOpen"
      entity="store"
      :record-id="resource.store_id"
      :entity-name="resource.name"
      @changed="load"
    />
  </div>
</template>
