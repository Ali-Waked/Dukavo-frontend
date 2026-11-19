<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import { ShieldCheck } from '@/components/icons'
import { useI18n } from '@/i18n'
import { usePublicAnalytics } from '@/composables/usePublicAnalytics'

/** Browser-local consent control. No choice is pre-selected. */
const { t } = useI18n()
const { consent, requireConsent, setConsent } = usePublicAnalytics()

const settingsOpen = ref(false)
const analyticsAllowed = ref(false)

const visible = computed(() => requireConsent.value && consent.value === 'unset')

watch(visible, (show) => {
  if (!show) settingsOpen.value = false
})

function accept(): void {
  setConsent('accepted')
}

function decline(): void {
  setConsent('declined')
}

function saveSettings(): void {
  setConsent(analyticsAllowed.value ? 'accepted' : 'declined')
}

function reopen(): void {
  analyticsAllowed.value = consent.value === 'accepted'
  settingsOpen.value = true
}
</script>

<template>
  <div>
    <div
      v-if="visible"
      class="fixed inset-x-4 bottom-4 z-[90] mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      role="dialog"
      :aria-label="t('consent.bannerLabel')"
    >
      <div class="flex items-start gap-3">
        <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
          <ShieldCheck class="size-5" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-slate-900">{{ t('consent.title') }}</p>
          <p class="mt-1 text-xs leading-relaxed text-slate-600">{{ t('consent.description') }}</p>

          <div v-if="settingsOpen" class="mt-4 space-y-3 rounded-xl bg-slate-50 p-3">
            <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ t('consent.settingsTitle') }}</p>
            <BaseCheckbox
              v-model="analyticsAllowed"
              :label="t('consent.optional')"
              :hint="t('consent.optionalHint')"
            />
            <AnalyticsDefinitionNote :text="t('consent.storageNote')" />
          </div>

          <div class="mt-4 flex flex-wrap gap-2">
            <BaseButton size="sm" @click="accept">{{ t('consent.accept') }}</BaseButton>
            <BaseButton variant="secondary" size="sm" @click="decline">{{ t('consent.decline') }}</BaseButton>
            <BaseButton v-if="!settingsOpen" variant="ghost" size="sm" @click="settingsOpen = true">
              {{ t('consent.settings') }}
            </BaseButton>
            <BaseButton v-else variant="ghost" size="sm" @click="saveSettings">
              {{ t('consent.save') }}
            </BaseButton>
            <a href="/privacy" class="self-center text-xs text-brand-ink underline-offset-4 hover:underline">
              {{ t('consent.privacy') }}
            </a>
          </div>
        </div>
      </div>
    </div>

    <button
      v-else-if="requireConsent"
      type="button"
      class="fixed bottom-4 end-4 z-[80] rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      @click="reopen"
    >
      {{ t('consent.reopen') }}
    </button>
  </div>
</template>
