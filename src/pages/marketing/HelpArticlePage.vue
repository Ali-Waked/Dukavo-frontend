<script setup lang="ts">
import AOS from 'aos'
import 'aos/dist/aos.css'
import { onMounted } from 'vue'
import HelpArticleReader from '@/components/help/HelpArticleReader.vue'

/**
 * A single public Help Center article.
 *
 * The reading surface itself is the shared `HelpArticleReader`, which also
 * serves the signed-in dashboard at `/support`: everything but SEO is
 * identical between the two. This page only owns the marketing concerns —
 * the scroll animations and the search-engine metadata the reader applies
 * when `with-seo` is set.
 */

onMounted(() => {
  AOS.init({ duration: 600, easing: 'ease-out-quart', once: true, offset: 120 })
})
</script>

<template>
  <section class="py-10 md:py-16">
    <div class="mx-auto max-w-6xl px-4 md:px-6">
      <HelpArticleReader with-seo base-path="/help" />
    </div>
  </section>
</template>
