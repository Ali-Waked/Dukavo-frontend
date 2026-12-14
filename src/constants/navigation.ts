import type { MessageKey } from '@/i18n'
import type { LucideIcon } from '@/components/icons'
import {
  Activity,
  ArrowLeftRight,
  Banknote,
  BarChart3,
  Bot,
  Boxes,
  CalendarDays,
  CircleDollarSign,
  CreditCard,
  Database,
  FileText,
  FolderTree,
  Globe,
  HelpCircle,
  Inbox,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Link,
  Mail,
  MessageSquare,
  Newspaper,
  Package,
  PackagePlus,
  Rocket,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Tags,
  TrendingDown,
  TrendingUp,
  Truck,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  Workflow,
} from '@/components/icons'

/**
 * Sidebar structure.
 *
 * There are two distinct interfaces here, not one menu with extra rows:
 *
 *  - `TENANT_NAV_GROUPS` is the merchant's operational workspace. Groups are
 *    named for what the merchant is trying to do ("Catalogue" covers products,
 *    categories and inventory because that is one task).
 *  - `PLATFORM_NAV_GROUPS` is Dukavo's own administration: tenants, marketing
 *    content and the lead inboxes. None of these carry a `tenant_id`, so they
 *    are meaningless inside a workspace and are never shown there.
 *
 * Which set renders is decided by the active context (see `isPlatformMode` on
 * the auth store), never by a permission that a super admin would always pass.
 * Each item may still carry a single permission slug; the sidebar filters on it
 * and the router guards on the same value, so a link never leads to a page that
 * will refuse to render. Platform items that manage a shared concern (users,
 * roles, audit) carry the same slug their route guard enforces, so a platform
 * team member sees only the sections they hold.
 */

export interface NavItem {
  key: string
  labelKey: MessageKey
  /** Route path; kept as a string so navigation can be tested without a router. */
  to: string
  icon: LucideIcon
  /** Permission required to see the item *and* to open the page. */
  permission?: string
  /** Any one of these grants also reveals the item (OR with `permission`). */
  anyPermission?: string[]
  /** Active only on an exact path match (used by the dashboard index). */
  end?: boolean
  /** Nested destinations, e.g. the Help Center section. `to` is the collapsed-mode target. */
  children?: NavItem[]
}

export interface NavGroup {
  key: string
  labelKey: MessageKey
  items: NavItem[]
}

