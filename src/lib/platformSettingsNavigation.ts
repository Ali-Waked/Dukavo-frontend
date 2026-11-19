import type { MessageKey } from '@/i18n'
import type { SettingsPermissions } from '@/types/settings'

/**
 * The information architecture of the Platform Settings Center.
 *
 * The list is grouped by the job an operator is doing, not by the database
 * category names. Every entry either opens a real settings section or a real
 * specialist administration screen; there are no placeholder destinations.
 * Specialist entries are marked `specialist` so the hub can label them as
 * living elsewhere instead of pretending they are part of this registry.
 *
 * No Vue imports: navigation and visibility can be tested with the Node runner.
 */

export type SettingsGrant = 'view' | 'security' | 'features'

export interface SettingsNavItem {
  key: string
  labelKey: MessageKey
  descriptionKey?: MessageKey
  to: string
  /** Category used to read counts and labels from the catalogue. */
  category?: string
  /** Which settings grant opens the entry. Defaults to `view`. */
  grant?: SettingsGrant
  /** Exact match only, used by the overview entry. */
  end?: boolean
  /** The destination is administered on another screen. */
  specialist?: boolean
}

export interface SettingsNavGroup {
  key: string
  labelKey: MessageKey
  items: SettingsNavItem[]
}

export const SETTINGS_NAV_GROUPS: SettingsNavGroup[] = [
  {
    key: 'overview',
    labelKey: 'platformSettings.center.overview',
    items: [
      {
        key: 'overview',
        labelKey: 'platformSettings.sections.overview',
        descriptionKey: 'platformSettings.center.overviewDescription',
        to: '/platform/settings',
        grant: 'view',
        end: true,
      },
    ],
  },
  {
    key: 'identity',
    labelKey: 'platformSettings.center.identity',
    items: [
      {
        key: 'general',
        labelKey: 'platformSettings.sections.general',
        descriptionKey: 'platformSettings.section.general.description',
        to: '/platform/settings/general',
        category: 'general',
        grant: 'view',
      },
      {
        key: 'branding',
        labelKey: 'platformSettings.center.branding',
        descriptionKey: 'platformSettings.center.brandingDescription',
        to: '/platform/settings/general#setting-logo_url',
        category: 'general',
        grant: 'view',
      },
      {
        key: 'localization',
        labelKey: 'platformSettings.sections.localization',
        descriptionKey: 'platformSettings.section.localization.description',
        to: '/platform/settings/localization',
        category: 'localization',
        grant: 'view',
      },
    ],
  },
  {
    key: 'messaging',
    labelKey: 'platformSettings.center.messaging',
    items: [
      {
        key: 'email',
        labelKey: 'platformSettings.sections.email',
        descriptionKey: 'platformSettings.section.email.description',
        to: '/platform/settings/email',
        category: 'email',
        grant: 'view',
      },
      {
        key: 'firebase',
        labelKey: 'platformSettings.sections.firebase',
        descriptionKey: 'platformSettings.section.firebase.description',
        to: '/platform/settings/firebase',
        category: 'firebase',
        grant: 'view',
      },
      {
        key: 'realtime',
        labelKey: 'platformSettings.sections.realtime',
        descriptionKey: 'platformSettings.section.realtime.description',
        to: '/platform/settings/realtime',
        category: 'realtime',
        grant: 'view',
      },
    ],
  },
  {
    key: 'storage',
    labelKey: 'platformSettings.center.storageGroup',
    items: [
      {
        key: 'storage',
        labelKey: 'platformSettings.sections.storage',
        descriptionKey: 'platformSettings.section.storage.description',
        to: '/platform/settings/storage',
        category: 'storage',
        grant: 'view',
      },
      {
        key: 'storage-providers',
        labelKey: 'pageTitle.infrastructure.storage',
        descriptionKey: 'platformSettings.center.storageProvidersDescription',
        to: '/platform/settings/infrastructure/storage',
        grant: 'view',
        specialist: true,
      },
    ],
  },
  {
    key: 'integrations',
    labelKey: 'platformSettings.center.integrationsGroup',
    items: [
      {
        key: 'ai',
        labelKey: 'platformSettings.sections.ai',
        descriptionKey: 'platformSettings.section.ai.description',
        to: '/platform/settings/ai',
        category: 'ai',
        grant: 'view',
      },
      {
        key: 'payments',
        labelKey: 'platformSettings.sections.payments',
        descriptionKey: 'platformSettings.section.payments.description',
        to: '/platform/settings/payments',
        grant: 'view',
        specialist: true,
      },
      {
        key: 'whatsapp',
        labelKey: 'platformSettings.sections.whatsapp',
        descriptionKey: 'platformSettings.section.whatsapp.description',
        to: '/platform/settings/whatsapp',
        category: 'whatsapp',
        grant: 'view',
      },
      {
        key: 'google',
        labelKey: 'platformSettings.center.googleIntegration',
        descriptionKey: 'platformSettings.center.googleIntegrationDescription',
        to: '/platform/settings/integrations',
        category: 'integrations',
        grant: 'view',
      },
      {
        key: 'providers',
        labelKey: 'platformSettings.sections.infrastructure',
        descriptionKey: 'platformSettings.center.providersDescription',
        to: '/platform/settings/infrastructure',
        grant: 'view',
        specialist: true,
      },
    ],
  },
  {
    key: 'access',
    labelKey: 'platformSettings.center.access',
    items: [
      {
        key: 'security',
        labelKey: 'platformSettings.sections.security',
        descriptionKey: 'platformSettings.section.security.description',
        to: '/platform/settings/security',
        category: 'security',
        grant: 'security',
      },
      {
        key: 'maintenance',
        labelKey: 'platformSettings.sections.maintenance',
        descriptionKey: 'platformSettings.section.maintenance.description',
        to: '/platform/settings/maintenance',
        category: 'maintenance',
        grant: 'security',
      },
      {
        key: 'features',
        labelKey: 'platformSettings.sections.features',
        descriptionKey: 'platformSettings.section.features.description',
        to: '/platform/settings/features',
        grant: 'features',
      },
    ],
  },
  {
    key: 'business',
    labelKey: 'platformSettings.center.business',
    items: [
      {
        key: 'pricing-plans',
        labelKey: 'platformSettings.center.pricingPlans',
        descriptionKey: 'platformSettings.center.pricingPlansDescription',
        to: '/platform/pricing-plans',
        specialist: true,
      },
      {
        key: 'payment-catalogue',
        labelKey: 'platformSettings.hub.paymentCatalogue',
        descriptionKey: 'platformSettings.center.paymentCatalogueDescription',
        to: '/platform/payments',
        specialist: true,
      },
    ],
  },
  {
    key: 'content',
    labelKey: 'platformSettings.center.contentGroup',
    items: [
      {
        key: 'email-templates',
        labelKey: 'platformSettings.center.emailTemplates',
        descriptionKey: 'platformSettings.center.emailTemplatesDescription',
        to: '/platform/email-templates',
        specialist: true,
      },
      {
        key: 'notification-campaigns',
        labelKey: 'platformSettings.center.notificationCampaigns',
        descriptionKey: 'platformSettings.center.notificationCampaignsDescription',
        to: '/platform/notification-campaigns',
        specialist: true,
      },
      {
        key: 'faq',
        labelKey: 'platformSettings.center.faq',
        descriptionKey: 'platformSettings.center.faqDescription',
        to: '/platform/faq-entries',
        specialist: true,
      },
      {
        key: 'content-pages',
        labelKey: 'platformSettings.center.contentPages',
        descriptionKey: 'platformSettings.center.contentPagesDescription',
        to: '/platform/content-pages',
        specialist: true,
      },
    ],
  },
  {
    key: 'mobile',
    labelKey: 'platformSettings.center.mobile',
    items: [
      {
        key: 'app-downloads',
        labelKey: 'platformSettings.center.appDownloads',
        descriptionKey: 'platformSettings.center.appDownloadsDescription',
        to: '/platform/app-downloads',
        specialist: true,
      },
    ],
  },
  {
    key: 'operations',
    labelKey: 'platformSettings.center.operations',
    items: [
      {
        key: 'health',
        labelKey: 'platformSettings.sections.health',
        descriptionKey: 'platformSettings.section.health.description',
        to: '/platform/settings/health',
        grant: 'view',
      },
      {
        key: 'history',
        labelKey: 'platformSettings.sections.history',
        descriptionKey: 'platformSettings.section.history.description',
        to: '/platform/settings/history',
        grant: 'view',
      },
      {
        key: 'infrastructure-health',
        labelKey: 'pageTitle.infrastructure.health',
        descriptionKey: 'platformSettings.center.providerHealthDescription',
        to: '/platform/settings/infrastructure/health',
        grant: 'view',
        specialist: true,
      },
      {
        key: 'database',
        labelKey: 'platformSettings.center.database',
        descriptionKey: 'platformSettings.center.databaseDescription',
        to: '/platform/database',
        specialist: true,
      },
    ],
  },
]

