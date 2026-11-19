<script setup lang="ts">
import { Check, FileText, Languages, Pencil, RefreshCw, Sparkles } from '@/components/icons'
import { useI18n } from '@/i18n'
import HowVisualFrame from '../HowVisualFrame.vue'

/**
 * Step 05 — AI drafts, a person decides.
 *
 * The approval badge and the "drafts only" line are not decoration: every
 * capability shown here (reply, summary, translation, recovery) is a proposal
 * that waits for a human. The two buttons are rendered as inert chips rather
 * than real controls because this is an illustration, not a working panel.
 */
const { t } = useI18n()

const CAPABILITIES = [
  { icon: FileText, labelKey: 'marketing.how.visualAutomateSummary' },
  { icon: Languages, labelKey: 'marketing.how.visualAutomateTranslation' },
  { icon: RefreshCw, labelKey: 'marketing.how.visualAutomateRecovery' },
] as const
</script>

<template>
  <HowVisualFrame
    :label="t('marketing.how.visualAutomateLabel')"
    :note="t('marketing.how.visualAutomateNote')"
  >
    <template #default="{ visible }">
      <div class="automate-visual" :class="{ 'is-visible': visible }">
        <div class="rounded-2xl bg-brand-900 p-3 text-white shadow-sm sm:p-3.5">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 text-small font-medium text-white">
              <Sparkles class="size-3.5 text-accent-300" aria-hidden="true" />
              {{ t('marketing.how.visualAutomateLabel') }}
            </span>
            <span class="inline-flex items-center gap-1 rounded-full bg-accent-400/15 px-2 py-0.5 text-caption font-medium text-accent-300 ring-1 ring-accent-400/30">
              {{ t('marketing.how.visualAutomateApproval') }}
            </span>
          </div>

          <div class="mt-2.5 rounded-xl border border-white/10 bg-white/[0.06] p-2.5">
            <p class="text-caption font-medium tracking-[0.1em] text-white/50 uppercase">
              {{ t('marketing.how.visualAutomateReply') }}
            </p>
            <p class="mt-1 text-small leading-relaxed text-white/90">
              {{ t('marketing.how.visualAutomateDraftText') }}
            </p>
          </div>

          <div class="mt-2.5 flex flex-wrap gap-1.5">
            <span
              v-for="(capability, index) in CAPABILITIES"
              :key="capability.labelKey"
              class="automate-chip inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-caption text-white/70"
              :style="{ '--d': `${180 + index * 80}ms` }"
            >
              <component :is="capability.icon" class="size-3" aria-hidden="true" />
              {{ t(capability.labelKey) }}
            </span>
          </div>

          <div class="mt-3 flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-lg bg-accent-400 px-3 py-1.5 text-caption font-semibold text-brand-900">
              <Check class="size-3.5" aria-hidden="true" />
              {{ t('marketing.how.visualAutomateApprove') }}
            </span>
            <span class="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-caption font-medium text-white/80">
              <Pencil class="size-3.5" aria-hidden="true" />
              {{ t('marketing.how.visualAutomateEdit') }}
            </span>
          </div>
        </div>
      </div>
    </template>
  </HowVisualFrame>
</template>

<style scoped>
.automate-visual {
  opacity: 0;
  transform: translateY(8px);
  transition:
    opacity 0.55s var(--ease-out-quart),
    transform 0.55s var(--ease-out-quart);
}

.automate-visual.is-visible {
  opacity: 1;
  transform: none;
}

.automate-chip {
  opacity: 0;
  transform: translateY(4px);
  transition:
    opacity 0.4s var(--ease-out-quart),
    transform 0.4s var(--ease-out-quart);
  transition-delay: var(--d, 0ms);
}

.automate-visual.is-visible .automate-chip {
  opacity: 1;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .automate-visual,
  .automate-chip {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
</style>
