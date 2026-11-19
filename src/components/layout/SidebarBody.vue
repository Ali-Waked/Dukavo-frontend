<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { PLATFORM_WORKSPACE, useAuthStore } from '@/stores/authStore'
import { useI18n } from '@/i18n'
import {
  isNavBranchActive,
  isNavItemActive,
  SETTINGS_NAV_ITEM,
  visibleNavGroups,
  type NavGroup,
  type NavItem,
} from '@/constants/navigation'
import { ChevronDown, Layers, LogOut, PanelRight, Settings } from '@/components/icons'
import type { SelectOption } from '@/components/ui/selectTypes'
import SidebarBrand from './SidebarBrand.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'

/**
 * The sidebar frame shared by the desktop rail and the mobile drawer.
 *
 * Hybrid expansion policy:
 *  - Desktop shows every group open, so the full information scent is visible;
 *    a group can still be collapsed manually and the choice survives navigation.
 *  - The mobile drawer is a compact accordion: only the group owning the active
 *    route is open, and opening another group closes the previous one.
 *  - The collapsed rail stays a flat icon list with tooltips.
 *
 * Permissions are filtered in `visibleNavGroups`, so every link drawn here
 * points at a route the caller may actually open.
 */
const props = defineProps<{
  collapsed?: boolean
  /** The mobile drawer never offers desktop-collapse controls. */
  mobile?: boolean
}>()

const emit = defineEmits<{
  navigate: []
  logout: []
  tenant: [slug: string]
  toggleCollapse: []
  close: []
}>()

const auth = useAuthStore()
const { t } = useI18n()
const route = useRoute()

const groups = computed(() => visibleNavGroups(auth.isPlatformMode, auth.can))
const expanded = ref<Record<string, boolean>>({})
const expandedGroups = ref<Record<string, boolean>>({})

function groupOwnsRoute(group: NavGroup, path: string): boolean {
  return group.items.some((item) => isNavBranchActive(item, path))
}

/** (Re)build the group state when the active context or surface changes. */
watch(
  [groups, () => props.mobile],
  ([next]) => {
    const state: Record<string, boolean> = {}
    for (const group of next) {
      state[group.key] = !props.mobile ? true : groupOwnsRoute(group, route.path)
    }
    expandedGroups.value = state
  },
  { immediate: true },
)

/** Navigation expands the destination group (and any active branch). */
watch(
  () => route.path,
  (path) => {
    for (const group of groups.value) {
      if (!groupOwnsRoute(group, path)) continue

      expandedGroups.value[group.key] = true
      if (props.mobile) {
        // One group at a time keeps the drawer short on small screens.
        for (const other of groups.value) {
          if (other.key !== group.key) expandedGroups.value[other.key] = false
        }
      }
    }

    for (const group of groups.value) {
      for (const item of group.items) {
        if (item.children?.some((child) => isNavBranchActive(child, path))) {
          expanded.value[item.key] = true
        }
      }
    }
  },
  { immediate: true },
)

const isActive = (item: NavItem): boolean => isNavItemActive(item, route.path)
const isBranchActive = (item: NavItem): boolean => isNavBranchActive(item, route.path)

function toggleItem(item: NavItem): void {
  expanded.value[item.key] = !expanded.value[item.key]
}

function toggleGroup(group: NavGroup): void {
  const willOpen = !expandedGroups.value[group.key]
  if (props.mobile && willOpen) {
    for (const other of groups.value) expandedGroups.value[other.key] = false
  }
  expandedGroups.value[group.key] = willOpen
}

const showSettings = computed(() => !SETTINGS_NAV_ITEM.permission || auth.can(SETTINGS_NAV_ITEM.permission))
const showTenantSwitch = computed(
  // A platform operator needs the switcher even with a single membership so
  // they can step back out to the platform context.
  () => !props.collapsed && (auth.tenants.length > 1 || auth.isPlatformUser),
)

const environment = import.meta.env.MODE ?? ''
const showEnvironment = computed(() => auth.isPlatformMode && environment !== 'production' && environment !== '')

const workspaceOptions = computed<SelectOption[]>(() => [
  ...(auth.isPlatformUser
    ? [{ value: PLATFORM_WORKSPACE, label: t('nav.platformMode'), icon: Layers }]
    : []),
  ...auth.tenants.map((membership) => ({ value: membership.slug, label: membership.name })),
])
const workspaceValue = computed(() => auth.activeTenant?.slug ?? PLATFORM_WORKSPACE)
</script>

