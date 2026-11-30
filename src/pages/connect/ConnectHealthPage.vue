<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowRight, CheckCircle2, Link2Off, RefreshCw, ShieldCheck } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import ConnectStateBadge from '@/components/connect/ConnectStateBadge.vue'
import { fetchConnectHealth } from '@/services/connectService'
import { localized } from '@/utils/connect'
import type { ConnectHealth, ConnectProvider } from '@/types/connect'

/**
 * Integration health and troubleshooting.
 *
 * Every row is a provider that has at least one real connection. The state is
 * the last recorded probe, and a non-healthy row carries the advisor's cause
 * and remedy. There is no synthetic uptime number here because Dukavo does not
 * measure one.
 */
const { t, locale } = useI18n()
const { store: auth } = useAuth()

const canManage = computed(() => auth.can('integrations.manage'))
const arabic = computed(() => locale.value === 'ar')

const loading = ref(true)
const loadError = ref<string | null>(null)
const health = ref<ConnectHealth | null>(null)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    health.value = await fetchConnectHealth()
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

function providerName(provider: ConnectProvider): string {
  return localized(provider.name, provider.name_ar, arabic.value)
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div>
    <PageHeader :title="t('connect.health.title')" :description="t('connect.health.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="Link2Off" to="/connect">
          {{ t('connect.marketplace') }}
        </BaseButton>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('connect.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mt-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-3">
      <BaseSkeleton block height="h-24" />
      <BaseSkeleton block height="h-32" />
    </div>

    <template v-else-if="health">
      <div class="mt-4 grid gap-4 sm:grid-cols-3">
        <StatCard
          :label="t('connect.health.total')"
          :value="String(health.total)"
          :icon="ShieldCheck"
        />
        <StatCard
          :label="t('connect.health.operational')"
          :value="String(health.operational)"
          :icon="CheckCircle2"
        />
        <StatCard
          :label="t('connect.health.needsAttention')"
          :value="String(health.needs_attention)"
          :icon="ShieldCheck"
        />
      </div>

      <BaseAlert
        v-if="health.total === 0"
        tone="info"
        class="mt-4"
        :title="t('connect.health.noneTitle')"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <span>{{ t('connect.health.noneBody') }}</span>
          <BaseButton variant="secondary" size="sm" to="/connect">
            {{ t('connect.marketplace') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <BaseAlert
        v-else-if="health.needs_attention === 0"
        tone="success"
        class="mt-4"
        :title="t('connect.health.allGoodTitle')"
      >
        {{ t('connect.health.allGoodBody') }}
      </BaseAlert>

      <BaseAlert
        v-else
        tone="warning"
        class="mt-4"
        :title="t('connect.health.attentionTitle')"
      >
        {{ t('connect.health.attentionBody', { count: health.needs_attention }) }}
      </BaseAlert>

      <div class="mt-4 space-y-4">
        <article
          v-for="provider in health.providers"
          :key="provider.key"
          class="surface p-5"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-h4 font-semibold text-ink">{{ providerName(provider) }}</h2>
                <ConnectStateBadge
                  :label="provider.state_label"
                  :label-ar="provider.state_label_ar"
                  :tone="provider.state_tone"
                  size="sm"
                  dot
                />
              </div>
              <p class="mt-1 text-caption text-muted">
                {{ t('connect.health.connectionsCount', { count: provider.connection_count }) }}
                · {{ t('connect.health.healthyCount', { count: provider.connected_count }) }}
              </p>
            </div>

            <BaseButton
              v-if="canManage"
              variant="secondary"
              size="sm"
              :icon="ArrowRight"
              :to="{ name: 'connect.providers.show', params: { provider: provider.key } }"
            >
              {{ t('connect.health.openProvider') }}
            </BaseButton>
          </div>

          <div class="mt-4 space-y-3">
            <div
              v-for="connection in provider.connections"
              :key="`${connection.source}-${connection.id}`"
              class="rounded-lg border border-line p-3"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-sm font-medium text-ink">
                  {{ connection.account_label || providerName(provider) }}
                </p>
                <ConnectStateBadge
                  :label="connection.state_label"
                  :label-ar="connection.state_label_ar"
                  :tone="connection.state_tone"
                  size="sm"
                  dot
                />
              </div>

              <p
                v-if="connection.error_message"
                class="mt-1 text-caption text-danger"
              >
                {{ connection.error_message }}
              </p>

              <div v-if="connection.fix" class="mt-2 text-sm">
                <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
                  {{ t('connect.fix.cause') }}
                </p>
                <p class="mt-0.5 text-muted">
                  {{ arabic ? connection.fix.cause_ar : connection.fix.cause_en }}
                </p>
                <ol class="mt-1 list-decimal space-y-0.5 ps-5 text-muted">
                  <li
                    v-for="(step, index) in arabic ? connection.fix.steps_ar : connection.fix.steps_en"
                    :key="index"
                  >
                    {{ step }}
                  </li>
                </ol>
                <BaseButton variant="link" size="sm" class="mt-1" :to="connection.fix.guide_url">
                  {{ t('connect.fix.openGuide') }}
                </BaseButton>
              </div>
            </div>
          </div>
        </article>
      </div>

      <section class="surface mt-4 p-5">
        <h2 class="text-h4 font-semibold text-ink">{{ t('connect.health.howTitle') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('connect.health.howBody') }}</p>
      </section>
    </template>

    <BaseEmptyState
      v-else
      :icon="Link2Off"
      :title="t('connect.health.noneTitle')"
      :description="t('connect.health.noneBody')"
    >
      <template #action>
        <BaseButton to="/connect">{{ t('connect.marketplace') }}</BaseButton>
      </template>
    </BaseEmptyState>
  </div>
</template>
