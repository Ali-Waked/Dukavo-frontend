<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  Activity,
  CreditCard,
  Database,
  Globe,
  HardDrive,
  HeartPulse,
  History,
  Mail,
  MessageCircle,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  ToggleLeft,
  Wrench,
  type LucideIcon,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import type { MessageKey } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { useSettingsStore } from '@/stores/settingsStore'
import { fetchPlatformSystem } from '@/services/settingsService'
import type { PlatformSystemSummary, SettingsPermissions } from '@/types/settings'

/**
 * The settings hub.
 *
 * It answers three questions before an operator opens a section: what is
 * configured, which section owns it, and is the platform currently in a special
 * state. Counts are derived from the same catalogue the sections read, so a
 * card can never claim an override that a page would not show.
 */

interface HubSection {
  key: string
  labelKey: MessageKey
  descriptionKey: MessageKey
  to: string
  icon: LucideIcon
  category?: string
  visible: (permissions: SettingsPermissions) => boolean
}

const { t, locale } = useI18n()
const store = useSettingsStore()

const system = ref<PlatformSystemSummary | null>(null)
const systemError = ref<string | null>(null)
const loadingSystem = ref(true)

const canView = (permissions: SettingsPermissions): boolean => permissions.view
const canSecurity = (permissions: SettingsPermissions): boolean => permissions.security
const canFeatures = (permissions: SettingsPermissions): boolean => permissions.features

const sections: HubSection[] = [
  {
    key: 'general',
    labelKey: 'platformSettings.sections.general',
    descriptionKey: 'platformSettings.section.general.description',
    to: '/platform/settings/general',
    icon: Settings,
    category: 'general',
    visible: canView,
  },
  {
    key: 'localization',
    labelKey: 'platformSettings.sections.localization',
    descriptionKey: 'platformSettings.section.localization.description',
    to: '/platform/settings/localization',
    icon: Globe,
    category: 'localization',
    visible: canView,
  },
  {
    key: 'ai',
    labelKey: 'platformSettings.sections.ai',
    descriptionKey: 'platformSettings.section.ai.description',
    to: '/platform/settings/ai',
    icon: Sparkles,
    visible: canView,
  },
  {
    key: 'payments',
    labelKey: 'platformSettings.sections.payments',
    descriptionKey: 'platformSettings.section.payments.description',
    to: '/platform/settings/payments',
    icon: CreditCard,
    visible: canView,
  },
  {
    key: 'whatsapp',
    labelKey: 'platformSettings.sections.whatsapp',
    descriptionKey: 'platformSettings.section.whatsapp.description',
    to: '/platform/settings/whatsapp',
    icon: MessageCircle,
    category: 'whatsapp',
    visible: canView,
  },
  {
    key: 'email',
    labelKey: 'platformSettings.sections.email',
    descriptionKey: 'platformSettings.section.email.description',
    to: '/platform/settings/email',
    icon: Mail,
    category: 'email',
    visible: canView,
  },
  {
    key: 'storage',
    labelKey: 'platformSettings.sections.storage',
    descriptionKey: 'platformSettings.section.storage.description',
    to: '/platform/settings/storage',
    icon: HardDrive,
    category: 'storage',
    visible: canView,
  },
  {
    key: 'security',
    labelKey: 'platformSettings.sections.security',
    descriptionKey: 'platformSettings.section.security.description',
    to: '/platform/settings/security',
    icon: ShieldCheck,
    category: 'security',
    visible: canSecurity,
  },
  {
    key: 'features',
    labelKey: 'platformSettings.sections.features',
    descriptionKey: 'platformSettings.section.features.description',
    to: '/platform/settings/features',
    icon: ToggleLeft,
    category: 'features',
    visible: canFeatures,
  },
  {
    key: 'maintenance',
    labelKey: 'platformSettings.sections.maintenance',
    descriptionKey: 'platformSettings.section.maintenance.description',
    to: '/platform/settings/maintenance',
    icon: Wrench,
    category: 'maintenance',
    visible: canSecurity,
  },
  {
    key: 'health',
    labelKey: 'platformSettings.sections.health',
    descriptionKey: 'platformSettings.section.health.description',
    to: '/platform/settings/health',
    icon: HeartPulse,
    visible: canView,
  },
  {
    key: 'history',
    labelKey: 'platformSettings.sections.history',
    descriptionKey: 'platformSettings.section.history.description',
    to: '/platform/settings/history',
    icon: History,
    visible: canView,
  },
  {
    key: 'infrastructure',
    labelKey: 'platformSettings.sections.infrastructure',
    descriptionKey: 'platformSettings.section.infrastructure.description',
    to: '/platform/settings/infrastructure',
    icon: Database,
    category: 'infrastructure',
    visible: canView,
  },
]