export const TENANT_NAV_GROUPS: NavGroup[] = [
  {
    key: 'overview',
    labelKey: 'nav.overview',
    items: [
      {
        key: 'dashboard',
        labelKey: 'nav.dashboard',
        to: '/dashboard',
        icon: LayoutDashboard,
        permission: 'dashboard.view',
        end: true,
      },
      {
        key: 'setup',
        labelKey: 'nav.setup',
        to: '/setup',
        icon: Rocket,
        permission: 'settings.view',
      },
      {
        key: 'help-center',
        labelKey: 'nav.helpCenter',
        to: '/support',
        icon: LifeBuoy,
      },
    ],
  },
  {
    key: 'sales',
    labelKey: 'nav.sales',
    items: [
      {
        key: 'orders',
        labelKey: 'nav.orders',
        to: '/orders',
        icon: ShoppingCart,
        permission: 'orders.view',
      },
      {
        key: 'returns',
        labelKey: 'nav.returns',
        to: '/returns',
        icon: ArrowLeftRight,
        permission: 'returns.view',
      },
      {
        key: 'recovery',
        labelKey: 'nav.recovery',
        to: '/recovery',
        icon: TrendingDown,
        permission: 'recovery.view',
      },
    ],
  },
  {
    key: 'catalog',
    labelKey: 'nav.catalog',
    items: [
      {
        key: 'products',
        labelKey: 'nav.products',
        to: '/products',
        icon: Package,
        permission: 'products.view',
      },
      {
        key: 'bundles',
        labelKey: 'nav.bundles',
        to: '/bundles',
        icon: PackagePlus,
        permission: 'products.view',
      },
      {
        key: 'categories',
        labelKey: 'nav.categories',
        to: '/categories',
        icon: Tags,
        permission: 'categories.view',
      },
      {
        key: 'inventory',
        labelKey: 'nav.inventory',
        to: '/inventory',
        icon: Boxes,
        permission: 'inventory.view',
      },
      {
        key: 'data-imports',
        labelKey: 'nav.dataImports',
        to: '/data/imports',
        icon: FileText,
        permission: 'data_import.view',
      },
      {
        key: 'data-exports',
        labelKey: 'nav.dataExports',
        to: '/data/exports',
        icon: FileText,
        permission: 'data_export.view',
      },
    ],
  },
  {
    key: 'customers',
    labelKey: 'nav.customers',
    items: [
      {
        key: 'customers',
        labelKey: 'nav.customers',
        to: '/customers',
        icon: Users,
        permission: 'customers.view',
      },
      {
        key: 'conversations',
        labelKey: 'nav.conversations',
        to: '/conversations',
        icon: MessageSquare,
        permission: 'conversations.view',
      },
      {
        key: 'whatsapp',
        labelKey: 'nav.whatsapp',
        to: '/whatsapp',
        icon: Store,
        permission: 'whatsapp.view',
      },
    ],
  },
  {
    key: 'channels',
    labelKey: 'nav.channels',
    items: [
      {
        key: 'integrations',
        labelKey: 'nav.connect',
        to: '/connect',
        icon: Link,
        permission: 'integrations.view',
      },
      {
        key: 'connect-policy',
        labelKey: 'nav.connectPolicy',
        to: '/connect/policy',
        icon: ShieldCheck,
        permission: 'integrations.view',
      },
      {
        key: 'connect-usage',
        labelKey: 'nav.connectUsage',
        to: '/connect/usage',
        icon: BarChart3,
        permission: 'integrations.view',
      },
      {
        key: 'connect-quota',
        labelKey: 'nav.connectQuota',
        to: '/connect/quotas',
        icon: ShieldCheck,
        permission: 'integrations.view',
      },
      {
        key: 'calendar',
        labelKey: 'nav.calendar',
        to: '/connect/calendar',
        icon: CalendarDays,
        permission: 'integrations.view',
      },
    ],
  },
  {
    key: 'aiAutomation',
    labelKey: 'nav.aiAutomation',
    items: [
      {
        key: 'assistant',
        labelKey: 'nav.assistant',
        to: '/ai/assistant',
        icon: Bot,
        permission: 'ai.use',
      },
      {
        key: 'ai-approvals',
        labelKey: 'nav.aiApprovals',
        to: '/ai/approvals',
        icon: ShieldCheck,
        permission: 'ai.use',
      },
      {
        key: 'sales-approvals',
        labelKey: 'nav.salesApprovals',
        to: '/ai/sales/approvals',
        icon: ShoppingCart,
        permission: 'ai_sales.view',
      },
      {
        key: 'sales-analytics',
        labelKey: 'nav.salesAnalytics',
        to: '/ai/sales/analytics',
        icon: TrendingUp,
        permission: 'ai_sales.view',
      },
      {
        key: 'automations',
        labelKey: 'nav.automation',
        to: '/automations',
        icon: Activity,
        permission: 'automation.view',
      },
      {
        key: 'ai-control-center',
        labelKey: 'nav.aiControlCenter',
        to: '/settings/ai-control',
        icon: SlidersHorizontal,
        permission: 'ai_settings.view',
      },
    ],
  },
  {
    key: 'storefront',
    labelKey: 'nav.storefrontGroup',
    items: [
      {
        key: 'storefront-settings',
        labelKey: 'nav.storefront',
        to: '/storefront',
        icon: Store,
        permission: 'storefront.view',
      },
      {
        key: 'shipping-zones',
        labelKey: 'nav.shipping',
        to: '/shipping',
        icon: Truck,
        permission: 'shipping.view',
      },
      {
        key: 'payment-settings',
        labelKey: 'nav.payments',
        to: '/payments',
        icon: Wallet,
        permission: 'payments.view',
      },
    ],
  },
  {
    key: 'analytics',
    labelKey: 'nav.analytics',
    items: [
      {
        key: 'analytics',
        labelKey: 'nav.analytics',
        to: '/analytics',
        icon: Activity,
        permission: 'dashboard.view',
      },
      {
        key: 'profit',
        labelKey: 'nav.profit',
        to: '/profit',
        icon: TrendingUp,
        permission: 'profit.view',
      },
    ],
  },
  {
    key: 'finance',
    labelKey: 'nav.financeGroup',
    items: [
      {
        key: 'finance-overview',
        labelKey: 'nav.financeOverview',
        to: '/finance',
        icon: CircleDollarSign,
        permission: 'finance.view',
      },
      {
        key: 'expenses',
        labelKey: 'nav.expenses',
        to: '/finance/expenses',
        icon: FileText,
        permission: 'expenses.view',
      },
      {
        key: 'settlements',
        labelKey: 'nav.settlements',
        to: '/finance/settlements',
        icon: Wallet,
        permission: 'finance.view',
      },
      {
        key: 'payouts',
        labelKey: 'nav.payouts',
        to: '/finance/payouts',
        icon: Banknote,
        permission: 'finance.view',
      },
    ],
  },
  {
    key: 'configuration',
    labelKey: 'nav.settingsTeam',
    items: [
      {
        key: 'stores',
        labelKey: 'nav.stores',
        to: '/stores',
        icon: ShoppingBag,
        permission: 'stores.view',
      },
      {
        key: 'users',
        labelKey: 'nav.users',
        to: '/users',
        icon: UserCog,
        permission: 'users.view',
      },
      {
        key: 'roles',
        labelKey: 'nav.roles',
        to: '/roles',
        icon: ShieldCheck,
        permission: 'roles.view',
      },
      {
        key: 'audit',
        labelKey: 'nav.audit',
        to: '/audit',
        icon: FileText,
        permission: 'audit.view',
      },
      {
        key: 'ai-settings',
        labelKey: 'nav.aiSettings',
        to: '/ai/settings',
        icon: Sparkles,
        permission: 'ai_settings.view',
      },
      {
        key: 'sales-settings',
        labelKey: 'nav.salesSettings',
        to: '/ai/sales/settings',
        icon: Bot,
        permission: 'ai_sales.view',
      },
    ],
  },
]

