<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Newspaper } from '@/components/icons'
import { resolveMediaUrl } from '@/utils/media'

/**
 * A newsletter cover with honest loading and failure states.
 *
 * The API can return an absolute or a root-relative storage URL, and a cover
 * can be missing or unreachable long after the article was published. Resolving
 * the path here and falling back to a branded plate means a card is never a
 * broken-image icon with an alt string spilling over the layout.
 */
const props = withDefaults(
  defineProps<{
    src?: string | null
    alt?: string
    /** Short label shown inside the fallback plate, e.g. "Article". */
    label?: string
    loading?: 'lazy' | 'eager'
    /** Extra classes for the image, such as a hover zoom. */
    imgClass?: string
  }>(),
  {
    src: null,
    alt: '',
    label: undefined,
    loading: 'lazy',
    imgClass: '',
  },
)

const resolvedSrc = computed(() => resolveMediaUrl(props.src))
const loaded = ref(false)
const failed = ref(false)

watch(resolvedSrc, () => {
  loaded.value = false
  failed.value = false
})
</script>

<template>
  <div class="relative size-full overflow-hidden bg-inset">
    <div
      v-if="resolvedSrc && !loaded && !failed"
      class="absolute inset-0 animate-pulse-soft bg-surface-3"
      aria-hidden="true"
    />

    <img
      v-if="resolvedSrc && !failed"
      :src="resolvedSrc"
      :alt="alt"
      :loading="loading"
      decoding="async"
      class="size-full object-cover transition-opacity duration-300"
      :class="[imgClass, loaded ? 'opacity-100' : 'opacity-0']"
      @load="loaded = true"
      @error="failed = true"
    />

    <div
      v-if="!resolvedSrc || failed"
      class="absolute inset-0 grid place-items-center bg-gradient-to-br from-brand-100 via-surface-2 to-accent-400/10 p-3 text-brand-ink dark:from-brand-700/30 dark:via-surface-2 dark:to-accent-400/10"
    >
      <span class="flex flex-col items-center gap-1.5 text-center">
        <Newspaper class="size-5 shrink-0" aria-hidden="true" />
        <span v-if="label" class="text-label font-semibold uppercase tracking-[0.16em]">
          {{ label }}
        </span>
      </span>
    </div>
  </div>
</template>