<template>
  <div class="flex h-full flex-col">
    <!-- Brand: a fixed 64px header that never pushes the switcher down. -->
    <SidebarBrand
      :collapsed="collapsed"
      :mobile="mobile"
      @navigate="emit('navigate')"
      @close="emit('close')"
      @toggle-collapse="emit('toggleCollapse')"
    />

    <!-- The non-production marker still has a home outside the fixed brand header. -->
    <div v-if="showEnvironment && !collapsed" class="mx-3 mt-3 shrink-0">
      <span
        class="inline-flex items-center rounded-md border border-brand-soft-border bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-ink"
      >
        {{ t('nav.environment', { value: environment }) }}
      </span>
    </div>

    <!-- The collapsed rail has no room for a header control; expand from here. -->
    <div v-if="collapsed && !mobile" class="shrink-0 px-3 pt-3">
      <button
        type="button"
        class="side-link w-full justify-center"
        :aria-label="t('nav.expandSidebar')"
        :title="t('nav.expandSidebar')"
        @click="emit('toggleCollapse')"
      >
        <PanelRight class="size-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
      </button>
    </div>

    <!-- Workspace switch -->
    <div v-if="showTenantSwitch" class="mx-3 mt-3 shrink-0">
      <BaseSelect
        :model-value="workspaceValue"
        :options="workspaceOptions"
        :aria-label="t('app.workspace')"
        @update:model-value="(value) => emit('tenant', value)"
      />
    </div>

    <!-- Navigation -->
    <nav class="scrollbar-thin flex-1 overflow-y-auto px-3 py-3" :aria-label="t('nav.section')">
      <div
        v-for="(group, groupIndex) in groups"
        :key="group.key"
        class="nav-group"
        :class="{ 'nav-group--divided': groupIndex > 0 && !collapsed }"
      >
        <!-- The rail keeps a flat icon list; only the expanded rail is grouped. -->
        <div v-if="collapsed && groupIndex > 0" class="mx-auto my-2 h-px w-6 bg-line" aria-hidden="true" />
        <button
          v-if="!collapsed"
          type="button"
          class="nav-group__toggle"
          :aria-expanded="!!expandedGroups[group.key]"
          :aria-controls="`nav-group-${group.key}`"
          @click="toggleGroup(group)"
        >
          <span
            class="side-group-label !px-0 !py-0"
            :class="groupOwnsRoute(group, route.path) && '!text-brand-ink'"
          >
            {{ t(group.labelKey) }}
          </span>
          <ChevronDown
            class="size-3.5 shrink-0 text-subtle transition-transform duration-150 motion-reduce:transition-none"
            :class="{ 'rotate-180': expandedGroups[group.key] }"
            aria-hidden="true"
          />
        </button>
        <div
          :id="`nav-group-${group.key}`"
          class="nav-expand"
          :class="{ 'is-open': collapsed || expandedGroups[group.key] }"
        >
          <div>
            <ul class="nav-group__list">
              <li v-for="item in group.items" :key="item.key">
                <!-- Collapsed rail: one icon, one tooltip, one clear active edge. -->
                <div v-if="collapsed" class="group/row relative">
                  <RouterLink
                    :to="item.to"
                    class="side-link justify-center !px-0"
                    :class="{ active: isBranchActive(item) }"
                    :aria-label="t(item.labelKey)"
                    :aria-current="isActive(item) ? 'page' : undefined"
                    @click="emit('navigate')"
                  >
                    <component :is="item.icon" class="size-[18px] shrink-0" aria-hidden="true" />
                  </RouterLink>
                  <span class="nav-tooltip" aria-hidden="true">{{ t(item.labelKey) }}</span>
                </div>

                <!-- Expanded: a parent toggles its nested section. -->
                <template v-else-if="item.children?.length">
                  <button
                    type="button"
                    class="side-link w-full"
                    :class="{ active: isBranchActive(item) }"
                    :aria-expanded="!!expanded[item.key]"
                    :aria-controls="`submenu-${item.key}`"
                    :aria-current="isActive(item) && !expanded[item.key] ? 'page' : undefined"
                    @click="toggleItem(item)"
                  >
                    <component :is="item.icon" class="size-[18px] shrink-0" aria-hidden="true" />
                    <span class="min-w-0 flex-1 truncate text-start">{{ t(item.labelKey) }}</span>
                    <ChevronDown
                      class="size-4 shrink-0 text-muted transition-transform duration-150 motion-reduce:transition-none"
                      :class="{ 'rotate-180': expanded[item.key] }"
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    :id="`submenu-${item.key}`"
                    class="nav-expand"
                    :class="{ 'is-open': expanded[item.key] }"
                  >
                    <div>
                      <ul class="nav-group__list nav-group__list--nested">
                        <li v-for="child in item.children" :key="child.key">
                          <RouterLink
                            :to="child.to"
                            class="side-link !py-1.5 text-small"
                            :class="{ active: isActive(child) }"
                            :aria-current="isActive(child) ? 'page' : undefined"
                            @click="emit('navigate')"
                          >
                            <component :is="child.icon" class="size-4 shrink-0" aria-hidden="true" />
                            <span class="min-w-0 truncate">{{ t(child.labelKey) }}</span>
                          </RouterLink>
                        </li>
                      </ul>
                    </div>
                  </div>
                </template>

                <!-- Expanded: a plain route link. -->
                <RouterLink
                  v-else
                  :to="item.to"
                  class="side-link"
                  :class="{ active: isActive(item) }"
                  :aria-current="isActive(item) ? 'page' : undefined"
                  @click="emit('navigate')"
                >
                  <component :is="item.icon" class="size-[18px] shrink-0" aria-hidden="true" />
                  <span class="min-w-0 truncate">{{ t(item.labelKey) }}</span>
                </RouterLink>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </nav>

    <!-- Utilities: settings, then a deliberately separated sign-out. -->
    <div class="shrink-0 border-t border-line p-3">
      <div v-if="showSettings" class="group/row relative">
        <RouterLink
          :to="SETTINGS_NAV_ITEM.to"
          class="side-link"
          :class="[collapsed && 'justify-center !px-0', { active: isActive(SETTINGS_NAV_ITEM) }]"
          :aria-label="collapsed ? t(SETTINGS_NAV_ITEM.labelKey) : undefined"
          :aria-current="isActive(SETTINGS_NAV_ITEM) ? 'page' : undefined"
          @click="emit('navigate')"
        >
          <Settings class="size-[18px] shrink-0" aria-hidden="true" />
          <span v-if="!collapsed" class="min-w-0 truncate">{{ t(SETTINGS_NAV_ITEM.labelKey) }}</span>
        </RouterLink>
        <span v-if="collapsed" class="nav-tooltip" aria-hidden="true">{{ t(SETTINGS_NAV_ITEM.labelKey) }}</span>
      </div>

      <div class="group/row relative mt-2 border-t border-line pt-2">
        <button
          type="button"
          class="side-link w-full hover:text-danger-ink"
          :class="collapsed && 'justify-center !px-0'"
          :aria-label="collapsed ? t('common.signOut') : undefined"
          @click="emit('logout')"
        >
          <LogOut class="size-[18px] shrink-0" aria-hidden="true" />
          <span v-if="!collapsed" class="min-w-0 truncate">{{ t('common.signOut') }}</span>
        </button>
        <span v-if="collapsed" class="nav-tooltip" aria-hidden="true">{{ t('common.signOut') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nav-group--divided {
  border-top: 1px solid var(--border-line);
  margin-top: 0.75rem;
  padding-top: 0.75rem;
}

.nav-group__toggle {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 2rem;
  border-radius: var(--radius-md);
  text-align: start;
  transition: background-color var(--duration-fast) var(--ease-standard);
}

.nav-group__toggle:hover {
  background-color: var(--bg-surface-2);
}

.nav-group__toggle:focus-visible {
  outline: 2px solid var(--border-focus);
  outline-offset: -2px;
}

.nav-group__list {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  padding-top: 0.25rem;
}

.nav-group__list--nested {
  margin-inline-start: 1rem;
  padding-inline-start: 0.5rem;
  border-inline-start: 1px solid var(--border-line);
}

.nav-tooltip {
  position: absolute;
  inset-inline-end: calc(100% + 0.5rem);
  top: 50%;
  z-index: 75;
  transform: translateY(-50%);
  max-width: 14rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border: 1px solid var(--border-line);
  border-radius: var(--radius-md);
  background-color: var(--bg-surface);
  padding: 0.375rem 0.625rem;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--text-ink);
  box-shadow: var(--elev-lg);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--duration-fast) var(--ease-standard);
}

.group\/row:hover .nav-tooltip,
.group\/row:focus-within .nav-tooltip {
  opacity: 1;
}
</style>
