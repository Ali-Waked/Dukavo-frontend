<script setup lang="ts">
defineProps<{
  text: string
}>()
</script>

<template>
  <p class="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
    <span class="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-600">i</span>
    <span>{{ text }}</span>
  </p>
</template>
