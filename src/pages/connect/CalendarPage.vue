<script setup lang="ts">
import { computed } from 'vue'
import ConnectCalendarPanel from '@/components/connect/ConnectCalendarPanel.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useAuth } from '@/composables/useAuth'
import { useI18n } from '@/i18n'

/**
 * The workspace Calendar.
 *
 * This is a dedicated entry point for the calendar that already lives on the
 * Google Calendar provider page: it renders the very same panel against the
 * same tenant-scoped API, so nothing is duplicated and the selected workspace
 * stays in context. A platform owner selects a workspace from the sidebar
 * selector before opening it; the route guard requires that context.
 */
const { t } = useI18n()
const { store: auth } = useAuth()

const canManage = computed(() => auth.can('integrations.manage'))
</script>

<template>
  <div>
    <PageHeader :title="t('connect.calendar.title')" :description="t('connect.calendar.subtitle')" />
    <div class="mt-6">
      <ConnectCalendarPanel :can-manage="canManage" />
    </div>
  </div>
</template>