const visibleSections = computed(() => sections.filter((section) => section.visible(store.permissions)))

const isArabic = computed(() => locale.value === 'ar')

const overrides = computed(
  () =>
    store.categories.reduce(
      (total, category) => total + category.settings.filter((setting) => setting.source === 'database').length,
      0,
    ),
)

const secretsConfigured = computed(
  () =>
    store.categories.reduce(
      (total, category) =>
        total + category.settings.filter((setting) => setting.is_secret && setting.configured).length,
      0,
    ),
)

function sectionLabel(section: HubSection): string {
  const meta = section.category ? store.category(section.category) : null

  if (meta) {
    return isArabic.value ? meta.label_ar || meta.label : meta.label
  }

  return t(section.labelKey)
}

function sectionStats(section: HubSection): { total: number; overrides: number; secrets: number } | null {
  if (!section.category) return null

  const meta = store.category(section.category)
  if (!meta) return null

  return {
    total: meta.settings.length,
    overrides: meta.settings.filter((setting) => setting.source === 'database').length,
    secrets: meta.settings.filter((setting) => setting.is_secret && setting.configured).length,
  }
}

async function loadSystem(): Promise<void> {
  loadingSystem.value = true
  systemError.value = null

  try {
    system.value = await fetchPlatformSystem()
  } catch (caught) {
    systemError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loadingSystem.value = false
  }
}

async function refresh(): Promise<void> {
  await Promise.all([store.load(true), loadSystem()])
}

