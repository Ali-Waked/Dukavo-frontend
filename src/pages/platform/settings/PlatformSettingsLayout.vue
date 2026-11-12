<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import {
  Activity,
  CreditCard,
  Database,
  Globe,
  HardDrive,
  HeartPulse,
  History,
  KeyRound,
  LayoutDashboard,
  Mail,
  MessageCircle,
  Settings,
  ShieldCheck,
  Sparkles,
  ToggleLeft,
  Wrench,
  type LucideIcon,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import type { MessageKey } from '@/i18n'
import { useSettingsStore } from '@/stores/settingsStore'
import type { SettingsPermissions } from '@/types/settings'

/**
 * Shell for platform configuration.
 *
 * One destination with several facets, grouped by what the operator is doing:
 * identity and formats, integrations, platform controls, then the operational
 * record. The facet list is filtered with the permissions the API returned, so
 * a security-only operator sees the security and maintenance pages without
 * being offered a door that will refuse them.
 */

interface SectionLink {
  key: string
  labelKey: MessageKey
  to: string
  icon: LucideIcon
  visible: (permissions: SettingsPermissions) => boolean
  end?: boolean
}

interface SectionGroup {
  key: string
  labelKey: MessageKey
  items: SectionLink[]
}

const { t } = useI18n()
const route = useRoute()
const store = useSettingsStore()

const canView = (permissions: SettingsPermissions): boolean => permissions.view
const canSecurity = (permissions: SettingsPermissions): boolean => permissions.security
const canFeatures = (permissions: SettingsPermissions): boolean => permissions.features

const groups: SectionGroup[] = [
  {
    key: 'identity',
    labelKey: 'platformSettings.group.identity',
    items: [
      {
        key: 'overview',
        labelKey: 'platformSettings.sections.overview',
        to: '/platform/settings',
        icon: LayoutDashboard,
        end: true,
        visible: (permissions) => canView(permissions) || canSecurity(permissions) || canFeatures(permissions),
      },
      {
        key: 'general',
        labelKey: 'platformSettings.sections.general',
        to: '/platform/settings/general',
        icon: Settings,
        visible: canView,
      },
      {
        key: 'localization',
        labelKey: 'platformSettings.sections.localization',
        to: '/platform/settings/localization',
        icon: Globe,
        visible: canView,
      },
    ],
  },
  {
    key: 'integrations',
    labelKey: 'platformSettings.group.integrations',
    items: [
      {
        key: 'ai',
        labelKey: 'platformSettings.sections.ai',
        to: '/platform/settings/ai',
        icon: Sparkles,
        visible: canView,
      },
      {
        key: 'payments',
        labelKey: 'platformSettings.sections.payments',
        to: '/platform/settings/payments',
        icon: CreditCard,
        visible: canView,
      },
      {
        key: 'whatsapp',
        labelKey: 'platformSettings.sections.whatsapp',
        to: '/platform/settings/whatsapp',
        icon: MessageCircle,
        visible: canView,
      },
      {
        key: 'email',
        labelKey: 'platformSettings.sections.email',
        to: '/platform/settings/email',
        icon: Mail,
        visible: canView,
      },
      {
        key: 'storage',
        labelKey: 'platformSettings.sections.storage',
        to: '/platform/settings/storage',
        icon: HardDrive,
        visible: canView,
      },
    ],
  },
  {
    key: 'controls',
    labelKey: 'platformSettings.group.controls',
    items: [
      {
        key: 'security',
        labelKey: 'platformSettings.sections.security',
        to: '/platform/settings/security',
        icon: ShieldCheck,
        visible: canSecurity,
      },
      {
        key: 'features',
        labelKey: 'platformSettings.sections.features',
        to: '/platform/settings/features',
        icon: ToggleLeft,
        visible: canFeatures,
      },
      {
        key: 'maintenance',
        labelKey: 'platformSettings.sections.maintenance',
        to: '/platform/settings/maintenance',
        icon: Wrench,
        visible: canSecurity,
      },
    ],
  },
  {
    key: 'operations',
    labelKey: 'platformSettings.group.operations',
    items: [
      {
        key: 'health',
        labelKey: 'platformSettings.sections.health',
        to: '/platform/settings/health',
        icon: HeartPulse,
        visible: canView,
      },
      {
        key: 'history',
        labelKey: 'platformSettings.sections.history',
        to: '/platform/settings/history',
        icon: History,
        visible: canView,
      },
      {
        key: 'infrastructure',
        labelKey: 'platformSettings.sections.infrastructure',
        to: '/platform/settings/infrastructure',
        icon: Database,
        visible: canView,
      },
    ],
  },
]

const visibleGroups = computed(() =>
  groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.visible(store.permissions)),
    }))
    .filter((group) => group.items.length > 0),
)

