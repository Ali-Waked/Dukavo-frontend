<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useUiStore } from '@/stores/uiStore'
import { useI18n } from '@/i18n'
import { ChevronDown, LayoutDashboard, LogOut, Menu, Moon, Search, Settings, Sparkles, Sun, UserCog } from '@/components/icons'
import { isAssistantPath } from '@/lib/assistantContext'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import NotificationBell from '@/components/notifications/NotificationBell.vue'
import UserAvatar from '@/components/ui/UserAvatar.vue'
import { useNotificationStore } from '@/stores/notificationStore'
import { useSearchStore } from '@/stores/searchStore'
import { useDashboardRoute } from '@/composables/useDashboardRoute'
import { usePageTitle } from '@/composables/usePageTitle'

const auth = useAuthStore()
const ui = useUiStore()
const notifications = useNotificationStore()
const search = useSearchStore()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const { title: pageTitle, breadcrumb } = usePageTitle(route)

const dashboardRoute = useDashboardRoute()

/**
 * "Ask about this page" is a shortcut, not a second assistant. It opens the
 * one assistant page and carries the current path as a hint; the page itself
 * decides whether that hint is honest enough to send.
 */
const onAssistantPage = computed(() => isAssistantPath(route.path))
const assistantLink = computed(() => ({
  path: auth.isPlatformMode ? '/platform/assistant' : '/ai/assistant',
  query: { from: route.fullPath },
}))

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const searchShortcut = isMac ? '⌘ K' : 'Ctrl K'

function openSearch(): void {
  search.openPalette(auth.isPlatformMode ? 'platform' : 'tenant')
}

const accountMenuLabel = computed(() =>
  auth.user?.name ? `${t('nav.accountMenu')}: ${auth.user.name}` : t('nav.accountMenu'),
)

async function handleLogout(): Promise<void> {
  try {
    await auth.logout()
  } finally {
    // Drop user-specific state so a following session on the same device can
    // never read the previous account's notifications, then leave the shell.
    notifications.reset()
    await router.push({ name: 'auth.login' })
  }
}
</script>

<template>
  <header class="sticky inset-x-0 top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur md:px-6">
    <button
      type="button"
      class="btn-icon lg:hidden"
      :aria-label="t('nav.openMenu') ?? 'Open menu'"
      @click="ui.setMobileNavOpen(true)"
    >
      <Menu class="size-5" />
    </button>

    <div class="min-w-0">
      <RouterLink
        v-if="breadcrumb"
        :to="breadcrumb.parentPath"
        class="block truncate text-xs text-muted transition hover:text-ink"
      >
        {{ breadcrumb.label }}
      </RouterLink>
      <h1 class="truncate text-lead font-semibold text-ink">{{ pageTitle }}</h1>
    </div>

    <div class="mx-auto" />

    <div class="flex items-center gap-1.5">
      <button
        type="button"
        class="hidden h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-small text-muted transition hover:border-line-strong hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:inline-flex"
        :aria-label="t('search.open')"
        @click="openSearch"
      >
        <Search class="size-4" aria-hidden="true" />
        <span>{{ t('search.label') }}</span>
        <kbd class="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold">
          {{ searchShortcut }}
        </kbd>
      </button>

      <button
        type="button"
        class="btn-icon md:hidden"
        :aria-label="t('search.open')"
        @click="openSearch"
      >
        <Search class="size-5" aria-hidden="true" />
      </button>

      <RouterLink
        v-if="auth.can('ai.use') && !onAssistantPage"
        :to="assistantLink"
        class="hidden h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-small text-muted transition hover:border-line-strong hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:inline-flex"
        :aria-label="t('assistant.open')"
        :title="t('assistant.open')"
      >
        <Sparkles class="size-4" aria-hidden="true" />
        <span class="hidden xl:inline">{{ t('assistant.open') }}</span>
      </RouterLink>

      <RouterLink
        v-if="auth.can('ai.use') && !onAssistantPage"
        :to="assistantLink"
        class="btn-icon md:hidden"
        :aria-label="t('assistant.open')"
        :title="t('assistant.open')"
      >
        <Sparkles class="size-5" aria-hidden="true" />
      </RouterLink>

      <LanguageSwitcher />

      <NotificationBell />

      <button
        type="button"
        class="btn-icon"
        :title="ui.effectiveTheme === 'dark' ? t('theme.light') : t('theme.dark')"
        @click="ui.toggleTheme()"
      >
        <Sun v-if="ui.effectiveTheme === 'dark'" class="size-5" />
        <Moon v-else class="size-5" />
        <span class="sr-only">{{ t('theme.toggle') }}</span>
      </button>
    </div>

    <BaseDropdown align="end">
      <template #trigger="{ open }">
        <button
          type="button"
          class="flex items-center gap-2 rounded-lg px-1.5 py-1 text-start transition hover:bg-surface-2"
          aria-haspopup="menu"
          :aria-expanded="open"
          :aria-label="accountMenuLabel"
        >
          <UserAvatar :name="auth.user?.name" :src="auth.user?.avatar_url" size="sm" />
          <span class="hidden max-w-40 truncate text-sm font-medium text-ink sm:block">
            {{ auth.user?.name }}
          </span>
          <ChevronDown class="hidden size-4 shrink-0 text-muted sm:block" aria-hidden="true" />
        </button>
      </template>

      <template #default="{ close }">
        <div class="w-64 max-w-[calc(100vw-2rem)]">
          <div class="flex items-center gap-3 border-b border-line px-4 py-3" role="presentation">
            <UserAvatar :name="auth.user?.name" :src="auth.user?.avatar_url" size="md" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-ink" dir="auto">{{ auth.user?.name }}</p>
              <p class="truncate text-xs text-muted" dir="auto">{{ auth.user?.email }}</p>
            </div>
          </div>

          <div class="p-1.5" role="presentation">
            <RouterLink
              :to="dashboardRoute"
              role="menuitem"
              class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2"
              @click="close()"
            >
              <LayoutDashboard class="size-4 text-muted" aria-hidden="true" />
              {{ t('nav.dashboard') }}
            </RouterLink>

            <RouterLink
              to="/profile"
              role="menuitem"
              class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2"
              @click="close()"
            >
              <UserCog class="size-4 text-muted" aria-hidden="true" />
              {{ t('nav.profile') }}
            </RouterLink>

            <RouterLink
              to="/settings"
              role="menuitem"
              class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2"
              @click="close()"
            >
              <Settings class="size-4 text-muted" aria-hidden="true" />
              {{ t('nav.settings') }}
            </RouterLink>

            <button
              type="button"
              role="menuitem"
              class="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2"
              @click="close(); handleLogout()"
            >
              <LogOut class="size-4 text-muted" aria-hidden="true" />
              {{ t('common.signOut') }}
            </button>
          </div>
        </div>
      </template>
    </BaseDropdown>
  </header>
</template>
