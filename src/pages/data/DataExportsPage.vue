<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">{{ t('pageTitle.dataExports') }}</h1>
        <p class="mt-1 max-w-3xl text-sm text-gray-600 dark:text-gray-400">{{ t('dataManagement.subtitle') }}</p>
      </div>
      <button
        v-if="canExport"
        type="button"
        class="inline-flex items-center justify-center rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50 dark:focus:ring-offset-gray-950"
        @click="panelRef?.startNew()"
      >{{ t('dataExports.exportData') }}</button>
    </div>

    <DataExportsPanel ref="panelRef" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import DataExportsPanel from '@/pages/data/DataExportsPanel.vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/authStore'

const { t } = useI18n()
const auth = useAuthStore()
const panelRef = ref<InstanceType<typeof DataExportsPanel> | null>(null)
const canExport = computed(() => auth.can('data_export.create'))
</script>
