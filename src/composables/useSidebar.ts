import { computed } from 'vue'
import { useUiStore } from '@/stores/uiStore'

/**
 * Shared state for the mobile navigation drawer.
 *
 * The persisted/open flag still lives in the UI store; this composable is the
 * one vocabulary the header and the layout use to talk about it, so neither of
 * them owns a second copy of the state.
 */
export function useSidebar() {
  const ui = useUiStore()

  const isOpen = computed(() => ui.mobileNavOpen)

  function open(): void {
    ui.setMobileNavOpen(true)
  }

  function close(): void {
    ui.setMobileNavOpen(false)
  }

  function toggle(): void {
    ui.setMobileNavOpen(!ui.mobileNavOpen)
  }

  return { isOpen, open, close, toggle }
}
