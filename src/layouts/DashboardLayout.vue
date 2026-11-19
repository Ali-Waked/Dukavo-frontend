<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { Sparkles, X } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'
import BaseButton from '@/components/ui/BaseButton.vue'
import SearchPalette from '@/components/search/SearchPalette.vue'
import Sidebar from '@/components/layout/Sidebar.vue'
import DashboardHeader from '@/components/layout/DashboardHeader.vue'

/**
 * Dashboard chrome.
 *
 * The first-login preferences prompt is an invitation, not a gate: it sits
 * above the page, can be dismissed for this visit, and the route it links to is
 * always skippable. Once the account confirms or dismisses the flow the server
 * marks it done, so `needsOnboarding` turns false everywhere at once.
 */
const { t } = useI18n()
const { needsOnboarding } = useAuth()
const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()

const promptDismissed = ref(false)
const searchContext = computed(() => (auth.isPlatformMode ? 'platform' : 'tenant'))
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <SearchPalette :context="searchContext" />
    <Sidebar />
    <div
      class="flex min-h-dvh flex-col transition-[padding] duration-200"
      :class="ui.sidebarCollapsed ? 'lg:ps-20' : 'lg:ps-72'"
    >
      <DashboardHeader />
      <main
        id="main-content"
        class="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] pt-6 md:px-6 md:pb-16 md:pt-8"
      >
        <div
          v-if="needsOnboarding && !promptDismissed"
          class="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-soft-border bg-brand-soft px-4 py-3"
        >
          <div class="flex min-w-0 items-center gap-3">
            <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-brand-ink">
              <Sparkles class="size-4" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-brand-ink">{{ t('onboarding.promptTitle') }}</p>
              <p class="mt-0.5 text-small text-muted">{{ t('onboarding.promptBody') }}</p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <BaseButton size="sm" to="/welcome">{{ t('onboarding.promptAction') }}</BaseButton>
            <button
              type="button"
              class="grid size-8 place-items-center rounded-md text-muted transition hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              :aria-label="t('common.dismiss')"
              @click="promptDismissed = true"
            >
              <X class="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <RouterView v-slot="{ Component }">
          <Transition name="fade" mode="out-in">
            <!--
              The context key makes a workspace switch rebuild the page even when
              the route is unchanged, so no component refetches or renders data
              from the workspace it was created in.
            -->
            <component :is="Component" :key="`${route.fullPath}:${auth.contextKey}`" />
          </Transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>
