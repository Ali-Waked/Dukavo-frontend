<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { PLATFORM_WORKSPACE, useAuthStore } from '@/stores/authStore'
import { useTenantSwitcher } from '@/composables/useTenantSwitcher'
import { useSidebar } from '@/composables/useSidebar'
import { useUiStore } from '@/stores/uiStore'
import SidebarBody from './SidebarBody.vue'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const route = useRoute()
const { dir, t } = useI18n()
const { switchToWorkspace, switchToPlatform } = useTenantSwitcher()
const { isOpen, close } = useSidebar()

const drawer = ref<HTMLElement | null>(null)
const touchStartX = ref<number | null>(null)

function handleTenantChange(slug: string): Promise<void> {
  return slug === PLATFORM_WORKSPACE ? switchToPlatform() : switchToWorkspace(slug)
}

async function handleLogout(): Promise<void> {
  await auth.logout()
  await router.push({ name: 'auth.login' })
}

function focusableElements(): HTMLElement[] {
  const selector = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
  const nodes = drawer.value?.querySelectorAll<HTMLElement>(selector) ?? []

  return Array.from(nodes).filter((element) => !element.hasAttribute('aria-hidden') && element.offsetParent !== null)
}

function onDrawerKeydown(event: KeyboardEvent): void {
  if (!isOpen.value) return

  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }

  if (event.key !== 'Tab') return
  const items = focusableElements()
  if (items.length === 0) return

  const first = items[0]!
  const last = items[items.length - 1]!
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

watch(isOpen, (open) => {
  if (typeof document === 'undefined') return
  document.body.style.overflow = open ? 'hidden' : ''

  if (open) {
    document.addEventListener('keydown', onDrawerKeydown)
    void nextTick(() => focusableElements()[0]?.focus())
  } else {
    document.removeEventListener('keydown', onDrawerKeydown)
  }
})

// A route change closes the drawer even when navigation came from a deep link
// or the browser's back button rather than one of our own links.
watch(
  () => route.fullPath,
  () => {
    if (isOpen.value) close()
  },
)

function onTouchStart(event: TouchEvent): void {
  touchStartX.value = event.changedTouches[0]?.clientX ?? null
}

function onTouchEnd(event: TouchEvent): void {
  if (touchStartX.value === null) return
  const delta = (event.changedTouches[0]?.clientX ?? 0) - touchStartX.value
  touchStartX.value = null

  // Swiping toward the inline start dismisses: right in RTL, left in LTR.
  const towardStart = dir.value === 'rtl' ? delta > 60 : delta < -60
  if (towardStart) close()
}

const desktopQuery = '(min-width: 1024px)'
let desktopMedia: MediaQueryList | null = null

function onBreakpointChange(event: MediaQueryListEvent | MediaQueryList): void {
  if (event.matches && isOpen.value) close()
}

onMounted(() => {
  if (typeof window === 'undefined' || !window.matchMedia) return
  desktopMedia = window.matchMedia(desktopQuery)
  desktopMedia.addEventListener('change', onBreakpointChange)
  onBreakpointChange(desktopMedia)
})

onBeforeUnmount(() => {
  desktopMedia?.removeEventListener('change', onBreakpointChange)
  if (typeof document === 'undefined') return
  document.body.style.overflow = ''
  document.removeEventListener('keydown', onDrawerKeydown)
})
</script>

<template>
  <!-- Desktop rail -->
  <aside
    class="fixed inset-y-0 start-0 z-40 hidden flex-col border-e border-line bg-sidebar transition-[width] duration-200 lg:flex"
    :class="ui.sidebarCollapsed ? 'w-20' : 'w-72'"
  >
    <SidebarBody
      :collapsed="ui.sidebarCollapsed"
      @navigate="ui.setSidebarCollapsed(false)"
      @logout="handleLogout"
      @tenant="handleTenantChange"
      @toggle-collapse="ui.setSidebarCollapsed(!ui.sidebarCollapsed)"
      @close="close()"
    />
  </aside>

  <!-- Mobile drawer: off-canvas from the inline-start edge. -->
  <div
    class="fixed inset-0 z-50 lg:hidden"
    :class="isOpen ? '' : 'pointer-events-none'"
  >
    <Transition name="fade">
      <div v-if="isOpen" class="absolute inset-0 bg-ink/50 backdrop-blur-[2px]" @click="close()" />
    </Transition>

    <Transition
      enter-active-class="transition-transform duration-200 ease-out"
      leave-active-class="transition-transform duration-200 ease-in"
      enter-from-class="ltr:-translate-x-full rtl:translate-x-full"
      leave-to-class="ltr:-translate-x-full rtl:translate-x-full"
    >
      <aside
        v-if="isOpen"
        id="mobile-sidebar-drawer"
        ref="drawer"
        class="absolute inset-y-0 start-0 flex w-80 max-w-[85vw] flex-col border-e border-line bg-sidebar shadow-2xl"
        role="dialog"
        aria-modal="true"
        :aria-label="t('nav.section')"
        @touchstart.passive="onTouchStart"
        @touchend.passive="onTouchEnd"
      >
        <SidebarBody
          mobile
          :collapsed="false"
          @navigate="close()"
          @logout="handleLogout"
          @tenant="handleTenantChange"
          @close="close()"
        />
      </aside>
    </Transition>
  </div>
</template>
