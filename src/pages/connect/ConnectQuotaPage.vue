<script setup lang="ts">
import { useI18n } from '@/i18n'
import ConnectQuotaReport from '@/components/connect/ConnectQuotaReport.vue'
import PageHeader from '@/components/ui/PageHeader.vue'

const { t } = useI18n()
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('connect.quota.title')" :description="t('connect.quota.subtitle')" />
    <ConnectQuotaReport mode="tenant" />
  </div>
</template>
