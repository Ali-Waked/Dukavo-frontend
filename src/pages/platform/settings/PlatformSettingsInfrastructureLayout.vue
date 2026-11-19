<script setup lang="ts">
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { Database, HardDrive, HeartPulse, History, Mail } from '@/components/icons'
import { useI18n } from '@/i18n'
import {
  INFRASTRUCTURE_CHILD_ROUTES,
  INFRASTRUCTURE_OVERVIEW_ROUTE,
  infrastructureWebPath,
} from '@/lib/platformInfrastructure'

/** Shared shell for the Platform Owner integration management centre. */

const { t } = useI18n()
const route = useRoute()

const tabs = [
  ...INFRASTRUCTURE_CHILD_ROUTES,
  INFRASTRUCTURE_OVERVIEW_ROUTE,
].map((child) => ({
  ...child,
  to: infrastructureWebPath(child.key),
}))

const icons = {
  email: Mail,
  storage: HardDrive,
  health: HeartPulse,
  history: History,
  overview: Database,
}
</script>

<template>
  <div class="space-y-6">
    <!-- The active child owns the page h1; this shell only names the centre. -->
    <div>
      <p class="text-caption font-semibold tracking-wider text-subtle uppercase">
        {{ t('pageTitle.infrastructure') }}
      </p>
      <p class="mt-1 text-small text-muted">{{ t('infrastructure.description') }}</p>
    </div>

    <nav class="flex flex-wrap gap-1 rounded-lg border border-line bg-surface-2 p-1" :aria-label="t('infrastructure.sectionNav')">
      <RouterLink
        v-for="tab in tabs"
        :key="tab.key"
        :to="tab.to"
        class="inline-flex items-center gap-2 rounded-md px-3 py-2 text-small font-medium transition-colors"
        :class="
          route.path === tab.to
            ? 'bg-surface text-brand-ink shadow-xs'
            : 'text-muted hover:bg-surface hover:text-ink'
        "
        :aria-current="route.path === tab.to ? 'page' : undefined"
      >
        <component :is="icons[tab.key]" class="size-4" aria-hidden="true" />
        {{ t(tab.titleKey) }}
      </RouterLink>
    </nav>

    <RouterView />
  </div>
</template>
