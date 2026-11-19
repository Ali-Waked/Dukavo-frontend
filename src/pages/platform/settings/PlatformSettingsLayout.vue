<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import {
  Activity,
  BookOpen,
  CreditCard,
  Database,
  FileText,
  Globe,
  HardDrive,
  HeartPulse,
  HelpCircle,
  History,
  KeyRound,
  LayoutDashboard,
  Link,
  Mail,
  MessageCircle,
  Send,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  ToggleLeft,
  Wrench,
  type LucideIcon,
} from '@/components/icons'
import SettingsSearch from '@/components/platform/settings/SettingsSearch.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import type { SelectOptionGroup } from '@/components/ui/selectTypes'
import { useI18n } from '@/i18n'
import {
  isSettingsItemActive,
  visibleSettingsGroups,
  type SettingsNavItem,
} from '@/lib/platformSettingsNavigation'
import { useSettingsStore } from '@/stores/settingsStore'

/**
 * Shell for the Platform Settings Center.
 *
 * The rail is grouped by operator intent (identity, messaging, storage,
 * integrations, access, business, content, mobile, operations) rather than by
 * the registry's storage categories. A section the caller cannot read is not
 * drawn; every visible door opens a real route the server will also authorise.
 *
 * Search is global: it reads the same catalogue as the forms and links straight
 * to the owning field.
 */

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const store = useSettingsStore()

const icons: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  general: SlidersHorizontal,
  branding: Settings,
  localization: Globe,
  email: Mail,
  firebase: Activity,
  realtime: Activity,
  storage: HardDrive,
  'storage-providers': HardDrive,
  ai: Sparkles,
  payments: CreditCard,
  whatsapp: MessageCircle,
  google: Link,
  providers: Database,
  security: ShieldCheck,
  maintenance: Wrench,
  features: ToggleLeft,
  'pricing-plans': CreditCard,
  'payment-catalogue': CreditCard,
  'email-templates': FileText,
  'notification-campaigns': Send,
  faq: HelpCircle,
  'content-pages': BookOpen,
  'app-downloads': Smartphone,
  health: HeartPulse,
  history: History,
  'infrastructure-health': HeartPulse,
  database: Database,
}

const visibleGroups = computed(() => visibleSettingsGroups(store.permissions))

/** The mobile selector keeps the desktop groups but hides fragment-only duplicates. */
const mobileGroups = computed<SelectOptionGroup[]>(() => {
  const seen = new Set<string>()
  return visibleGroups.value
    .map((group) => {
      const options = group.items
        .filter((item) => !item.to.includes('#') && !seen.has(item.to))
        .map((item) => {
          seen.add(item.to)
          return { value: item.to, label: t(item.labelKey), icon: iconFor(item) }
        })
      return { label: t(group.labelKey), options }
    })
    .filter((group) => group.options.length > 0)
})

const currentMobileValue = computed(() => {
  const seen = new Set<string>()

  for (const group of visibleGroups.value) {
    for (const item of group.items) {
      if (item.to.includes('#') || seen.has(item.to)) {
        continue
      }
      seen.add(item.to)
      if (isSettingsItemActive(item, route.path)) {
        return item.to
      }
    }
  }

  return route.path
})

function iconFor(item: SettingsNavItem): LucideIcon {
  return icons[item.key] ?? Settings
}

function setMobileDestination(value: string): void {
  if (value) {
    void router.push(value)
  }
}

onMounted(() => {
  void store.load()
})
</script>

<template>
  <div class="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
    <!-- Section rail: vertical on desktop, search + selector on mobile. -->
    <aside class="lg:sticky lg:top-6 lg:w-64 lg:shrink-0">
      <div class="mb-3 hidden items-center gap-2 px-2 lg:flex">
        <KeyRound class="size-4 text-brand-600" aria-hidden="true" />
        <div>
          <p class="text-sm font-semibold text-ink">{{ t('platformSettings.title') }}</p>
          <p class="text-caption text-muted">{{ t('platformSettings.navHint') }}</p>
        </div>
      </div>

      <div class="mb-3">
        <SettingsSearch />
      </div>

      <!-- Mobile: the shared listbox keeps every section reachable without a drawer. -->
      <div class="lg:hidden">
        <BaseSelect
          :model-value="currentMobileValue"
          :groups="mobileGroups"
          :aria-label="t('platformSettings.sectionNav')"
          @update:model-value="setMobileDestination"
        />
      </div>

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
                  isSettingsItemActive(item, route.path)
                    ? 'bg-brand-soft text-brand-ink'
                    : 'text-muted hover:bg-surface-2 hover:text-ink'
                "
                :aria-current="isSettingsItemActive(item, route.path) ? 'page' : undefined"
              >
                <component :is="iconFor(item)" class="size-4 shrink-0" aria-hidden="true" />
                <span class="truncate">{{ t(item.labelKey) }}</span>
                <span
                  v-if="item.specialist"
                  class="ms-auto size-1.5 shrink-0 rounded-full bg-line"
                  :aria-label="t('platformSettings.center.specialist')"
                  :title="t('platformSettings.center.specialist')"
                />
              </RouterLink>
              <ul
                v-if="item.key === 'providers' && isSettingsItemActive(item, route.path)"
                class="ms-4 mt-1 space-y-0.5 border-inline-start border-line ps-2"
              >
                <li>
                  <RouterLink
                    to="/platform/settings/infrastructure/email"
                    class="block rounded-md px-2 py-1.5 text-small transition-colors"
                    :class="
                      route.path === '/platform/settings/infrastructure/email'
                        ? 'bg-brand-soft font-medium text-brand-ink'
                        : 'text-subtle hover:bg-surface-2 hover:text-ink'
                    "
                  >
                    {{ t('pageTitle.infrastructure.email') }}
                  </RouterLink>
                </li>
                <li>
                  <RouterLink
                    to="/platform/settings/infrastructure/storage"
                    class="block rounded-md px-2 py-1.5 text-small transition-colors"
                    :class="
                      route.path === '/platform/settings/infrastructure/storage'
                        ? 'bg-brand-soft font-medium text-brand-ink'
                        : 'text-subtle hover:bg-surface-2 hover:text-ink'
                    "
                  >
                    {{ t('pageTitle.infrastructure.storage') }}
                  </RouterLink>
                </li>
                <li>
                  <RouterLink
                    to="/platform/settings/infrastructure/health"
                    class="block rounded-md px-2 py-1.5 text-small transition-colors"
                    :class="
                      route.path === '/platform/settings/infrastructure/health'
                        ? 'bg-brand-soft font-medium text-brand-ink'
                        : 'text-subtle hover:bg-surface-2 hover:text-ink'
                    "
                  >
                    {{ t('pageTitle.infrastructure.health') }}
                  </RouterLink>
                </li>
                <li>
                  <RouterLink
                    to="/platform/settings/infrastructure/history"
                    class="block rounded-md px-2 py-1.5 text-small transition-colors"
                    :class="
                      route.path === '/platform/settings/infrastructure/history'
                        ? 'bg-brand-soft font-medium text-brand-ink'
                        : 'text-subtle hover:bg-surface-2 hover:text-ink'
                    "
                  >
                    {{ t('pageTitle.infrastructure.history') }}
                  </RouterLink>
                </li>
              </ul>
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