/** Overview lives outside the groups in the mobile selector. */
export const SETTINGS_OVERVIEW_ITEM =
  SETTINGS_NAV_GROUPS.find((group) => group.key === 'overview')?.items[0] ??
  SETTINGS_NAV_GROUPS[0]!.items[0]!

export function canOpenSettingsItem(
  item: SettingsNavItem,
  permissions: SettingsPermissions,
): boolean {
  const grant = item.grant ?? 'view'

  if (grant === 'security') {
    return permissions.security_view || permissions.security
  }

  if (grant === 'features') {
    return permissions.features_view || permissions.features
  }

  return permissions.view
}

export function visibleSettingsGroups(
  permissions: SettingsPermissions,
): SettingsNavGroup[] {
  return SETTINGS_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => canOpenSettingsItem(item, permissions)),
  })).filter((group) => group.items.length > 0)
}

/** Resolve the route path without its fragment for active-link checks. */
export function settingsItemPath(item: SettingsNavItem): string {
  return item.to.split('#')[0] ?? item.to
}

export function isSettingsItemActive(item: SettingsNavItem, path: string): boolean {
  const target = settingsItemPath(item)
  const current = path.split('#')[0] ?? path

  if (item.end) {
    return current === target
  }

  return current === target || current.startsWith(`${target}/`)
}
