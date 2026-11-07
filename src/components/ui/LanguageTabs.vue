<script setup lang="ts">
import { useI18n } from '@/i18n'
import type { Locale } from '@/types/enums'

/**
 * Content-language switch for a bilingual editing form.
 *
 * Each tab is a view over the same record: English is the canonical copy and
 * Arabic is the optional translation, so switching tabs must never discard the
 * fields held on the other one. Business facts — prices, codes, URLs, contact
 * details — stay outside the tabs and are shared by both languages.
 */
withDefaults(
  defineProps<{
    modelValue: Locale
    label?: string
  }>(),
  { label: undefined },
)

const emit = defineEmits<{ 'update:modelValue': [value: Locale] }>()

const { t } = useI18n()

const LANGUAGES: readonly Locale[] = ['en', 'ar']

function labelFor(language: Locale): string {
  return language === 'en' ? t('language.english') : t('language.arabic')
}
</script>

<template>
  <div
    class="inline-flex rounded-lg border border-line bg-inset p-0.5"
    role="tablist"
    :aria-label="label ?? t('content.language')"
  >
    <button
      v-for="language in LANGUAGES"
      :key="language"
      type="button"
      role="tab"
      :aria-selected="modelValue === language"
      class="rounded-md px-3 py-1.5 text-small font-medium transition"
      :class="modelValue === language ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'"
      @click="emit('update:modelValue', language)"
    >
      {{ labelFor(language) }}
    </button>
  </div>
</template>
