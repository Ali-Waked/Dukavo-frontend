<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, ChevronDown, HelpCircle, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import { useI18n } from '@/i18n'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { fetchPublicFaq } from '@/services/marketingService'
import type { FaqEntry } from '@/types/marketing'
import { contentDirection, localizedFaqAnswer, localizedFaqQuestion } from '@/utils/localizedContent'

/**
 * Landing FAQ: the published FAQ from the API (the same entries the
 * marketing seeder and the platform console manage). Native `<details>` gives
 * keyboard and screen-reader behaviour for free; only the first few entries
 * show here, with a link to the help centre for the rest.
 */

const LIMIT = 7

const { t, locale, dir } = useI18n()

const entries = ref<FaqEntry[]>([])
const loading = ref(true)
const failed = ref(false)

const shown = computed(() =>
  entries.value
    // The public endpoint returns only published entries and omits `active`.
    .filter((entry) => entry.active !== false)
    .sort((a, b) => a.sort_order - b.sort_order)
    .slice(0, LIMIT)
    .map((entry) => ({
      id: entry.id,
      question: localizedFaqQuestion(entry, locale.value),
      answer: localizedFaqAnswer(entry, locale.value),
      dir: contentDirection(entry.locale, dir.value),
    })),
)

onMounted(() => {
  void load()
})
useLocaleRefresh(load)

async function load(): Promise<void> {
  loading.value = true
  failed.value = false
  try {
    entries.value = await fetchPublicFaq()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section id="faq" aria-labelledby="landing-faq-title" class="scroll-mt-24">
    <p class="landing-eyebrow">{{ t('landing.faqEyebrow') }}</p>
    <h2 id="landing-faq-title" class="landing-h2">{{ t('landing.faqTitle') }}</h2>

    <div class="mt-6">
      <div v-if="loading && entries.length === 0" class="space-y-2" role="status" :aria-label="t('state.loading')">
        <BaseSkeleton v-for="n in 4" :key="n" class="h-14 rounded-xl" />
      </div>

      <BaseAlert v-else-if="failed" tone="danger" :title="t('error.title')">
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </BaseAlert>

      <BaseEmptyState v-else-if="shown.length === 0" :icon="HelpCircle" :title="t('landing.faqEmpty')" />

      <div v-else class="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        <details v-for="entry in shown" :key="entry.id" class="group">
          <summary
            class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-body font-medium text-ink hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden"
          >
            <span :dir="entry.dir">{{ entry.question }}</span>
            <ChevronDown class="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
          </summary>
          <p class="px-5 pb-4 text-body text-muted" :dir="entry.dir">{{ entry.answer }}</p>
        </details>
      </div>

      <RouterLink
        to="/help"
        class="mt-4 inline-flex min-h-11 items-center gap-1.5 text-small font-medium text-brand-ink hover:underline"
      >
        {{ t('landing.faqMore') }}
        <ArrowRight class="size-4 rtl:-scale-x-100" aria-hidden="true" />
      </RouterLink>
    </div>
  </section>
</template>
