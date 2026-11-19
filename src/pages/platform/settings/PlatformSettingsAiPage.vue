<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  Activity,
  Bot,
  CircleDollarSign,
  FileText,
  RefreshCw,
  Sparkles,
  Workflow,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { ApiError } from '@/lib/axiosClient'
import { fetchAiAdminOverview } from '@/services/aiAdminService'
import type { AiAdminOverview, AiProvider, AiRuntimeState } from '@/types/aiAdmin'

/**
 * AI settings, as a summary rather than a second administration screen.
 *
 * Providers, encrypted credentials, task routing and prompts are owned by AI
 * administration. Duplicating those controls here would create two sources of
 * truth, so this page reports posture and links to the surface that owns each
 * lever.
 */

const { t } = useI18n()
const { store: auth } = useAuth()

const overview = ref<AiAdminOverview | null>(null)
const loading = ref(false)
const loadError = ref<string | null>(null)

const canViewAi = computed(() => auth.can('ai_admin.view'))

/** A provider is usable when a platform credential or an environment key backs it. */
function isConfigured(provider: AiProvider): boolean {
  return provider.platform_credential !== null || Boolean(provider.configuration.source)
}

/** The serving posture is richer than on/off, so the badge follows it. */
function runtimeTone(state: AiRuntimeState | undefined): 'success' | 'warning' | 'danger' | 'neutral' | 'info' {
  if (state === 'operational') return 'success'
  if (state === 'disabled' || state === 'not_configured') return 'warning'
  if (state === 'degraded') return 'danger'
  if (state === 'unverified') return 'info'

  return 'neutral'
}

function runtimeLabel(state: AiRuntimeState | undefined): string {
  return state ? t(`aiAdmin.runtime.state.${state}`) : t('aiAdmin.health.unknown')
}

const links = [
  { to: '/platform/ai', icon: Sparkles, labelKey: 'platformSettings.ai.overview', hintKey: 'platformSettings.ai.overviewHint' },
  { to: '/platform/ai/providers', icon: Bot, labelKey: 'platformSettings.ai.providers', hintKey: 'platformSettings.ai.providersHint' },
  { to: '/platform/ai/routing', icon: Workflow, labelKey: 'platformSettings.ai.routing', hintKey: 'platformSettings.ai.routingHint' },
  { to: '/platform/ai/prompts', icon: FileText, labelKey: 'platformSettings.ai.prompts', hintKey: 'platformSettings.ai.promptsHint' },
  { to: '/platform/ai/usage', icon: CircleDollarSign, labelKey: 'platformSettings.ai.usage', hintKey: 'platformSettings.ai.usageHint' },
  { to: '/platform/ai/activity', icon: Activity, labelKey: 'platformSettings.ai.activity', hintKey: 'platformSettings.ai.activityHint' },
] as const

async function load(): Promise<void> {
  if (!canViewAi.value) return

  loading.value = true
  loadError.value = null

  try {
    overview.value = await fetchAiAdminOverview(30)
  } catch (caught) {
    loadError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('platformSettings.sections.ai')"
      :description="t('platformSettings.section.ai.description')"
    >
      <template #actions>
        <BaseButton v-if="canViewAi" variant="ghost" :disabled="loading" @click="load">
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert tone="info" :title="t('platformSettings.ai.ownerTitle')">
      {{ t('platformSettings.ai.ownerBody') }}
    </BaseAlert>

    <BaseAlert v-if="loadError" tone="danger" :title="t('error.title')">
      {{ loadError }}
    </BaseAlert>

    <div v-if="canViewAi" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <BaseCard>
        <p class="text-caption font-medium tracking-wide text-muted uppercase">
          {{ t('platformSettings.ai.providersCount') }}
        </p>
        <p class="mt-2 text-h1 font-semibold text-ink">
          {{ overview ? overview.counts.providers_enabled : '—' }}
          <span class="text-body font-normal text-muted">
            / {{ overview ? overview.counts.providers : '—' }}
          </span>
        </p>
        <p class="mt-1 text-caption text-muted">{{ t('platformSettings.ai.providersHintShort') }}</p>
      </BaseCard>
      <BaseCard>
        <p class="text-caption font-medium tracking-wide text-muted uppercase">
          {{ t('platformSettings.ai.tasksCount') }}
        </p>
        <p class="mt-2 text-h1 font-semibold text-ink">{{ overview?.counts.tasks ?? '—' }}</p>
        <p class="mt-1 text-caption text-muted">{{ t('platformSettings.ai.tasksHint') }}</p>
      </BaseCard>
      <BaseCard>
        <p class="text-caption font-medium tracking-wide text-muted uppercase">
          {{ t('platformSettings.ai.credentialsCount') }}
        </p>
        <p class="mt-2 text-h1 font-semibold text-ink">{{ overview?.counts.credentials ?? '—' }}</p>
        <p class="mt-1 text-caption text-muted">{{ t('platformSettings.ai.credentialsHint') }}</p>
      </BaseCard>
      <BaseCard>
        <p class="text-caption font-medium tracking-wide text-muted uppercase">
          {{ t('platformSettings.ai.state') }}
        </p>
        <p class="mt-2">
          <BaseBadge :tone="runtimeTone(overview?.status.state)" dot>
            {{ runtimeLabel(overview?.status.state) }}
          </BaseBadge>
        </p>
        <p class="mt-1 text-caption text-muted">{{ t('platformSettings.ai.stateHint') }}</p>
      </BaseCard>
    </div>

    <div v-if="canViewAi && loading" class="surface divide-y divide-line">
      <div v-for="index in 4" :key="index" class="flex items-center justify-between gap-6 p-5">
        <BaseSkeleton block height="h-4" class="w-48" />
        <BaseSkeleton block height="h-6" class="w-24" />
      </div>
    </div>

    <BaseCard v-else-if="canViewAi && overview" flush>
      <template #header>
        <h2 class="text-sm font-semibold text-ink">{{ t('platformSettings.ai.providerList') }}</h2>
      </template>
      <ul class="divide-y divide-line">
        <li
          v-for="provider in overview.providers"
          :key="provider.id"
          class="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
        >
          <div class="min-w-0">
            <p class="text-sm font-medium text-ink">{{ provider.name }}</p>
            <p class="font-mono text-caption text-subtle">{{ provider.driver }}</p>
          </div>
          <div class="flex items-center gap-2">
            <BaseBadge :tone="isConfigured(provider) ? 'success' : 'warning'" size="sm" dot>
              {{ isConfigured(provider) ? t('platformSettings.ai.configured') : t('platformSettings.ai.notConfigured') }}
            </BaseBadge>
            <BaseBadge :tone="provider.enabled ? 'brand' : 'neutral'" size="sm">
              {{ provider.enabled ? t('platformSettings.ai.enabled') : t('platformSettings.ai.disabled') }}
            </BaseBadge>
          </div>
        </li>
      </ul>
    </BaseCard>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        class="surface surface-hover p-5"
      >
        <component :is="link.icon" class="size-5 text-brand-600" aria-hidden="true" />
        <p class="mt-3 text-sm font-semibold text-ink">{{ t(link.labelKey) }}</p>
        <p class="mt-1 text-caption text-muted">{{ t(link.hintKey) }}</p>
      </RouterLink>
    </div>
  </div>
</template>
