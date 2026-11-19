<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { Mail, Plus, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import InfrastructureProviderCard from '@/components/platform/settings/InfrastructureProviderCard.vue'
import InfrastructureProviderForm from '@/components/platform/settings/InfrastructureProviderForm.vue'
import { useInfrastructureProviders } from '@/composables/useInfrastructureProviders'
import { useI18n } from '@/i18n'
import type { InfrastructureProviderPayload } from '@/types/infrastructure'

/**
 * Platform Owner email adapters. The driver list and every credential field
 * come from the server catalogue, so only implemented adapters can be added.
 */

const { t } = useI18n()
const state = useInfrastructureProviders('email')

const connected = computed(() => state.providers.value.filter((provider) => provider.health?.state === 'connected').length)

function entryFor(driver: string) {
  return state.entries.value.find((entry) => entry.driver === driver) ?? null
}

function onSave(payload: InfrastructureProviderPayload): void {
  void state.save(payload)
}

onMounted(() => {
  void state.load()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('pageTitle.infrastructure.email')"
      :description="t('infrastructure.email.description')"
    >
      <template #actions>
        <BaseBadge tone="brand" size="sm">
          {{ t('infrastructure.connectedOf', { connected, total: state.providers.value.length }) }}
        </BaseBadge>
        <BaseButton variant="ghost" :disabled="state.loading.value" @click="state.load()">
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('action.refresh') }}
        </BaseButton>
        <BaseButton
          v-if="state.permissions.value.update"
          :disabled="state.loading.value || state.entries.value.length === 0"
          @click="state.openCreate()"
        >
          <Plus class="size-4" aria-hidden="true" />
          {{ t('infrastructure.addEmail') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="state.loadError.value" tone="danger" :title="t('error.title')">
      {{ state.loadError.value }}
    </BaseAlert>

    <div v-if="state.loading.value" class="grid gap-4 lg:grid-cols-2">
      <BaseCard v-for="index in 2" :key="index" class="space-y-3">
        <BaseSkeleton block height="h-5" class="w-40" />
        <BaseSkeleton block height="h-3" class="w-full" />
        <BaseSkeleton block height="h-8" class="w-32" />
      </BaseCard>
    </div>

    <BaseCard v-else-if="state.providers.value.length === 0" flush>
      <BaseEmptyState
        :title="t('infrastructure.emptyEmailTitle')"
        :description="t('infrastructure.emptyEmailBody')"
        :icon="Mail"
      >
        <template v-if="state.permissions.value.update" #action>
          <BaseButton :disabled="state.entries.value.length === 0" @click="state.openCreate()">
            <Plus class="size-4" aria-hidden="true" />
            {{ t('infrastructure.addEmail') }}
          </BaseButton>
        </template>
      </BaseEmptyState>
    </BaseCard>

    <div v-else class="grid items-stretch gap-4 lg:grid-cols-2">
      <InfrastructureProviderCard
        v-for="provider in state.providers.value"
        :key="provider.id"
        :provider="provider"
        kind="email"
        :entry="entryFor(provider.driver)"
        :options="state.options.value"
        :permissions="state.permissions.value"
        :result="state.testResults.value[String(provider.id)] ?? null"
        :testing="state.testingId.value === String(provider.id)"
        :busy="state.busyId.value === String(provider.id)"
        @edit="state.openEdit(provider)"
        @toggle="state.toggle(provider)"
        @make-default="state.makeDefault(provider)"
        @test="state.test(provider)"
        @test-email="(recipient) => state.test(provider, recipient)"
        @delete="state.remove(provider)"
        @clear-result="state.clearResult(provider)"
      />
    </div>

    <InfrastructureProviderForm
      :open="state.formOpen.value"
      kind="email"
      :entries="state.entries.value"
      :options="state.options.value"
      :provider="state.editing.value"
      :permissions="state.permissions.value"
      :saving="state.saving.value"
      :error="state.formError.value"
      @close="state.closeForm()"
      @save="onSave"
    />
  </div>
</template>
