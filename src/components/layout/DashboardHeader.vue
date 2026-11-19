<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationStore } from '@/stores/notificationStore'
import { useSearchStore } from '@/stores/searchStore'
import { useUiStore } from '@/stores/uiStore'
import { useI18n } from '@/i18n'
import {
  ChevronDown,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  UserCog,
} from '@/components/icons'
import { isAssistantPath } from '@/lib/assistantContext'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import HeaderOverflowMenu from './HeaderOverflowMenu.vue'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import NotificationBell from '@/components/notifications/NotificationBell.vue'
import UserAvatar from '@/components/ui/UserAvatar.vue'
import { useDashboardRoute } from '@/composables/useDashboardRoute'
import { usePageTitle } from '@/composables/usePageTitle'
import { useSidebar } from '@/composables/useSidebar'

/**
 * Dashboard chrome header.
 *
 * Below `lg` the bar carries only the menu trigger, the page title and three
 * end-aligned controls. Everything else moves into the account menu so the
 * hamburger can never be pushed off-screen.
 */
const auth = useAuthStore()
const notifications = useNotificationStore()
const search = useSearchStore()
const ui = useUiStore()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { isOpen, open: openSidebar } = useSidebar()

const menuButton = ref<HTMLButtonElement | null>(null)
const { title: pageTitle, breadcrumb } = usePageTitle(route)
const dashboardRoute = useDashboardRoute()

// Returning focus to the trigger is what makes a drawer feel modal rather than
// a panel that simply vanished.
watch(isOpen, (open, wasOpen) => {
  if (wasOpen && !open) void nextTick(() => menuButton.value?.focus())
})

const isDark = computed(() => ui.effectiveTheme === 'dark')
const uiThemeTitle = computed(() => (isDark.value ? t('theme.light') : t('theme.dark')))

function toggleTheme(): void {
  ui.toggleTheme()
}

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
    notifications.reset()
    await router.push({ name: 'auth.login' })
  }
}
</script>

<template>
  <header
    class="sticky inset-x-0 top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top,0px))] items-center gap-2 border-b border-line bg-surface/90 px-3 pt-[env(safe-area-inset-top,0px)] backdrop-blur sm:px-4 lg:h-16 lg:px-6 lg:pt-0"
  >
    <button
      ref="menuButton"
      type="button"
      class="btn-icon size-11 shrink-0 lg:hidden"
      :aria-label="t('nav.openMenu')"
      :aria-expanded="isOpen"
      aria-controls="mobile-sidebar-drawer"
      @click="openSidebar()"
    >
      <Menu class="size-5" aria-hidden="true" />
    </button>

    <div class="min-w-0 flex-1">
      <RouterLink
        v-if="breadcrumb"
        :to="breadcrumb.parentPath"
        class="block truncate text-xs text-muted transition hover:text-ink"
      >
        {{ breadcrumb.label }}
      </RouterLink>
      <h1 class="truncate text-sm font-semibold text-ink lg:text-lead lg:font-semibold">
        {{ pageTitle }}
      </h1>
    </div>

    <!-- End zone: exactly three controls on mobile; the rest are lg+ only. -->
    <div class="flex shrink-0 items-center gap-1 lg:gap-1.5">
      <button
        type="button"
        class="btn-icon hidden size-11 lg:inline-flex lg:h-9 lg:w-auto lg:items-center lg:gap-2 lg:rounded-lg lg:border lg:border-line lg:px-2.5 lg:text-small lg:text-muted lg:transition lg:hover:border-line-strong lg:hover:bg-surface-2 lg:hover:text-ink"
        :aria-label="t('search.open')"
        @click="openSearch"
      >
        <Search class="size-5 lg:size-4" aria-hidden="true" />
        <span class="hidden xl:inline">{{ t('search.label') }}</span>
        <kbd class="hidden rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold xl:inline">
          {{ searchShortcut }}
        </kbd>
      </button>

      <button
        type="button"
        class="btn-icon size-11 lg:hidden"
        :aria-label="t('search.open')"
        @click="openSearch"
      >
        <Search class="size-5" aria-hidden="true" />
      </button>

      <RouterLink
        v-if="auth.can('ai.use') && !onAssistantPage"
        :to="assistantLink"
        class="hidden h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-small text-muted transition hover:border-line-strong hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus lg:inline-flex"
        :aria-label="t('assistant.open')"
        :title="t('assistant.open')"
      >
        <Sparkles class="size-4" aria-hidden="true" />
        <span class="hidden xl:inline">{{ t('assistant.open') }}</span>
      </RouterLink>

      <div class="hidden lg:block">
        <LanguageSwitcher />
      </div>

      <div class="[&_button]:min-h-11 [&_button]:min-w-11 lg:[&_button]:min-h-9 lg:[&_button]:min-w-9">
        <NotificationBell />
      </div>

      <button
        type="button"
        class="btn-icon hidden size-11 lg:inline-flex lg:size-9"
        :title="uiThemeTitle"
        :aria-label="t('theme.toggle')"
        @click="toggleTheme"
      >
        <Sun v-if="isDark" class="size-5" aria-hidden="true" />
        <Moon v-else class="size-5" aria-hidden="true" />
      </button>

      <RouterLink
        to="/support"
        class="btn-icon hidden size-11 lg:inline-flex lg:size-9"
        :aria-label="t('support.title')"
        :title="t('support.title')"
      >
        <LifeBuoy class="size-5" aria-hidden="true" />
      </RouterLink>

      <BaseDropdown align="end">
        <template #trigger="{ open }">
          <button
            type="button"
            class="flex min-h-11 min-w-11 items-center gap-2 rounded-lg px-1.5 text-start transition hover:bg-surface-2 lg:min-h-9 lg:py-1"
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
          <div class="w-72 max-w-[calc(100vw-2rem)]">
            <HeaderOverflowMenu class="lg:hidden" @navigate="close()" />

            <div class="hidden items-center gap-3 border-b border-line px-4 py-3 lg:flex" role="presentation">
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
                class="flex min-h-11 items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2 lg:min-h-9"
                @click="close()"
              >
                <LayoutDashboard class="size-4 text-muted" aria-hidden="true" />
                {{ t('nav.dashboard') }}
              </RouterLink>

              <RouterLink
                to="/profile"
                role="menuitem"
                class="flex min-h-11 items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2 lg:min-h-9"
                @click="close()"
              >
                <UserCog class="size-4 text-muted" aria-hidden="true" />
                {{ t('nav.profile') }}
              </RouterLink>

              <RouterLink
                to="/settings"
                role="menuitem"
                class="flex min-h-11 items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2 lg:min-h-9"
                @click="close()"
              >
                <Settings class="size-4 text-muted" aria-hidden="true" />
                {{ t('nav.settings') }}
              </RouterLink>

              <button
                type="button"
                role="menuitem"
                class="flex min-h-11 w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2 lg:min-h-9"
                @click="close(); handleLogout()"
              >
                <LogOut class="size-4 text-muted" aria-hidden="true" />
                {{ t('common.signOut') }}
              </button>
            </div>
          </div>
        </template>
      </BaseDropdown>
    </div>
  </header>
</template>
