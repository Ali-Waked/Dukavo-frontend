<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { CheckCheck, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import NotificationFilters, {
  type NotificationFilterState,
} from '@/components/notifications/NotificationFilters.vue'
import NotificationList from '@/components/notifications/NotificationList.vue'
import { useI18n } from '@/i18n'
import { useNotificationStore } from '@/stores/notificationStore'

/**
 * The notification centre.
 *
 * A personal inbox, not a workspace one: it lists what this signed-in user was
 * addressed on, across every workspace they belong to. Ownership is enforced by
 * the API, so the page never passes an identity it could get wrong. New rows
 * arrive over Reverb and are folded in by the store; changing a filter always
 * refetches the authoritative page from Laravel.
 */

const { t } = useI18n()
const notifications = useNotificationStore()

const filters = ref<NotificationFilterState>({
  status: 'all',
  category: 'all',
  severity: 'all',
  scope: 'all',
})
const page = ref(1)

function reload(): void {
  void notifications.load(filters.value.status, page.value, {
    category: filters.value.category === 'all' ? null : filters.value.category,
    severity: filters.value.severity === 'all' ? null : filters.value.severity,
    scope: filters.value.scope === 'all' ? null : filters.value.scope,
  })
}

onMounted(reload)

watch(
  filters,
  () => {
    page.value = 1
    reload()
  },
  { deep: true },
)

watch(page, reload)

async function markAllRead(): Promise<void> {
  await notifications.markAllRead()
  reload()
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('notifications.center.title')"
      :description="t('notifications.center.subtitle')"
    >
      <template #actions>
        <BaseButton
          v-if="notifications.hasUnread"
          variant="secondary"
          :icon="CheckCheck"
          @click="markAllRead"
        >
          {{ t('notifications.center.markAllRead') }}
        </BaseButton>
      </template>
    </PageHeader>

    <div class="surface flex flex-wrap items-end justify-between gap-3 p-4">
      <NotificationFilters v-model="filters" :disabled="notifications.loading" />

      <span v-if="notifications.meta" class="text-caption text-subtle">
        {{ t('notifications.center.total', { count: notifications.meta.total }) }}
      </span>
    </div>

    <BaseAlert
      v-if="notifications.error"
      tone="danger"
      dismissible
      @dismiss="notifications.error = null"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ t('notifications.center.loadFailed') }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="reload">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div class="surface overflow-hidden">
      <NotificationList :items="notifications.items" :loading="notifications.loading" />

      <div v-if="notifications.meta && notifications.meta.last_page > 1" class="border-t border-line">
        <BasePagination
          :meta="notifications.meta"
          :disabled="notifications.loading"
          @change="page = $event"
        />
      </div>
    </div>
  </div>
</template>
