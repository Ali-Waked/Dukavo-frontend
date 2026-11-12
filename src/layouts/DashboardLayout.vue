<script setup lang="ts">
import { ref } from 'vue'
import { RouterView } from 'vue-router'
import { Sparkles, X } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import BaseButton from '@/components/ui/BaseButton.vue'
import Sidebar from '@/components/layout/Sidebar.vue'
import Topbar from '@/components/layout/Topbar.vue'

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

const promptDismissed = ref(false)
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <Sidebar />
    <div class="flex min-h-dvh flex-col lg:ps-72">
      <Topbar />
      <main id="main-content" class="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-16 pt-6 md:px-6 md:pt-8">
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
            <component :is="Component" />
          </Transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>
