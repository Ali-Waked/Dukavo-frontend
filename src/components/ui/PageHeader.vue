<script setup lang="ts">
/** Page title block: heading, description, and the row of page-level actions. */
defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
    <div class="min-w-0">
      <h1 class="text-2xl font-semibold tracking-tight text-ink md:text-h1">{{ title }}</h1>
      <p
        v-if="description || $slots.description"
        class="mt-1 line-clamp-2 text-small text-muted md:text-body"
      >
        <slot name="description">{{ description }}</slot>
      </p>
    </div>
    <div v-if="$slots.actions" class="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
      <slot name="actions" />
    </div>
  </div>
</template>
