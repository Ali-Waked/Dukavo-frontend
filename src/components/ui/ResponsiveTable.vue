<script setup lang="ts">
import BaseTable, { type TableColumn } from './BaseTable.vue'

/**
 * Table on md+, stacked cards below it.
 *
 * The page supplies both renderings of a row: `#default` receives the table's
 * `<tr>` elements, `#card` receives one row for the card list. Loading, empty
 * and pagination slots are shared so the two views never disagree about state.
 */
withDefaults(
  defineProps<{
    columns: TableColumn[]
    loading?: boolean
    rows?: Record<string, any>[]
    skeletonRows?: number
  }>(),
  { loading: false, rows: undefined, skeletonRows: 5 },
)
</script>

<template>
  <div class="hidden overflow-hidden md:block">
    <BaseTable :columns="columns" :loading="loading" :rows="rows" :skeleton-rows="skeletonRows">
      <slot />
      <template #empty><slot name="empty" /></template>
      <template #footer><slot name="footer" /></template>
    </BaseTable>
  </div>

  <div class="space-y-2 md:hidden">
    <template v-if="loading">
      <div v-for="row in skeletonRows" :key="row" class="surface space-y-2 p-4">
        <div class="shimmer h-4 w-2/3 rounded-md" />
        <div class="shimmer h-3 w-1/2 rounded-md" />
      </div>
    </template>

    <template v-else-if="rows && rows.length > 0">
      <article v-for="(row, index) in rows" :key="index" class="surface p-4">
        <slot name="card" :row="row" />
      </article>
      <slot name="footer" />
    </template>

    <slot v-else name="empty" />
  </div>
</template>
