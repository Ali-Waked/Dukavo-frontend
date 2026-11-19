<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Globe, LifeBuoy, Moon, Sparkles, Sun } from '@/components/icons'
import { useI18n } from '@/i18n'
import { LANGUAGES } from '@/i18n/languages'
import { isAssistantPath } from '@/lib/assistantContext'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'

/**
 * The mobile-only half of the account menu.
 *
 * Controls that would crowd a 56px bar (language, theme, assistant, help) live
 * here as full-height menu rows; the desktop header keeps them inline.
 */
const emit = defineEmits<{ navigate: [] }>()

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()
const { locale, setLocale, t } = useI18n()

const showAssistant = computed(() => auth.can('ai.use') && !isAssistantPath(route.path))
const assistantLink = computed(() => ({
  path: auth.isPlatformMode ? '/platform/assistant' : '/ai/assistant',
  query: { from: route.fullPath },
}))

const menuItemClass =
  'flex min-h-11 w-full items-center gap-3 rounded-md px-2.5 py-2 text-start text-sm text-ink transition hover:bg-surface-2'
</script>

<template>
  <div class="lg:hidden">
    <div class="border-b border-line px-2 pb-2">
      <p class="flex items-center gap-2 px-0.5 py-2 text-caption font-semibold uppercase tracking-wide text-muted">
        <Globe class="size-4" aria-hidden="true" />
        {{ t('language.toggle') }}
      </p>
      <div class="flex gap-2">
        <button
          v-for="language in LANGUAGES"
          :key="language.code"
          type="button"
          role="menuitemradio"
          :aria-checked="locale === language.code"
          class="min-h-11 flex-1 rounded-md border px-2 text-sm font-medium transition"
          :class="
            locale === language.code
              ? 'border-brand-700 bg-brand-soft text-brand-ink'
              : 'border-line text-muted hover:bg-surface-2 hover:text-ink'
          "
          @click="setLocale(language.code)"
        >
          {{ language.label }}
        </button>
      </div>
    </div>

    <div class="p-1.5">
      <button type="button" role="menuitem" :class="menuItemClass" @click="ui.toggleTheme()">
        <Sun v-if="ui.effectiveTheme === 'dark'" class="size-4 shrink-0 text-muted" aria-hidden="true" />
        <Moon v-else class="size-4 shrink-0 text-muted" aria-hidden="true" />
        <span class="min-w-0 flex-1">{{ t('theme.toggle') }}</span>
        <span class="text-caption text-muted">
          {{ ui.effectiveTheme === 'dark' ? t('theme.dark') : t('theme.light') }}
        </span>
      </button>

      <RouterLink
        v-if="showAssistant"
        :to="assistantLink"
        role="menuitem"
        :class="menuItemClass"
        @click="emit('navigate')"
      >
        <Sparkles class="size-4 shrink-0 text-muted" aria-hidden="true" />
        <span class="min-w-0 flex-1">{{ t('assistant.open') }}</span>
      </RouterLink>

      <RouterLink to="/support" role="menuitem" :class="menuItemClass" @click="emit('navigate')">
        <LifeBuoy class="size-4 shrink-0 text-muted" aria-hidden="true" />
        <span class="min-w-0 flex-1">{{ t('support.title') }}</span>
      </RouterLink>
    </div>
  </div>
</template>
