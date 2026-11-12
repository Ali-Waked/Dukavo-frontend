import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { onUnauthorized } from '@/lib/axiosClient'
import { ACCOUNT_STATUS_ROUTE, ONBOARDING_ROUTE } from '@/lib/authDestination'
import AuthLayout from '@/layouts/AuthLayout.vue'
import DashboardLayout from '@/layouts/DashboardLayout.vue'
import MarketingLayout from '@/layouts/MarketingLayout.vue'

import LoginPage from '@/pages/auth/LoginPage.vue'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage.vue'
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage.vue'
import VerifyEmailPage from '@/pages/auth/VerifyEmailPage.vue'
import OnboardingPage from '@/pages/auth/OnboardingPage.vue'
import AccountStatusPage from '@/pages/auth/AccountStatusPage.vue'

import HomePage from '@/pages/marketing/HomePage.vue'
import FeaturesPage from '@/pages/marketing/FeaturesPage.vue'
import HowItWorksPage from '@/pages/marketing/HowItWorksPage.vue'
import PricingPage from '@/pages/marketing/PricingPage.vue'
import WaitlistPage from '@/pages/marketing/WaitlistPage.vue'
import ContactPage from '@/pages/marketing/ContactPage.vue'
import AboutPage from '@/pages/marketing/AboutPage.vue'
import BlogPage from '@/pages/marketing/BlogPage.vue'
import BlogArticlePage from '@/pages/marketing/BlogArticlePage.vue'
import HelpPage from '@/pages/marketing/HelpPage.vue'
import TermsPage from '@/pages/marketing/TermsPage.vue'
import PrivacyPage from '@/pages/marketing/PrivacyPage.vue'
import AcceptableUsePage from '@/pages/marketing/AcceptableUsePage.vue'

import NotFoundPage from '@/pages/errors/NotFoundPage.vue'
import ForbiddenPage from '@/pages/errors/ForbiddenPage.vue'
import ErrorPage from '@/pages/errors/ErrorPage.vue'

