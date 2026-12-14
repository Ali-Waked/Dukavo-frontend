import type { MessageKey } from '@/i18n'

/**
 * The permission catalogue, mirrored from `App\Support\PermissionRegistry`.
 *
 * The authoritative list comes from `GET /me` (`permission_catalogue`) and
 * `GET /permissions` (full descriptions); these constants exist so route
 * guards, navigation and page-level checks have statically typed slugs to
 * reference, and so a typo in `can('products.craete')` fails to compile.
 *
 * Frontend permission checks are a UX affordance only. The Laravel `permission`
 * middleware is the security boundary and refuses the same requests regardless
 * of what this file or any component believes.
 */

export const PERMISSIONS = {
  products: {
    view: 'products.view',
    create: 'products.create',
    update: 'products.update',
    delete: 'products.delete',
  },
  categories: {
    view: 'categories.view',
    manage: 'categories.manage',
  },
  inventory: {
    view: 'inventory.view',
    manage: 'inventory.manage',
  },
  dataImport: {
    view: 'data_import.view',
    create: 'data_import.create',
    execute: 'data_import.execute',
    cancel: 'data_import.cancel',
    retry: 'data_import.retry',
    historyView: 'data_import.history.view',
  },
  dataExport: {
    view: 'data_export.view',
    create: 'data_export.create',
    download: 'data_export.download',
  },
  dataMapping: {
    manage: 'data_mapping.manage',
  },
  orders: {
    view: 'orders.view',
    create: 'orders.create',
    update: 'orders.update',
    delete: 'orders.delete',
  },
  returns: {
    view: 'returns.view',
    create: 'returns.create',
    manage: 'returns.manage',
    refund: 'returns.refund',
  },
  expenses: {
    view: 'expenses.view',
    manage: 'expenses.manage',
  },
  finance: {
    view: 'finance.view',
    manage: 'finance.manage',
  },
  customers: {
    view: 'customers.view',
    create: 'customers.create',
    update: 'customers.update',
    delete: 'customers.delete',
  },
  conversations: {
    view: 'conversations.view',
    reply: 'conversations.reply',
    assign: 'conversations.assign',
  },
  social: {
    reply: 'social.reply',
    moderate: 'social.moderate',
  },
  recovery: {
    view: 'recovery.view',
    manage: 'recovery.manage',
  },
  whatsapp: {
    view: 'whatsapp.view',
    manage: 'whatsapp.manage',
  },
  integrations: {
    view: 'integrations.view',
    manage: 'integrations.manage',
  },
  stores: {
    view: 'stores.view',
    manage: 'stores.manage',
  },
  storefront: {
    view: 'storefront.view',
    manage: 'storefront.manage',
  },
  shipping: {
    view: 'shipping.view',
    manage: 'shipping.manage',
  },
  payments: {
    view: 'payments.view',
    manage: 'payments.manage',
  },
  users: {
    view: 'users.view',
    manage: 'users.manage',
  },
  roles: {
    view: 'roles.view',
    manage: 'roles.manage',
  },
  dashboard: {
    view: 'dashboard.view',
  },
  profit: {
    view: 'profit.view',
    export: 'profit.export',
  },
  audit: {
    view: 'audit.view',
  },
  settings: {
    view: 'settings.view',
    manage: 'settings.manage',
  },
  platformPayments: {
    view: 'platform_payments.view',
    manage: 'platform_payments.manage',
  },
  integrationsAdmin: {
    view: 'integrations_admin.view',
    manage: 'integrations_admin.manage',
  },
  ai: {
    use: 'ai.use',
    approve: 'ai.approve',
  },
  aiSettings: {
    view: 'ai_settings.view',
    manage: 'ai_settings.manage',
  },
  aiSales: {
    view: 'ai_sales.view',
    manage: 'ai_sales.manage',
    approve: 'ai_sales.approve',
  },
  aiAdmin: {
    view: 'ai_admin.view',
    manage: 'ai_admin.manage',
    rotate: 'ai_admin.rotate',
  },
  platformSettings: {
    view: 'platform_settings.view',
    update: 'platform_settings.update',
    secrets: 'platform_settings.secrets',
    test: 'platform_settings.test',
  },
  platformFeatures: {
    view: 'platform_features.view',
    manage: 'platform_features.manage',
  },
  platformSecurity: {
    view: 'platform_security.view',
    manage: 'platform_security.manage',
  },
  appManagement: {
    view: 'app_management.view',
    manage: 'app_management.manage',
  },
  database: {
    view: 'database.view',
    manage: 'database.manage',
    backup: 'database.backup',
    restore: 'database.restore',
    archive: 'database.archive',
  },
  analytics: {
    view: 'analytics.view',
    manage: 'analytics.manage',
  },
} as const satisfies Record<string, Record<string, string>>

type Values<T> = T[keyof T]

/** Every slug the product defines, as a literal union. */
export type PermissionSlug = Values<{ [M in keyof typeof PERMISSIONS]: Values<(typeof PERMISSIONS)[M]> }>

/**
 * Modules in display order with the heading that groups them in the role
 * editor. The slugs are the module's own permissions, so a module added to
 * `PERMISSIONS` but not listed here is caught by the type checker rather than
 * silently absent from the UI.
 */
