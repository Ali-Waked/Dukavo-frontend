<script setup lang="ts">
import { computed } from 'vue'
import { LifeBuoy } from '@/components/icons'
import { useI18n } from '@/i18n'
import BaseButton from '@/components/ui/BaseButton.vue'
import { supportSearchHref } from '@/utils/helpLinks'

/**
 * A contextual "get help" link for workspace screens.
 *
 * It deep-links into the workspace Help Center with a search term — never a
 * specific article slug, because articles are platform-managed content that
 * can be renamed, re-tiered or archived at any time. The term becomes the
 * Support page's pre-filled search, so the link always lands on whatever
 * guides exist right now, and never on a 404.
 */

const props = withDefaults(
  defineProps<{
    /** What the reader is looking at — becomes the Support page's search term. */
    topic: string
    /** Route the link points at; the workspace Help Center by default. */
    basePath?: string
  }>(),
  {
    basePath: '/support',
  },
)

const { t } = useI18n()

const href = computed(() => supportSearchHref(props.topic, props.basePath))
</script>

<template>
  <BaseButton variant="ghost" :icon="LifeBuoy" :to="href">
    {{ t('support.contextualCta') }}
  </BaseButton>
</template>