/**
 * Dukavo's own administration.
 *
 * Only implemented surfaces appear. The platform users, roles and audit items
 * carry a permission slug — the same slug their route guards check — because a
 * dukavo-admin platform team member must not see the levers they do not hold.
 * Billing has no implemented surface yet, so no dead link is rendered for it.
 */
export const PLATFORM_NAV_GROUPS: NavGroup[] = [
  {
    key: 'platformOverview',
    labelKey: 'nav.overview',
    items: [
      {
        key: 'command-center',
        labelKey: 'nav.commandCenter',
        to: '/overview',
        icon: LayoutDashboard,
        end: true,
      },
      {
        key: 'platform-dashboard',
        labelKey: 'nav.platformDashboard',
        to: '/platform',
        icon: Activity,
        end: true,
      },
    ],
  },
  {
    key: 'platformManagement',
    labelKey: 'nav.platformManagementGroup',
    items: [
      {
        key: 'tenants',
        labelKey: 'nav.tenants',
        to: '/tenants',
        icon: Layers,
      },
      {
        key: 'users',
        labelKey: 'nav.users',
        to: '/platform/users',
        icon: UserCog,
        permission: 'users.view',
      },
      {
        key: 'roles',
        labelKey: 'nav.roles',
        to: '/platform/roles',
        icon: ShieldCheck,
        permission: 'roles.view',
      },
      {
        key: 'audit',
        labelKey: 'nav.audit',
        to: '/platform/audit',
        icon: FileText,
        permission: 'audit.view',
      },
    ],
  },
  {
    key: 'platformAutomation',
    labelKey: 'nav.automationCommunication',
    items: [
      {
        key: 'automation-templates',
        labelKey: 'nav.automationTemplates',
        to: '/platform/automation-templates',
        icon: Workflow,
        permission: 'automation.view',
      },
      {
        key: 'notification-campaigns',
        labelKey: 'nav.notificationCampaigns',
        to: '/platform/notification-campaigns',
        icon: Send,
        permission: 'notifications.view',
      },
      {
        key: 'email-templates',
        labelKey: 'nav.emailTemplates',
        to: '/platform/email-templates',
        icon: Mail,
        permission: 'notifications.view',
      },
      {
        key: 'notification-deliveries',
        labelKey: 'nav.notificationDeliveries',
        to: '/platform/notification-deliveries',
        icon: Activity,
        permission: 'notifications.view',
      },
    ],
  },
  {
    key: 'platformIntegrations',
    labelKey: 'nav.paymentsIntegrations',
    items: [
      {
        key: 'payment-catalogue',
        labelKey: 'nav.paymentCatalogue',
        to: '/platform/payments',
        icon: CreditCard,
        permission: 'platform_payments.view',
      },
      {
        // Two separate surfaces: the catalogue of connected apps and the
        // health report for those connections. Keep both — they are not dupes.
        key: 'platform-connect',
        labelKey: 'nav.platformConnect',
        to: '/platform/connect',
        icon: Link,
        permission: 'integrations_admin.view',
      },
      {
        key: 'platform-connect-launch-policy',
        labelKey: 'nav.platformConnectLaunchPolicy',
        to: '/platform/connect/launch-policy',
        icon: ShieldCheck,
        permission: 'integrations_admin.view',
      },
      {
        key: 'platform-connect-usage',
        labelKey: 'nav.platformConnectUsage',
        to: '/platform/connect/usage',
        icon: BarChart3,
        permission: 'integrations_admin.view',
      },
      {
        key: 'platform-connect-pricing',
        labelKey: 'nav.platformConnectPricing',
        to: '/platform/connect/pricing',
        icon: CircleDollarSign,
        permission: 'integrations_admin.view',
      },
      {
        key: 'platform-connect-quota',
        labelKey: 'nav.platformConnectQuota',
        to: '/platform/connect/quotas',
        icon: ShieldCheck,
        permission: 'integrations_admin.view',
      },
      {
        key: 'platform-integrations',
        labelKey: 'nav.platformIntegrations',
        to: '/platform/integrations',
        icon: Link,
        permission: 'integrations_admin.view',
      },
    ],
  },
  {
    key: 'platformAi',
    labelKey: 'nav.artificialIntelligence',
    items: [
      {
        key: 'ai-overview',
        labelKey: 'nav.aiOverview',
        to: '/platform/ai',
        icon: Sparkles,
        permission: 'ai_admin.view',
        end: true,
      },
      {
        key: 'platform-assistant',
        labelKey: 'nav.assistants',
        to: '/platform/assistant',
        icon: Bot,
        permission: 'ai.use',
      },
      {
        key: 'ai-tenants',
        labelKey: 'nav.aiTenants',
        to: '/platform/ai/tenants',
        icon: Users,
        permission: 'ai_admin.view',
      },
      {
        key: 'ai-providers',
        labelKey: 'nav.aiProviders',
        to: '/platform/ai/providers',
        icon: Bot,
        permission: 'ai_admin.view',
      },
      {
        key: 'ai-routing',
        labelKey: 'nav.aiRouting',
        to: '/platform/ai/routing',
        icon: Workflow,
        permission: 'ai_admin.view',
      },
      {
        key: 'ai-prompts',
        labelKey: 'nav.aiPrompts',
        to: '/platform/ai/prompts',
        icon: FileText,
        permission: 'ai_admin.view',
      },
      {
        key: 'ai-usage',
        labelKey: 'nav.aiUsage',
        to: '/platform/ai/usage',
        icon: CircleDollarSign,
        permission: 'ai_admin.view',
      },
      {
        key: 'ai-activity',
        labelKey: 'nav.aiActivity',
        to: '/platform/ai/activity',
        icon: Activity,
        permission: 'ai_admin.view',
      },
    ],
  },
  {
    key: 'marketingAnalytics',
    labelKey: 'nav.marketingAnalytics',
    items: [
      {
        key: 'analytics-overview',
        labelKey: 'nav.analyticsOverview',
        to: '/platform/analytics',
        icon: BarChart3,
        permission: 'analytics.view',
        end: true,
      },
      {
        key: 'analytics-website',
        labelKey: 'nav.analyticsWebsite',
        to: '/platform/analytics/website',
        icon: Globe,
        permission: 'analytics.view',
      },
      {
        key: 'analytics-sources',
        labelKey: 'nav.analyticsSources',
        to: '/platform/analytics/sources',
        icon: Globe,
        permission: 'analytics.view',
      },
      {
        key: 'analytics-campaigns',
        labelKey: 'nav.analyticsCampaigns',
        to: '/platform/analytics/campaigns',
        icon: Activity,
        permission: 'analytics.view',
      },
      {
        key: 'analytics-funnel',
        labelKey: 'nav.analyticsFunnel',
        to: '/platform/analytics/funnel',
        icon: BarChart3,
        permission: 'analytics.view',
      },
      {
        key: 'analytics-growth',
        labelKey: 'nav.analyticsGrowth',
        to: '/platform/analytics/growth',
        icon: TrendingUp,
        permission: 'analytics.view',
      },
      {
        key: 'analytics-product',
        labelKey: 'nav.analyticsProduct',
        to: '/platform/analytics/product',
        icon: Package,
        permission: 'analytics.view',
      },
      {
        key: 'analytics-ai',
        labelKey: 'nav.analyticsAi',
        to: '/platform/analytics/ai',
        icon: Bot,
        permission: 'analytics.view',
      },
      {
        key: 'analytics-mobile',
        labelKey: 'nav.analyticsMobile',
        to: '/platform/analytics/mobile',
        icon: Smartphone,
        permission: 'analytics.view',
      },
      {
        key: 'analytics-settings',
        labelKey: 'nav.analyticsSettings',
        to: '/platform/analytics/settings',
        icon: Settings,
        permission: 'analytics.manage',
      },
      {
        key: 'analytics-data',
        labelKey: 'nav.analyticsData',
        to: '/platform/analytics/data',
        icon: Database,
        permission: 'analytics.manage',
      },
    ],
  },
  {
    key: 'platformContent',
    labelKey: 'nav.marketingContent',
    items: [
      {
        key: 'pricing-plans',
        labelKey: 'nav.pricingPlans',
        to: '/pricing-plans',
        icon: Wallet,
      },
      {
        key: 'newsletters',
        labelKey: 'nav.newsletters',
        to: '/newsletters',
        icon: Newspaper,
      },
      {
        key: 'content-pages',
        labelKey: 'nav.contentPages',
        to: '/content-pages',
        icon: FileText,
      },
      {
        key: 'faq-entries',
        labelKey: 'nav.faqEntries',
        to: '/faq-entries',
        icon: HelpCircle,
      },
      {
        key: 'help-center',
        labelKey: 'nav.helpCenter',
        to: '/help-center',
        icon: LifeBuoy,
        children: [
          {
            key: 'help-center-overview',
            labelKey: 'nav.helpCenterOverview',
            to: '/help-center',
            icon: LifeBuoy,
            end: true,
          },
          {
            key: 'help-center-categories',
            labelKey: 'nav.helpCategories',
            to: '/help-center/categories',
            icon: FolderTree,
          },
          {
            key: 'help-center-articles',
            labelKey: 'nav.helpArticles',
            to: '/help-center/articles',
            icon: FileText,
          },
          {
            key: 'help-center-tags',
            labelKey: 'nav.helpTags',
            to: '/help-center/tags',
            icon: Tags,
          },
          {
            key: 'help-center-feedback',
            labelKey: 'nav.helpFeedback',
            to: '/help-center/feedback',
            icon: MessageSquare,
          },
          {
            key: 'help-center-analytics',
            labelKey: 'nav.helpAnalytics',
            to: '/help-center/analytics',
            icon: TrendingUp,
          },
        ],
      },
    ],
  },
  {
    key: 'platformLeads',
    labelKey: 'nav.leads',
    items: [
      {
        key: 'contact-messages',
        labelKey: 'nav.contactMessages',
        to: '/contact-messages',
        icon: Inbox,
      },
      {
        key: 'newsletter-subscribers',
        labelKey: 'nav.newsletterSubscribers',
        to: '/newsletter-subscribers',
        icon: Mail,
      },
    ],
  },
  {
    key: 'platformSystem',
    labelKey: 'nav.system',
    items: [
      {
        key: 'app-downloads',
        labelKey: 'nav.appDownloads',
        to: '/platform/app-downloads',
        icon: Smartphone,
        permission: 'app_management.view',
      },
      {
        key: 'platform-database',
        labelKey: 'nav.platformDatabase',
        to: '/platform/database',
        icon: Database,
        permission: 'database.view',
      },
      {
        key: 'platform-settings',
        labelKey: 'nav.platformSettings',
        to: '/platform/settings',
        icon: SlidersHorizontal,
        // Any of the three settings grants opens the hub. The backend filters
        // the catalogue to what the caller may actually read.
        anyPermission: [
          'platform_settings.view',
          'platform_security.view',
          'platform_security.manage',
          'platform_features.view',
          'platform_features.manage',
        ],
      },
    ],
  },
]