declare module 'vue-router' {
  interface RouteMeta {
    /** Open only to guests; authenticated visitors are steered to the dashboard. */
    guest?: boolean
    /** Open only to signed-in visitors; defaults to true for layout children. */
    requiresAuth?: boolean
    /** Permission slug the active tenant must hold. */
    permission?: string
    /** Requires the platform operator role, independent of tenant permissions. */
    requiresPlatform?: boolean
    /** Human title for the browser tab and the topbar breadcrumb. */
    title?: string
    /** Suppresses the shared footer's newsletter card on pages that carry their own. */
    hideFooterNewsletter?: boolean
    /** Gives an auth-layout page the wider form column (onboarding). */
    wide?: boolean
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: MarketingLayout,
      children: [
        {
          path: '',
          name: 'marketing.home',
          component: HomePage,
          meta: { title: 'Dukavo', hideFooterNewsletter: true },
        },
        { path: 'features', name: 'marketing.features', component: FeaturesPage, meta: { title: 'Features' } },
        { path: 'how-it-works', name: 'marketing.how-it-works', component: HowItWorksPage, meta: { title: 'How it works' } },
        { path: 'pricing', name: 'marketing.pricing', component: PricingPage, meta: { title: 'Pricing' } },
        {
          path: 'waitlist',
          name: 'marketing.waitlist',
          component: WaitlistPage,
          meta: { title: 'Waitlist', guest: true },
        },
        { path: 'contact', name: 'marketing.contact', component: ContactPage, meta: { title: 'Contact' } },
        { path: 'about', name: 'marketing.about', component: AboutPage, meta: { title: 'About' } },
        { path: 'blog', name: 'marketing.blog', component: BlogPage, meta: { title: 'Blog' } },
        {
          path: 'blog/:slug',
          name: 'marketing.blog.article',
          component: BlogArticlePage,
          meta: { title: 'Blog' },
        },
        { path: 'help', name: 'marketing.help', component: HelpPage, meta: { title: 'Help' } },
        {
          path: 'help/categories/:slug',
          name: 'marketing.help.category',
          component: () => import('@/pages/marketing/HelpCategoryPage.vue'),
          meta: { title: 'Help' },
        },
        {
          path: 'help/articles/:slug',
          name: 'marketing.help.article',
          component: () => import('@/pages/marketing/HelpArticlePage.vue'),
          meta: { title: 'Help' },
        },
        {
          path: 'unsubscribe/:token?',
          name: 'marketing.unsubscribe',
          component: () => import('@/pages/marketing/UnsubscribePage.vue'),
          meta: { title: 'Unsubscribe', hideFooterNewsletter: true },
        },
        { path: 'terms', name: 'marketing.terms', component: TermsPage, meta: { title: 'Terms' } },
        { path: 'privacy', name: 'marketing.privacy', component: PrivacyPage, meta: { title: 'Privacy' } },
        { path: 'acceptable-use', name: 'marketing.acceptable-use', component: AcceptableUsePage, meta: { title: 'Acceptable Use' } },
        // The old one-feature pages duplicated the capabilities list with less
        // depth. Keep their URLs alive as anchors into the grouped features page.
        { path: 'features/products', redirect: { name: 'marketing.features', hash: '#catalogue' } },
        { path: 'features/inventory', redirect: { name: 'marketing.features', hash: '#catalogue' } },
        { path: 'features/bundles', redirect: { name: 'marketing.features', hash: '#catalogue' } },
        { path: 'features/orders', redirect: { name: 'marketing.features', hash: '#sales' } },
        { path: 'features/customers', redirect: { name: 'marketing.features', hash: '#sales' } },
        { path: 'features/conversations', redirect: { name: 'marketing.features', hash: '#sales' } },
        { path: 'features/recovery', redirect: { name: 'marketing.features', hash: '#sales' } },
        { path: 'features/team', redirect: { name: 'marketing.features', hash: '#workspace' } },
        { path: 'features/channels', redirect: { name: 'marketing.features', hash: '#channels' } },
        { path: 'features/storefront', redirect: { name: 'marketing.features', hash: '#storefront' } },
        { path: 'features/ai', redirect: { name: 'marketing.features', hash: '#ai' } },
        { path: 'features/automation', redirect: { name: 'marketing.features', hash: '#automation' } },
        {
          path: ':pathMatch(.*)*',
          name: 'errors.not-found',
          component: NotFoundPage,
          meta: { title: 'Not found', hideFooterNewsletter: true },
        },
      ],
    },
    {
      path: '/shop/:tenantSlug/:storeSlug',
      component: () => import('@/layouts/StorefrontLayout.vue'),
      children: [
        {
          path: '',
          name: 'storefront.home',
          component: () => import('@/pages/shop/StorefrontHomePage.vue'),
          meta: { title: 'Shop' },
        },
        {
          path: 'products',
          name: 'storefront.products',
          component: () => import('@/pages/shop/StorefrontCataloguePage.vue'),
          meta: { title: 'Shop' },
        },
        {
          path: 'products/:productSlug',
          name: 'storefront.product',
          component: () => import('@/pages/shop/StorefrontProductPage.vue'),
          meta: { title: 'Shop' },
        },
        {
          path: 'cart',
          name: 'storefront.cart',
          component: () => import('@/pages/shop/StorefrontCartPage.vue'),
          meta: { title: 'Cart', hideFooterNewsletter: true },
        },
        {
          path: 'checkout',
          name: 'storefront.checkout',
          component: () => import('@/pages/shop/StorefrontCheckoutPage.vue'),
          meta: { title: 'Checkout', hideFooterNewsletter: true },
        },
        {
          path: 'orders/:token',
          name: 'storefront.order',
          component: () => import('@/pages/shop/StorefrontOrderPage.vue'),
          meta: { title: 'Order', hideFooterNewsletter: true },
        },
        {
          path: 'track',
          name: 'storefront.track',
          component: () => import('@/pages/shop/StorefrontTrackPage.vue'),
          meta: { title: 'Track order', hideFooterNewsletter: true },
        },
      ],
    },
    {
      path: '/',
      component: AuthLayout,
      meta: { guest: true },
      children: [
        { path: 'login', name: 'auth.login', component: LoginPage, meta: { title: 'Sign in' } },
        {
          path: 'forgot-password',
          name: 'auth.forgot-password',
          component: ForgotPasswordPage,
          meta: { title: 'Reset password' },
        },
        {
          path: 'reset-password',
          name: 'auth.reset-password',
          component: ResetPasswordPage,
          meta: { title: 'Reset password' },
        },
      ],
    },
    {
      path: '/',
      component: AuthLayout,
      children: [
        {
          path: 'onboarding',
          name: ONBOARDING_ROUTE,
          component: OnboardingPage,
          meta: { requiresAuth: true, title: 'Set up your workspace' },
        },
        {
          path: 'account-status',
          name: ACCOUNT_STATUS_ROUTE,
          component: AccountStatusPage,
          meta: { title: 'Account status' },
        },
        {
          path: 'welcome',
          name: 'onboarding.preferences',
          component: () => import('@/pages/onboarding/PreferencesOnboardingPage.vue'),
          meta: { requiresAuth: true, title: 'Confirm your preferences', wide: true },
        },
      ],
    },
    {
      path: '/verify-email',
      name: 'auth.verify-email',
      component: VerifyEmailPage,
      meta: { requiresAuth: true, title: 'Verify your email' },
    },
    {
      path: '/',
      component: DashboardLayout,
      meta: { requiresAuth: true },
      children: [
        {
          path: 'dashboard',
          name: 'dashboard.index',
          component: () => import('@/pages/dashboard/DashboardPage.vue'),
          meta: { permission: 'dashboard.view', title: 'Dashboard' },
        },
        {
          path: 'profit',
          name: 'profit.index',
          component: () => import('@/pages/profit/ProfitPage.vue'),
          meta: { permission: 'profit.view', title: 'Profit' },
        },
        {
          path: 'analytics',
          name: 'analytics.index',
          component: () => import('@/pages/analytics/AnalyticsPage.vue'),
          meta: { permission: 'dashboard.view', title: 'Analytics' },
        },
        {
          path: 'products',
          name: 'catalogue.products',
          component: () => import('@/pages/products/ProductListPage.vue'),
          meta: { permission: 'products.view', title: 'Products' },
        },
        {
          path: 'products/new',
          name: 'catalogue.products.create',
          component: () => import('@/pages/products/ProductFormPage.vue'),
          meta: { permission: 'products.create', title: 'New product' },
        },
        {
          path: 'products/:slug',
          name: 'catalogue.products.show',
          component: () => import('@/pages/products/ProductDetailPage.vue'),
          meta: { permission: 'products.view', title: 'Product' },
        },
        {
          path: 'products/:slug/edit',
          name: 'catalogue.products.edit',
          component: () => import('@/pages/products/ProductFormPage.vue'),
          meta: { permission: 'products.update', title: 'Edit product' },
        },
        {
          path: 'bundles',
          name: 'catalogue.bundles',
          component: () => import('@/pages/bundles/BundlesPage.vue'),
          meta: { permission: 'products.view', title: 'Bundles' },
        },
        {
          path: 'categories',
          name: 'catalogue.categories',
          component: () => import('@/pages/categories/CategoriesPage.vue'),
          meta: { permission: 'categories.view', title: 'Categories' },
        },
        {
          path: 'inventory',
          name: 'inventory.index',
          component: () => import('@/pages/inventory/InventoryPage.vue'),
          meta: { permission: 'inventory.view', title: 'Inventory' },
        },
        {
          path: 'customers',
          name: 'customers.index',
          component: () => import('@/pages/customers/CustomerListPage.vue'),
          meta: { permission: 'customers.view', title: 'Customers' },
        },
        {
          path: 'customers/:id',
          name: 'customers.show',
          component: () => import('@/pages/customers/CustomerDetailPage.vue'),
          meta: { permission: 'customers.view', title: 'Customer' },
        },
        {
          path: 'orders',
          name: 'orders.index',
          component: () => import('@/pages/orders/OrderListPage.vue'),
          meta: { permission: 'orders.view', title: 'Orders' },
        },
        {
          path: 'orders/:orderNumber',
          name: 'orders.show',
          component: () => import('@/pages/orders/OrderDetailPage.vue'),
          meta: { permission: 'orders.view', title: 'Order' },
        },
        {
          path: 'recovery',
          name: 'recovery.index',
          component: () => import('@/pages/recovery/RecoveryPage.vue'),
          meta: { permission: 'recovery.view', title: 'Lost sales' },
        },
        {
          path: 'automations',
          name: 'automation.index',
          component: () => import('@/pages/automation/AutomationsPage.vue'),
          meta: { permission: 'automation.view', title: 'Automations' },
        },
        {
          path: 'conversations',
          name: 'conversations.index',
          component: () => import('@/pages/conversations/ConversationsPage.vue'),
          meta: { permission: 'conversations.view', title: 'Conversations' },
        },
        {
          path: 'whatsapp',
          name: 'whatsapp.index',
          component: () => import('@/pages/whatsapp/WhatsappPage.vue'),
          meta: { permission: 'whatsapp.view', title: 'WhatsApp' },
        },
        {
          path: 'integrations',
          name: 'integrations.index',
          component: () => import('@/pages/integrations/IntegrationsPage.vue'),
          meta: { permission: 'integrations.view', title: 'Integrations' },
        },
        {
          path: 'stores',
          name: 'stores.index',
          component: () => import('@/pages/stores/StoresPage.vue'),
          meta: { permission: 'stores.view', title: 'Stores' },
        },
        {
          path: 'storefront',
          name: 'storefrontAdmin.index',
          component: () => import('@/pages/storefront/StorefrontSettingsPage.vue'),
          meta: { permission: 'storefront.view', title: 'Storefront' },
        },
        {
          path: 'shipping',
          name: 'shippingAdmin.index',
          component: () => import('@/pages/shipping/ShippingZonesPage.vue'),
          meta: { permission: 'shipping.view', title: 'Shipping' },
        },
        {
          path: 'payments',
          name: 'paymentAdmin.index',
          component: () => import('@/pages/payments/PaymentSettingsPage.vue'),
          meta: { permission: 'payments.view', title: 'Payments' },
        },
        {
          path: 'users',
          name: 'users.index',
          component: () => import('@/pages/users/UsersPage.vue'),
          meta: { permission: 'users.view', title: 'Users' },
        },
        {
          path: 'roles',
          name: 'roles.index',
          component: () => import('@/pages/roles/RolesPage.vue'),
          meta: { permission: 'roles.view', title: 'Roles' },
        },
        {
          path: 'ai/approvals',
          name: 'ai-approvals',
          component: () => import('@/pages/ai/AiApprovalsPage.vue'),
          meta: { titleKey: 'ai.approvals.title', permission: 'ai.approve' },
        },
        {
          path: 'ai/merchant-copilot',
          name: 'ai-merchant-copilot',
          component: () => import('@/pages/ai/MerchantCopilotPage.vue'),
          meta: { titleKey: 'ai.merchantCopilot.title', permission: 'ai.use' },
        },
        {
          path: 'ai/settings',
          name: 'ai-settings',
          component: () => import('@/pages/ai/AiSettingsPage.vue'),
          meta: { permission: 'ai_settings.view', title: 'AI settings' },
        },
        {
          path: 'audit',
          name: 'audit.index',
          component: () => import('@/pages/audit/AuditPage.vue'),
          meta: { permission: 'audit.view', title: 'Audit log' },
        },
        {
          path: 'notifications',
          name: 'notifications.index',
          component: () => import('@/pages/notifications/NotificationsPage.vue'),
          meta: { title: 'Notifications' },
        },
        {
          path: 'profile',
          name: 'profile.index',
          component: () => import('@/pages/profile/ProfilePage.vue'),
          meta: { title: 'Profile' },
        },
        {
          path: 'settings',
          component: () => import('@/pages/settings/SettingsLayout.vue'),
          meta: { title: 'Settings' },
          children: [
            {
              path: '',
              name: 'settings.index',
              component: () => import('@/pages/settings/SettingsPage.vue'),
              meta: { title: 'Settings' },
            },
            {
              path: 'security',
              name: 'settings.security',
              component: () => import('@/pages/settings/SecurityPage.vue'),
              meta: { title: 'Security' },
            },
            {
              path: 'notifications',
              name: 'settings.notifications',
              component: () => import('@/pages/settings/NotificationsPage.vue'),
              meta: { title: 'Notifications' },
            },
            {
              path: 'workspace',
              name: 'settings.workspace',
              component: () => import('@/pages/settings/WorkspaceSettingsPage.vue'),
              meta: { title: 'Workspace', permission: 'settings.view' },
            },
          ],
        },
        /*
         * Help Center for signed-in readers. Deliberately *outside* the
         * tenant permission system: a store member without catalogue rights
         * still needs the manuals. The API serves the reader's visibility
         * tier, which is wider than the anonymous marketing surface.
         */
        {
          path: 'support',
          name: 'support.index',
          component: () => import('@/pages/support/SupportPage.vue'),
          meta: { title: 'Help Center' },
        },
        {
          path: 'support/categories/:slug',
          name: 'support.category',
          component: () => import('@/pages/support/SupportCategoryPage.vue'),
          meta: { title: 'Help Center' },
        },
        {
          path: 'support/articles/:slug',
          name: 'support.article',
          component: () => import('@/pages/support/SupportArticlePage.vue'),
          meta: { title: 'Help Center' },
        },
        {
          path: 'platform',
          name: 'platform.dashboard',
          component: () => import('@/pages/platform/PlatformOverviewPage.vue'),
          meta: { requiresPlatform: true, title: 'Platform overview' },
        },
        {
          path: 'tenants',
          name: 'platform.tenants',
          component: () => import('@/pages/platform/TenantsPage.vue'),
          meta: { requiresPlatform: true, title: 'Tenants' },
        },
        {
          path: 'platform/users',
          name: 'platform.users',
          component: () => import('@/pages/platform/PlatformUsersPage.vue'),
          meta: { requiresPlatform: true, permission: 'users.view', title: 'Platform users' },
        },
        {
          path: 'platform/roles',
          name: 'platform.roles',
          component: () => import('@/pages/roles/RolesPage.vue'),
          props: { platform: true },
          meta: { requiresPlatform: true, permission: 'roles.view', title: 'Roles & Permissions' },
        },
        {
          path: 'platform/payments',
          name: 'platform.payments',
          component: () => import('@/pages/platform/PaymentCataloguePage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'platform_payments.view',
            title: 'Payment catalogue',
          },
        },
        {
          path: 'platform/integrations',
          name: 'platform.integrations',
          component: () => import('@/pages/platform/IntegrationsPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'integrations_admin.view',
            title: 'Integration health',
          },
        },
        {
          path: 'platform/ai',
          name: 'platform.ai.overview',
          component: () => import('@/pages/platform/ai/AiOverviewPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', title: 'AI overview' },
        },
        {
          path: 'platform/ai/providers',
          name: 'platform.ai.providers',
          component: () => import('@/pages/platform/ai/AiProvidersPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', title: 'AI providers' },
        },
        {
          path: 'platform/ai/routing',
          name: 'platform.ai.routing',
          component: () => import('@/pages/platform/ai/AiRoutingPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', title: 'AI routing' },
        },
        {
          path: 'platform/ai/prompts',
          name: 'platform.ai.prompts',
          component: () => import('@/pages/platform/ai/AiPromptsPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', title: 'AI prompts' },
        },
        {
          path: 'platform/ai/usage',
          name: 'platform.ai.usage',
          component: () => import('@/pages/platform/ai/AiUsagePage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', title: 'AI usage' },
        },
        {
          path: 'platform/ai/activity',
          name: 'platform.ai.activity',
          component: () => import('@/pages/platform/ai/AiActivityPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', title: 'AI activity' },
        },
        {
          path: 'platform/audit',
          name: 'platform.audit',
          component: () => import('@/pages/audit/AuditPage.vue'),
          props: { platform: true },
          meta: { requiresPlatform: true, permission: 'audit.view', title: 'Audit log' },
        },
        {
          path: 'platform/automation-templates',
          name: 'platform.automation-templates',
          component: () => import('@/pages/platform/AutomationTemplatesPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'automation.view',
            title: 'Automation templates',
          },
        },
        {
          path: 'platform/notification-campaigns',
          name: 'platform.notification-campaigns',
          component: () => import('@/pages/platform/NotificationCampaignsPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'notifications.view',
            title: 'Notification campaigns',
          },
        },
        {
          path: 'platform/email-templates',
          name: 'platform.email-templates',
          component: () => import('@/pages/platform/EmailTemplatesPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'notifications.view',
            title: 'Email templates',
          },
        },
        {
          path: 'platform/notification-deliveries',
          name: 'platform.notification-deliveries',
          component: () => import('@/pages/platform/NotificationDeliveryMonitorPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'notifications.view',
            title: 'Delivery monitoring',
          },
        },
        /*
         * Platform settings is one destination with a section rail. Each child
         * carries its own permission so the guard matches the server: security
         * and maintenance need the security grant, features need the feature
         * grant, everything else needs the configuration view grant.
         */
        {
          path: 'platform/settings',
          component: () => import('@/pages/platform/settings/PlatformSettingsLayout.vue'),
          meta: { requiresPlatform: true, title: 'Platform settings' },
          children: [
            {
              path: '',
              name: 'platform.settings',
              component: () => import('@/pages/platform/settings/PlatformSettingsHomePage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'Platform settings' },
            },
            {
              path: 'general',
              name: 'platform.settings.general',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'general' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'General settings' },
            },
            {
              path: 'localization',
              name: 'platform.settings.localization',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'localization' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'Localization settings' },
            },
            {
              path: 'ai',
              name: 'platform.settings.ai',
              component: () => import('@/pages/platform/settings/PlatformSettingsAiPage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'AI settings' },
            },
            {
              path: 'payments',
              name: 'platform.settings.payments',
              component: () => import('@/pages/platform/settings/PlatformSettingsPaymentsPage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'Payment settings' },
            },
            {
              path: 'whatsapp',
              name: 'platform.settings.whatsapp',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'whatsapp' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'WhatsApp settings' },
            },
            {
              path: 'email',
              name: 'platform.settings.email',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'email' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'Email settings' },
            },
            {
              path: 'storage',
              name: 'platform.settings.storage',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'storage' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'Storage settings' },
            },
            {
              path: 'security',
              name: 'platform.settings.security',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'security' },
              meta: { requiresPlatform: true, permission: 'platform_security.view', title: 'Security settings' },
            },
            {
              path: 'features',
              name: 'platform.settings.features',
              component: () => import('@/pages/platform/settings/PlatformSettingsFeaturesPage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_features.view', title: 'Platform features' },
            },
            {
              path: 'maintenance',
              name: 'platform.settings.maintenance',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'maintenance' },
              meta: { requiresPlatform: true, permission: 'platform_security.view', title: 'Maintenance' },
            },
            {
              path: 'health',
              name: 'platform.settings.health',
              component: () => import('@/pages/platform/settings/PlatformSettingsHealthPage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'Integration health' },
            },
            {
              path: 'history',
              name: 'platform.settings.history',
              component: () => import('@/pages/platform/settings/PlatformSettingsHistoryPage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'Configuration history' },
            },
            {
              path: 'infrastructure',
              name: 'platform.settings.infrastructure',
              component: () => import('@/pages/platform/settings/PlatformSettingsInfrastructurePage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', title: 'Infrastructure' },
            },
          ],
        },
        {
          path: 'pricing-plans',
          name: 'platform.pricing-plans',
          component: () => import('@/pages/platform/PricingPlansPage.vue'),
          meta: { requiresPlatform: true, title: 'Pricing plans' },
        },
        {
          path: 'faq-entries',
          name: 'platform.faq-entries',
          component: () => import('@/pages/platform/FaqEntriesPage.vue'),
          meta: { requiresPlatform: true, title: 'Help & FAQ' },
        },
        {
          path: 'content-pages',
          name: 'platform.content-pages',
          component: () => import('@/pages/platform/ContentPagesPage.vue'),
          meta: { requiresPlatform: true, title: 'Content pages' },
        },
        {
          path: 'waitlist-entries',
          name: 'platform.waitlist-entries',
          component: () => import('@/pages/platform/WaitlistEntriesPage.vue'),
          meta: { requiresPlatform: true, title: 'Waitlist' },
        },
        {
          path: 'contact-messages',
          name: 'platform.contact-messages',
          component: () => import('@/pages/platform/ContactMessagesPage.vue'),
          meta: { requiresPlatform: true, title: 'Contact messages' },
        },
        {
          path: 'newsletter-subscribers',
          name: 'platform.newsletter-subscribers',
          component: () => import('@/pages/platform/NewsletterSubscribersPage.vue'),
          meta: { requiresPlatform: true, title: 'Newsletter subscribers' },
        },
        {
          path: 'newsletters',
          name: 'platform.newsletters',
          component: () => import('@/pages/platform/NewslettersPage.vue'),
          meta: { requiresPlatform: true, title: 'Newsletter' },
        },
        {
          path: 'newsletters/new',
          name: 'platform.newsletters.create',
          component: () => import('@/pages/platform/NewsletterFormPage.vue'),
          meta: { requiresPlatform: true, title: 'New edition' },
        },
        {
          path: 'newsletters/:id/edit',
          name: 'platform.newsletters.edit',
          component: () => import('@/pages/platform/NewsletterFormPage.vue'),
          meta: { requiresPlatform: true, title: 'Edit edition' },
        },
        /*
         * Help Center administration: Dukavo's own product documentation.
         * Mirrors the FAQ/newsletter convention — platform role only, no
         * tenant permissions apply. The form route is declared before the
         * bound edit route so `new` is never parsed as an id.
         */
        {
          path: 'help-center',
          name: 'platform.help-center.overview',
          component: () => import('@/pages/platform/HelpCenterOverviewPage.vue'),
          meta: { requiresPlatform: true, title: 'Help Center' },
        },
        {
          path: 'help-center/categories',
          name: 'platform.help-center.categories',
          component: () => import('@/pages/platform/HelpCategoriesPage.vue'),
          meta: { requiresPlatform: true, title: 'Help categories' },
        },
        {
          path: 'help-center/articles',
          name: 'platform.help-center.articles',
          component: () => import('@/pages/platform/HelpArticlesPage.vue'),
          meta: { requiresPlatform: true, title: 'Help articles' },
        },
        {
          path: 'help-center/articles/new',
          name: 'platform.help-center.articles.create',
          component: () => import('@/pages/platform/HelpArticleFormPage.vue'),
          meta: { requiresPlatform: true, title: 'New help article' },
        },
        {
          path: 'help-center/articles/:id/edit',
          name: 'platform.help-center.articles.edit',
          component: () => import('@/pages/platform/HelpArticleFormPage.vue'),
          meta: { requiresPlatform: true, title: 'Edit help article' },
        },
        {
          path: 'help-center/tags',
          name: 'platform.help-center.tags',
          component: () => import('@/pages/platform/HelpTagsPage.vue'),
          meta: { requiresPlatform: true, title: 'Help tags' },
        },
        {
          path: 'help-center/feedback',
          name: 'platform.help-center.feedback',
          component: () => import('@/pages/platform/HelpFeedbackReviewPage.vue'),
          meta: { requiresPlatform: true, title: 'Help feedback' },
        },
        {
          path: 'help-center/analytics',
          name: 'platform.help-center.analytics',
          component: () => import('@/pages/platform/HelpAnalyticsPage.vue'),
          meta: { requiresPlatform: true, title: 'Help analytics' },
        },
      ],
    },
    {
      path: '/403',
      name: 'errors.forbidden',
      component: ForbiddenPage,
      meta: { title: 'Forbidden' },
    },
    {
      path: '/500',
      name: 'errors.fatal',
      component: ErrorPage,
      meta: { title: 'Something went wrong' },
    },
  ],
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) {
      return { el: to.hash, top: 96, behavior: 'smooth' }
    }
    return { top: 0 }
  },
})

