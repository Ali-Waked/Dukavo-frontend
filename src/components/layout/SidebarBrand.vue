<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/authStore'
import { PanelRight, X } from '@/components/icons'
import AppLogo from '@/components/ui/AppLogo.vue'

/**
 * The sidebar's fixed 64px brand header.
 *
 * Brand artwork is resolved in exactly one place — `AppLogo` — which maps the
 * active locale and theme to the four approved Dukavo wordmark assets. The
 * collapsed rail uses the approved mark. No merchant-specific asset set exists
 * yet, so the shared Dukavo brand is used in both contexts.
 */
const props = withDefaults(
  defineProps<{
    collapsed?: boolean
    mobile?: boolean
  }>(),
  { collapsed: false, mobile: false },
)

const emit = defineEmits<{
  navigate: []
  close: []
  toggleCollapse: []
}>()

const auth = useAuthStore()
const { t } = useI18n()

const homeRoute = computed(() => ({
  name: auth.isPlatformMode ? 'platform.dashboard' : 'dashboard.index',
}))
</script>

<template>
  <header
    class="flex h-16 shrink-0 items-center overflow-hidden border-b border-line bg-surface px-4"
    :class="props.collapsed && 'justify-center'"
  >
    <RouterLink
      :to="homeRoute"
      :aria-label="t('app.name')"
      class="focus-ring flex h-8 shrink-0 items-center overflow-hidden rounded-md"
      :class="props.collapsed ? 'w-8 justify-center' : 'w-full max-w-[160px]'"
      @click="props.mobile && emit('navigate')"
    >
      <AppLogo
        v-if="!props.collapsed"
        variant="full"
        :height="32"
        class-name="h-8 w-auto max-w-[160px] object-contain"
        eager
      />
      <AppLogo v-else variant="icon" :height="32" class-name="size-8 object-contain" eager />
    </RouterLink>

    <button
      v-if="props.mobile"
      type="button"
      class="btn-icon ms-auto size-11 shrink-0"
      :aria-label="t('common.close')"
      @click="emit('close')"
    >
      <X class="size-4" aria-hidden="true" />
    </button>
    <button
      v-else-if="!props.collapsed"
      type="button"
      class="btn-icon ms-auto size-8 shrink-0"
      :aria-label="t('nav.collapseSidebar')"
      :title="t('nav.collapseSidebar')"
      @click="emit('toggleCollapse')"
    >
      <PanelRight class="size-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
    </button>
  </header>
</template>