/** Sits outside the groups — reachable from anywhere, never inside one. */
export const SETTINGS_NAV_ITEM: NavItem = {
  key: 'settings',
  labelKey: 'nav.settings',
  to: '/settings',
  icon: Settings,
}

/** The groups that belong to the active context. */
export function navGroupsFor(isPlatformMode: boolean): NavGroup[] {
  return isPlatformMode ? PLATFORM_NAV_GROUPS : TENANT_NAV_GROUPS
}

/** Flattens nested destinations so guards and the command palette see every page. */
function flattenNavItems(items: NavItem[]): NavItem[] {
  return items.flatMap((item) => [
    item,
    ...(item.children ? flattenNavItems(item.children) : []),
  ])
}

/** Flat list, used by router guards and by the command palette. */
export const ALL_NAV_ITEMS: NavItem[] = [
  ...flattenNavItems(TENANT_NAV_GROUPS.flatMap((group) => group.items)),
  ...flattenNavItems(PLATFORM_NAV_GROUPS.flatMap((group) => group.items)),
  SETTINGS_NAV_ITEM,
]

/** True on the item's own path, or on any descendant path. */
export function isNavItemActive(item: NavItem, path: string): boolean {
  if (item.end) return path === item.to
  return path === item.to || path.startsWith(`${item.to}/`)
}

/** True when this item or one of its children owns the current path. */
export function isNavBranchActive(item: NavItem, path: string): boolean {
  return isNavItemActive(item, path) || (item.children?.some((child) => isNavBranchActive(child, path)) ?? false)
}

/**
 * The groups the active context should render, with permission-gated items
 * removed at every depth and any group left empty dropped.
 */
export function visibleNavGroups(
  isPlatformMode: boolean,
  has: (permission: string) => boolean,
): NavGroup[] {
  const filterItems = (items: NavItem[]): NavItem[] =>
    items
      .filter(
        (item) =>
          (!item.permission || has(item.permission)) ||
          (item.anyPermission?.some((permission) => has(permission)) ?? false),
      )
      .map((item) => (item.children ? { ...item, children: filterItems(item.children) } : item))
      .filter((item) => !item.children || item.children.length > 0)

  return navGroupsFor(isPlatformMode)
    .map((group) => ({ ...group, items: filterItems(group.items) }))
    .filter((group) => group.items.length > 0)
}