function isActive(item: SectionLink): boolean {
  if (item.end) {
    return route.path === item.to
  }

  return route.path === item.to || route.path.startsWith(`${item.to}/`)
}

onMounted(() => {
  void store.load()
})
</script>

<template>
  <div class="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
    <!-- Section rail: vertical on desktop, horizontal scroller on mobile. -->
    <aside class="lg:sticky lg:top-6 lg:w-60 lg:shrink-0">
      <div class="mb-3 hidden items-center gap-2 px-2 lg:flex">
        <KeyRound class="size-4 text-brand-600" aria-hidden="true" />
        <div>
          <p class="text-sm font-semibold text-ink">{{ t('platformSettings.title') }}</p>
          <p class="text-caption text-muted">{{ t('platformSettings.navHint') }}</p>
        </div>
      </div>

      <!-- Mobile: a native select keeps twelve sections reachable without a drawer. -->
      <label class="block lg:hidden">
        <span class="sr-only">{{ t('platformSettings.sectionNav') }}</span>
        <select
          class="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-ink focus-ring"
          :value="route.path"
          @change="
            (event) => $router.push((event.target as HTMLSelectElement).value)
          "
        >
          <optgroup v-for="group in visibleGroups" :key="group.key" :label="t(group.labelKey)">
            <option v-for="item in group.items" :key="item.key" :value="item.to">
              {{ t(item.labelKey) }}
            </option>
          </optgroup>
        </select>
      </label>

      <nav class="hidden lg:block" :aria-label="t('platformSettings.sectionNav')">
        <div v-for="group in visibleGroups" :key="group.key" class="mb-5 last:mb-0">
          <p class="px-2 text-caption font-semibold tracking-wider text-subtle uppercase">
            {{ t(group.labelKey) }}
          </p>
          <ul class="mt-1 space-y-0.5">
            <li v-for="item in group.items" :key="item.key">
              <RouterLink
                :to="item.to"
                class="group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors"
                :class="
                  isActive(item)
                    ? 'bg-brand-soft text-brand-ink'
                    : 'text-muted hover:bg-surface-2 hover:text-ink'
                "
                :aria-current="isActive(item) ? 'page' : undefined"
              >
                <component :is="item.icon" class="size-4 shrink-0" aria-hidden="true" />
                <span class="truncate">{{ t(item.labelKey) }}</span>
              </RouterLink>
            </li>
          </ul>
        </div>
      </nav>

      <div class="mt-4 hidden rounded-lg border border-line bg-surface-2 p-3 lg:block">
        <p class="flex items-center gap-1.5 text-caption font-medium text-ink">
          <Activity class="size-3.5 text-muted" aria-hidden="true" />
          {{ t('platformSettings.footerTitle') }}
        </p>
        <p class="mt-1 text-caption text-muted">{{ t('platformSettings.footerBody') }}</p>
      </div>
    </aside>

    <div class="min-w-0 flex-1">
      <RouterView v-slot="{ Component }">
        <Transition name="fade" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </div>
  </div>
</template>