router.afterEach((to) => {
  if (typeof document === 'undefined') return
  const title = to.meta.title
  document.title = !title || title === 'Dukavo' ? 'Dukavo' : `${title} · Dukavo`
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  // The first navigation settles whether a session exists; everything after can
  // be answered from the booted session.
  if (!auth.initialised) {
    await auth.bootstrap()
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return {
      name: 'auth.login',
      query: { redirect: to.fullPath },
    }
  }

  // Guest-only surfaces include the waitlist: an account that already exists
  // must never be asked to join it again. The destination is derived from the
  // account, not from whichever public page happened to be open.
  if (to.meta.guest && auth.isAuthenticated) {
    if (auth.isPlatformUser && auth.activeTenant) {
      await auth.enterPlatformMode()
    }
    return auth.homeDestination
  }

  if (!auth.isAuthenticated) {
    return true
  }

  const home = auth.homeDestination

  // Invitations are accepted by setting a password. Until then the account can
  // prove who it is but cannot enter a workspace or the platform surfaces.
  if (auth.user?.status === 'invited' || auth.user?.status === 'suspended') {
    if (to.name !== 'auth.verify-email' && to.name !== ACCOUNT_STATUS_ROUTE) {
      return home
    }
  }

  // Onboarding is only for an active account with no workspace. Anyone who
  // already has one is sent to the section their permissions actually open.
  if (to.name === ONBOARDING_ROUTE && home.name !== ONBOARDING_ROUTE) {
    return home
  }

  if (to.meta.requiresPlatform && !auth.isPlatformUser) {
    return { name: 'errors.forbidden' }
  }

  // A merchant page needs a workspace in context. If booting produced no active
  // workspace, the account's real home is onboarding, an account-status page,
  // or the platform overview — never a tenant route that would fail every call.
  if (to.meta.permission && !auth.activeTenant && !to.meta.requiresPlatform) {
    return home
  }

  if (to.meta.permission && !auth.can(to.meta.permission)) {
    return { name: 'errors.forbidden' }
  }

  return true
})

// A session that dies mid-use (401 under active navigation) lands on the sign-in
// screen, carrying the reason so the form can explain itself.
onUnauthorized(() => {
  const auth = useAuthStore()
  auth.clear()
  if (router.currentRoute.value.name !== 'auth.login') {
    void router.push({ name: 'auth.login', query: { reason: 'expired' } })
  }
})

export default router