<script setup lang="ts">
import HelpArticleReader from '@/components/help/HelpArticleReader.vue'

/**
 * A single Help Center article inside the workspace.
 *
 * The reading surface is the shared `HelpArticleReader`, loaded from the
 * signed-in half of the reader API so visibility-tier guides (merchants,
 * platform operators) resolve here. SEO is deliberately off: an
 * authenticated page is not advertised to search engines, so no canonical
 * URL, hreflang pair or structured data is emitted.
 */

defineOptions({ name: 'SupportArticlePage' })
</script>

<template>
  <HelpArticleReader authenticated base-path="/support" />
</template>