export const PERMISSION_MODULES: Array<{
  module: keyof typeof PERMISSIONS
  labelKey: MessageKey
  permissions: PermissionSlug[]
}> = [
  { module: 'dashboard', labelKey: 'permission.module.dashboard', permissions: [PERMISSIONS.dashboard.view] },
  { module: 'profit', labelKey: 'permission.module.profit', permissions: [PERMISSIONS.profit.view, PERMISSIONS.profit.export] },
  { module: 'expenses', labelKey: 'permission.module.expenses', permissions: [PERMISSIONS.expenses.view, PERMISSIONS.expenses.manage] },
  { module: 'finance', labelKey: 'permission.module.finance', permissions: [PERMISSIONS.finance.view, PERMISSIONS.finance.manage] },
  { module: 'products', labelKey: 'permission.module.products', permissions: [PERMISSIONS.products.view, PERMISSIONS.products.create, PERMISSIONS.products.update, PERMISSIONS.products.delete] },
  { module: 'categories', labelKey: 'permission.module.categories', permissions: [PERMISSIONS.categories.view, PERMISSIONS.categories.manage] },
  { module: 'inventory', labelKey: 'permission.module.inventory', permissions: [PERMISSIONS.inventory.view, PERMISSIONS.inventory.manage] },
  { module: 'orders', labelKey: 'permission.module.orders', permissions: [PERMISSIONS.orders.view, PERMISSIONS.orders.create, PERMISSIONS.orders.update, PERMISSIONS.orders.delete] },
  { module: 'customers', labelKey: 'permission.module.customers', permissions: [PERMISSIONS.customers.view, PERMISSIONS.customers.create, PERMISSIONS.customers.update, PERMISSIONS.customers.delete] },
  { module: 'conversations', labelKey: 'permission.module.conversations', permissions: [PERMISSIONS.conversations.view, PERMISSIONS.conversations.reply, PERMISSIONS.conversations.assign] },
  { module: 'recovery', labelKey: 'permission.module.recovery', permissions: [PERMISSIONS.recovery.view, PERMISSIONS.recovery.manage] },
  { module: 'whatsapp', labelKey: 'permission.module.whatsapp', permissions: [PERMISSIONS.whatsapp.view, PERMISSIONS.whatsapp.manage] },
  { module: 'integrations', labelKey: 'permission.module.integrations', permissions: [PERMISSIONS.integrations.view, PERMISSIONS.integrations.manage] },
  { module: 'stores', labelKey: 'permission.module.stores', permissions: [PERMISSIONS.stores.view, PERMISSIONS.stores.manage] },
  { module: 'storefront', labelKey: 'permission.module.storefront', permissions: [PERMISSIONS.storefront.view, PERMISSIONS.storefront.manage] },
  { module: 'shipping', labelKey: 'permission.module.shipping', permissions: [PERMISSIONS.shipping.view, PERMISSIONS.shipping.manage] },
  { module: 'payments', labelKey: 'permission.module.payments', permissions: [PERMISSIONS.payments.view, PERMISSIONS.payments.manage] },
  { module: 'users', labelKey: 'permission.module.users', permissions: [PERMISSIONS.users.view, PERMISSIONS.users.manage] },
  { module: 'roles', labelKey: 'permission.module.roles', permissions: [PERMISSIONS.roles.view, PERMISSIONS.roles.manage] },
  { module: 'audit', labelKey: 'permission.module.audit', permissions: [PERMISSIONS.audit.view] },
  { module: 'settings', labelKey: 'permission.module.settings', permissions: [PERMISSIONS.settings.view, PERMISSIONS.settings.manage] },
  { module: 'platformPayments', labelKey: 'permission.module.platformPayments', permissions: [PERMISSIONS.platformPayments.view, PERMISSIONS.platformPayments.manage] },
  { module: 'integrationsAdmin', labelKey: 'permission.module.integrationsAdmin', permissions: [PERMISSIONS.integrationsAdmin.view, PERMISSIONS.integrationsAdmin.manage] },
  { module: 'ai', labelKey: 'permission.module.ai', permissions: [PERMISSIONS.ai.use, PERMISSIONS.ai.approve] },
  { module: 'aiSettings', labelKey: 'permission.module.aiSettings', permissions: [PERMISSIONS.aiSettings.view, PERMISSIONS.aiSettings.manage] },
  { module: 'aiSales', labelKey: 'permission.module.aiSales', permissions: [PERMISSIONS.aiSales.view, PERMISSIONS.aiSales.manage, PERMISSIONS.aiSales.approve] },
  { module: 'aiAdmin', labelKey: 'permission.module.aiAdmin', permissions: [PERMISSIONS.aiAdmin.view, PERMISSIONS.aiAdmin.manage, PERMISSIONS.aiAdmin.rotate] },
  { module: 'platformSettings', labelKey: 'permission.module.platformSettings', permissions: [PERMISSIONS.platformSettings.view, PERMISSIONS.platformSettings.update, PERMISSIONS.platformSettings.secrets, PERMISSIONS.platformSettings.test] },
  { module: 'platformFeatures', labelKey: 'permission.module.platformFeatures', permissions: [PERMISSIONS.platformFeatures.view, PERMISSIONS.platformFeatures.manage] },
  { module: 'platformSecurity', labelKey: 'permission.module.platformSecurity', permissions: [PERMISSIONS.platformSecurity.view, PERMISSIONS.platformSecurity.manage] },
  { module: 'appManagement', labelKey: 'permission.module.appManagement', permissions: [PERMISSIONS.appManagement.view, PERMISSIONS.appManagement.manage] },
  { module: 'database', labelKey: 'permission.module.database', permissions: [PERMISSIONS.database.view, PERMISSIONS.database.manage, PERMISSIONS.database.backup, PERMISSIONS.database.restore, PERMISSIONS.database.archive] },
  { module: 'analytics', labelKey: 'permission.module.analytics', permissions: [PERMISSIONS.analytics.view, PERMISSIONS.analytics.manage] },
]