onMounted(() => {
  void store.load()
  void loadSystem()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('platformSettings.title')" :description="t('platformSettings.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" :disabled="store.loading || loadingSystem" @click="refresh">
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert
      v-if="system?.maintenance.enabled"
      tone="warning"
      :title="t('platformSettings.maintenanceActive')"
    >
      {{ system.maintenance.message }}
      <RouterLink
        v-if="store.permissions.security"
        to="/platform/settings/maintenance"
        class="ms-2 font-medium underline underline-offset-2"
      >
        {{ t('platformSettings.openMaintenance') }}
      </RouterLink>
    </BaseAlert>

    <BaseAlert v-if="store.error" tone="danger" :title="t('error.title')">
      {{ store.error }}
    </BaseAlert>
    <BaseAlert v-if="systemError" tone="danger" :title="t('error.title')">
      {{ systemError }}
    </BaseAlert>

    <!-- Counts and the deployment the process actually uses. -->
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <BaseCard>
        <p class="text-caption font-medium tracking-wide text-muted uppercase">
          {{ t('platformSettings.hub.overrides') }}
        </p>
        <p class="mt-2 text-h1 font-semibold text-ink">{{ overrides }}</p>
        <p class="mt-1 text-caption text-muted">{{ t('platformSettings.hub.overridesHint') }}</p>
      </BaseCard>
      <BaseCard>
        <p class="text-caption font-medium tracking-wide text-muted uppercase">
          {{ t('platformSettings.hub.secrets') }}
        </p>
        <p class="mt-2 text-h1 font-semibold text-ink">{{ secretsConfigured }}</p>
        <p class="mt-1 text-caption text-muted">{{ t('platformSettings.hub.secretsHint') }}</p>
      </BaseCard>
      <BaseCard>
        <p class="text-caption font-medium tracking-wide text-muted uppercase">
          {{ t('platformSettings.hub.environment') }}
        </p>
        <p class="mt-2 truncate text-h2 font-semibold text-ink">
          {{ system?.environment ?? '—' }}
        </p>
        <p class="mt-1 text-caption text-muted">
          {{
            system
              ? `PHP ${system.php_version} · Laravel ${system.laravel_version}`
              : t('common.loading')
          }}
        </p>
      </BaseCard>
      <BaseCard>
        <p class="text-caption font-medium tracking-wide text-muted uppercase">
          {{ t('platformSettings.hub.runtime') }}
        </p>
        <p class="mt-2 text-sm font-medium text-ink">
          {{ system?.database ?? '—' }} · {{ system?.cache ?? '—' }}
        </p>
        <p class="mt-1 text-caption text-muted">
          {{ t('platformSettings.hub.queue', { queue: system?.queue ?? '—', mail: system?.mailer ?? '—' }) }}
        </p>
      </BaseCard>
    </div>

    <div v-if="store.loading && store.categories.length === 0" class="grid gap-4 md:grid-cols-2">
      <BaseCard v-for="index in 6" :key="index" class="space-y-3">
        <BaseSkeleton block height="h-5" class="w-40" />
        <BaseSkeleton block height="h-3" class="w-full" />
        <BaseSkeleton block height="h-3" class="w-2/3" />
      </BaseCard>
    </div>

    <div v-else class="grid gap-4 md:grid-cols-2">
      <RouterLink
        v-for="section in visibleSections"
        :key="section.key"
        :to="section.to"
        class="surface surface-hover group p-5 transition"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
            <component :is="section.icon" class="size-5" aria-hidden="true" />
          </div>
          <BaseBadge v-if="sectionStats(section)" tone="neutral" size="sm">
            {{ t('platformSettings.hub.settingCount', { count: sectionStats(section)!.total }) }}
          </BaseBadge>
        </div>

        <h3 class="mt-4 text-body font-semibold text-ink group-hover:text-brand-ink">
          {{ sectionLabel(section) }}
        </h3>
        <p class="mt-1 text-small text-muted">{{ t(section.descriptionKey) }}</p>

        <div v-if="sectionStats(section)" class="mt-3 flex flex-wrap gap-1.5">
          <BaseBadge v-if="sectionStats(section)!.overrides > 0" tone="brand" size="sm">
            {{ t('platformSettings.hub.overrideCount', { count: sectionStats(section)!.overrides }) }}
          </BaseBadge>
          <BaseBadge v-if="sectionStats(section)!.secrets > 0" tone="success" size="sm">
            {{ t('platformSettings.hub.secretCount', { count: sectionStats(section)!.secrets }) }}
          </BaseBadge>
          <BaseBadge v-if="sectionStats(section)!.overrides === 0" tone="neutral" size="sm">
            {{ t('platformSettings.hub.defaultsOnly') }}
          </BaseBadge>
        </div>
      </RouterLink>
    </div>

    <!-- Deep links to the specialist surfaces instead of duplicating them. -->
    <BaseCard>
      <template #header>
        <h2 class="text-sm font-semibold text-ink">{{ t('platformSettings.hub.specialistsTitle') }}</h2>
      </template>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <RouterLink to="/platform/ai" class="rounded-lg border border-line px-4 py-3 transition hover:bg-surface-2">
          <p class="flex items-center gap-2 text-sm font-medium text-ink">
            <Sparkles class="size-4 text-brand-600" aria-hidden="true" />
            {{ t('platformSettings.hub.aiAdmin') }}
          </p>
          <p class="mt-1 text-caption text-muted">{{ t('platformSettings.hub.aiAdminHint') }}</p>
        </RouterLink>
        <RouterLink
          to="/platform/payments"
          class="rounded-lg border border-line px-4 py-3 transition hover:bg-surface-2"
        >
          <p class="flex items-center gap-2 text-sm font-medium text-ink">
            <CreditCard class="size-4 text-brand-600" aria-hidden="true" />
            {{ t('platformSettings.hub.paymentCatalogue') }}
          </p>
          <p class="mt-1 text-caption text-muted">{{ t('platformSettings.hub.paymentCatalogueHint') }}</p>
        </RouterLink>
        <RouterLink
          to="/platform/integrations"
          class="rounded-lg border border-line px-4 py-3 transition hover:bg-surface-2"
        >
          <p class="flex items-center gap-2 text-sm font-medium text-ink">
            <Activity class="size-4 text-brand-600" aria-hidden="true" />
            {{ t('platformSettings.hub.integrations') }}
          </p>
          <p class="mt-1 text-caption text-muted">{{ t('platformSettings.hub.integrationsHint') }}</p>
        </RouterLink>
        <RouterLink
          to="/platform/audit"
          class="rounded-lg border border-line px-4 py-3 transition hover:bg-surface-2"
        >
          <p class="flex items-center gap-2 text-sm font-medium text-ink">
            <History class="size-4 text-brand-600" aria-hidden="true" />
            {{ t('platformSettings.hub.audit') }}
          </p>
          <p class="mt-1 text-caption text-muted">{{ t('platformSettings.hub.auditHint') }}</p>
        </RouterLink>
        <RouterLink
          to="/platform/settings/health"
          class="rounded-lg border border-line px-4 py-3 transition hover:bg-surface-2"
        >
          <p class="flex items-center gap-2 text-sm font-medium text-ink">
            <HeartPulse class="size-4 text-brand-600" aria-hidden="true" />
            {{ t('platformSettings.hub.health') }}
          </p>
          <p class="mt-1 text-caption text-muted">{{ t('platformSettings.hub.healthHint') }}</p>
        </RouterLink>
        <RouterLink
          to="/platform/settings/infrastructure"
          class="rounded-lg border border-line px-4 py-3 transition hover:bg-surface-2"
        >
          <p class="flex items-center gap-2 text-sm font-medium text-ink">
            <Database class="size-4 text-brand-600" aria-hidden="true" />
            {{ t('platformSettings.hub.infrastructure') }}
          </p>
          <p class="mt-1 text-caption text-muted">{{ t('platformSettings.hub.infrastructureHint') }}</p>
        </RouterLink>
      </div>
    </BaseCard>
  </div>
</template>
