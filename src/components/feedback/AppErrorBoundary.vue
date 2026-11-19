<script setup lang="ts">
import { onErrorCaptured, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from '@/i18n'
import BaseButton from '@/components/ui/BaseButton.vue'

/**
 * Last-resort boundary for the routed page.
 *
 * A render or setup error inside one page must not blank the whole workspace.
 * The failure is logged for the console and replaced with the existing reload
 * copy; navigating to another route clears the boundary so the application
 * remains usable without a full refresh.
 */

const { t } = useI18n()
const route = useRoute()

const failed = ref(false)

onErrorCaptured((error, _instance, info) => {
  console.error('[dukavo] page error', info, error)
  failed.value = true
  return false
})

watch(
  () => route.fullPath,
  () => {
    failed.value = false
  },
)

function reload(): void {
  window.location.reload()
}
</script>

<template>
  <div v-if="failed" class="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
    <p class="text-caption font-semibold uppercase tracking-widest text-subtle">500</p>
    <h1 class="mt-2 text-h1 font-semibold tracking-tight text-ink">
      {{ t('error.title') }}
    </h1>
    <p class="mt-2 max-w-md text-body text-muted">{{ t('error.serverBody') }}</p>
    <BaseButton class="mt-6" @click="reload">{{ t('error.reload') }}</BaseButton>
  </div>

  <slot v-else />
</template>
