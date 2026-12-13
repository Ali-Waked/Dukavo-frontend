<script setup lang="ts">
import { useI18n } from '@/i18n'

/**
 * Optional social sign-in slot.
 *
 * `enabled` defaults to false, so the component renders nothing unless the page
 * has confirmed the provider is available. When enabled it shows the button and
 * divider only; the page owns the emitted provider and starts the server-side
 * redirect. No request is made from here and no integration is implied by
 * rendering the slot.
 */

withDefaults(defineProps<{ enabled?: boolean }>(), { enabled: false })
const emit = defineEmits<{ choose: [provider: 'google'] }>()
const { t } = useI18n()
</script>

<template>
  <template v-if="enabled">
    <button
      type="button"
      class="flex min-h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink transition hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      @click="emit('choose', 'google')"
    >
      <svg viewBox="0 0 24 24" class="size-4.5" aria-hidden="true">
        <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.4Z" />
        <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.4 14A6 6 0 0 1 6.1 12c0-.7.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z" />
        <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.6 9.4 6 12 6Z" />
      </svg>
      {{ t('auth.social.google') }}
    </button>

    <div class="flex items-center gap-3 py-1" aria-hidden="true">
      <span class="h-px flex-1 bg-line" />
      <span class="text-caption font-medium text-subtle">{{ t('auth.social.divider') }}</span>
      <span class="h-px flex-1 bg-line" />
    </div>
  </template>
</template>
