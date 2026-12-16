import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { onUnauthorized } from '@/lib/axiosClient'
import { ACCOUNT_STATUS_ROUTE, ONBOARDING_ROUTE } from '@/lib/authDestination'
import {
  INFRASTRUCTURE_CHILD_ROUTES,
  INFRASTRUCTURE_DEFAULT_CHILD,
  INFRASTRUCTURE_OVERVIEW_ROUTE,
} from '@/lib/platformInfrastructure'
import AuthLayout from '@/layouts/AuthLayout.vue'
import DashboardLayout from '@/layouts/DashboardLayout.vue'
import MarketingLayout from '@/layouts/MarketingLayout.vue'

import LoginPage from '@/pages/auth/LoginPage.vue'
import GoogleCallbackPage from '@/pages/auth/GoogleCallbackPage.vue'
import RegisterPage from '@/pages/auth/RegisterPage.vue'
import RegistrationStatusPage from '@/pages/auth/RegistrationStatusPage.vue'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage.vue'
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage.vue'
import VerifyEmailPage from '@/pages/auth/VerifyEmailPage.vue'
import OnboardingPage from '@/pages/auth/OnboardingPage.vue'
import AccountStatusPage from '@/pages/auth/AccountStatusPage.vue'

import HomePage from '@/pages/marketing/HomePage.vue'
import FeaturesPage from '@/pages/marketing/FeaturesPage.vue'
import HowItWorksPage from '@/pages/marketing/HowItWorksPage.vue'
import PricingPage from '@/pages/marketing/PricingPage.vue'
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
    /** Merchant-owned facet; hidden and blocked for platform accounts. */
    requiresMerchant?: boolean
    /** i18n message key for the localized page title (topbar, browser tab, breadcrumbs). */
    titleKey?: import('@/i18n/en').MessageKey
    /** Falls back through these keys when a detail route has no id in its params. */
    titleKeys?: Record<string, import('@/i18n/en').MessageKey>
    /** Route param interpolated into a detail title such as “Order {value}”. */
    titleParam?: string
    /** i18n key for the parent breadcrumb; defaults to titleKey. */
    breadcrumbKey?: import('@/i18n/en').MessageKey
    /** Route param used for the breadcrumb label when it resolves to a detail key. */
    breadcrumbParam?: string
    /** Feature flag consulted by the tenant-switch route resolver. */
    feature?: string
    /** Suppresses the shared footer's newsletter card on pages that carry their own. */
    hideFooterNewsletter?: boolean
    /** Accounts, transactional and utility pages are excluded from search indexes. */
    noindex?: boolean
    /** Gives an auth-layout page the wider form column (onboarding). */
    wide?: boolean
    /** Uses the shared authentication chrome (also used to hide DEV debug tools). */
    layout?: 'auth'
    /** Shows the anonymous website assistant on public marketing pages only. */
    publicAssistant?: boolean
  }
}

/** The integration centre's tabs share one rail; only the body changes. */
const infrastructureChildComponents = {
  email: () => import('@/pages/platform/settings/PlatformSettingsInfrastructureEmailPage.vue'),
  storage: () => import('@/pages/platform/settings/PlatformSettingsInfrastructureStoragePage.vue'),
  health: () => import('@/pages/platform/settings/PlatformSettingsInfrastructureHealthPage.vue'),
  history: () => import('@/pages/platform/settings/PlatformSettingsInfrastructureHistoryPage.vue'),
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: MarketingLayout,
      meta: { publicAssistant: true },
      children: [
        {
          path: '',
          name: 'marketing.home',
          component: HomePage,
          // The landing page has no newsletter block of its own, so the
          // footer's signup stays visible here.
          meta: { titleKey: 'app.name' },
        },
        { path: 'features', name: 'marketing.features', component: FeaturesPage, meta: { titleKey: 'marketing.features.title', publicAssistant: true } },
        { path: 'how-it-works', name: 'marketing.how-it-works', component: HowItWorksPage, meta: { titleKey: 'marketing.how.title', publicAssistant: true } },
        { path: 'pricing', name: 'marketing.pricing', component: PricingPage, meta: { titleKey: 'pricing.title', publicAssistant: true } },
        { path: 'contact', name: 'marketing.contact', component: ContactPage, meta: { titleKey: 'contact.title', publicAssistant: true } },
        { path: 'about', name: 'marketing.about', component: AboutPage, meta: { titleKey: 'about.title', publicAssistant: true } },
        { path: 'blog', name: 'marketing.blog', component: BlogPage, meta: { titleKey: 'blog.title', publicAssistant: true } },
        {
          path: 'blog/:slug',
          name: 'marketing.blog.article',
          component: BlogArticlePage,
          meta: { titleKey: 'pageTitle.blogArticle', titleParam: 'slug', publicAssistant: true },
        },
        { path: 'help', name: 'marketing.help', component: HelpPage, meta: { titleKey: 'pageTitle.help', publicAssistant: true } },
        {
          path: 'help/categories/:slug',
          name: 'marketing.help.category',
          component: () => import('@/pages/marketing/HelpCategoryPage.vue'),
          meta: { titleKey: 'help.title', publicAssistant: true },
        },
        {
          path: 'help/articles/:slug',
          name: 'marketing.help.article',
          component: () => import('@/pages/marketing/HelpArticlePage.vue'),
          meta: { titleKey: 'help.title', publicAssistant: true },
        },
        {
          path: 'unsubscribe/:token?',
          name: 'marketing.unsubscribe',
          component: () => import('@/pages/marketing/UnsubscribePage.vue'),
          meta: { titleKey: 'unsubscribe.title', hideFooterNewsletter: true, noindex: true, publicAssistant: true },
        },
        { path: 'terms', name: 'marketing.terms', component: TermsPage, meta: { titleKey: 'marketing.footer.terms', publicAssistant: true } },
        { path: 'privacy', name: 'marketing.privacy', component: PrivacyPage, meta: { titleKey: 'marketing.footer.privacy', publicAssistant: true } },
        { path: 'acceptable-use', name: 'marketing.acceptable-use', component: AcceptableUsePage, meta: { titleKey: 'pageTitle.acceptableUse', publicAssistant: true } },
        // The old one-feature pages duplicated the capabilities list with less
        // depth. Keep their URLs alive as anchors into the grouped features page.
        { path: 'features/products', redirect: { name: 'marketing.features', hash: '#catalogue' } },
        { path: 'features/inventory', redirect: { name: 'marketing.features', hash: '#catalogue' } },
        { path: 'features/bundles', redirect: { name: 'marketing.features', hash: '#catalogue' } },
        { path: 'features/orders', redirect: { name: 'marketing.features', hash: '#sales' } },
        {
          path: 'download',
          name: 'marketing.download',
          component: () => import('@/pages/marketing/DownloadPage.vue'),
          meta: { titleKey: 'download.title', publicAssistant: true },
        },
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
          meta: { titleKey: 'pageTitle.notFound', hideFooterNewsletter: true, noindex: true },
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
          meta: { titleKey: 'pageTitle.shop' },
        },
        {
          path: 'products',
          name: 'storefront.products',
          component: () => import('@/pages/shop/StorefrontCataloguePage.vue'),
          meta: { titleKey: 'pageTitle.shop' },
        },
        {
          path: 'products/:productSlug',
          name: 'storefront.product',
          component: () => import('@/pages/shop/StorefrontProductPage.vue'),
          meta: { titleKey: 'pageTitle.shop' },
        },
        {
          path: 'cart',
          name: 'storefront.cart',
          component: () => import('@/pages/shop/StorefrontCartPage.vue'),
          meta: { titleKey: 'shop.cart.title', hideFooterNewsletter: true, noindex: true },
        },
        {
          path: 'checkout',
          name: 'storefront.checkout',
          component: () => import('@/pages/shop/StorefrontCheckoutPage.vue'),
          meta: { titleKey: 'shop.checkout.title', hideFooterNewsletter: true, noindex: true },
        },
        {
          path: 'orders/:token',
          name: 'storefront.order',
          component: () => import('@/pages/shop/StorefrontOrderPage.vue'),
          meta: { titleKey: 'shop.order.title', hideFooterNewsletter: true, noindex: true },
        },
        {
          path: 'track',
          name: 'storefront.track',
          component: () => import('@/pages/shop/StorefrontTrackPage.vue'),
          meta: { titleKey: 'shop.track.title', hideFooterNewsletter: true, noindex: true },
        },
      ],
    },
    {
      path: '/',
      component: AuthLayout,
      meta: { guest: true, layout: 'auth', noindex: true },
      children: [
        { path: 'login', name: 'auth.login', component: LoginPage, meta: { titleKey: 'pageTitle.signIn' } },
        {
          path: 'auth/google/callback',
          name: 'auth.google-callback',
          component: GoogleCallbackPage,
          meta: { titleKey: 'pageTitle.signIn' },
        },
        {
          path: 'register',
          name: 'auth.register',
          component: RegisterPage,
          meta: { titleKey: 'register.title', wide: true },
        },
        {
          path: 'registration-status',
          name: 'registration.status',
          component: RegistrationStatusPage,
          meta: { titleKey: 'registrationStatus.title' },
        },
        {
          path: 'forgot-password',
          name: 'auth.forgot-password',
          component: ForgotPasswordPage,
          meta: { titleKey: 'pageTitle.resetPassword' },
        },
        {
          path: 'reset-password',
          name: 'auth.reset-password',
          component: ResetPasswordPage,
          meta: { titleKey: 'pageTitle.resetPassword' },
        },
      ],
    },
    {
      path: '/',
      component: AuthLayout,
      meta: { layout: 'auth', noindex: true },
      children: [
        {
          path: 'onboarding',
          name: ONBOARDING_ROUTE,
          component: OnboardingPage,
          meta: { requiresAuth: true, titleKey: 'onboarding.title' },
        },
        {
          path: 'account-status',
          name: ACCOUNT_STATUS_ROUTE,
          component: AccountStatusPage,
          meta: { titleKey: 'pageTitle.accountStatus' },
        },
        {
          path: 'welcome',
          name: 'onboarding.preferences',
          component: () => import('@/pages/onboarding/PreferencesOnboardingPage.vue'),
          meta: { requiresAuth: true, titleKey: 'pageTitle.confirmPreferences', wide: true },
        },
        {
          // Signed links carry their own authority; a session must not be
          // required just to open the verification result.
          path: 'verify-email',
          name: 'auth.verify-email',
          component: VerifyEmailPage,
          meta: { titleKey: 'pageTitle.verifyEmail' },
        },
        {
          // Invitation emails link here (`TenantInvitationService`). The token
          // is the authority and the invited email a second factor, so neither
          // a session nor the guest-only redirect may stand in front of it.
          path: 'accept-invitation',
          name: 'auth.accept-invitation',
          component: () => import('@/pages/auth/AcceptInvitationPage.vue'),
          meta: { titleKey: 'invitation.eyebrow' },
        },
      ],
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
          meta: { permission: 'dashboard.view', titleKey: 'dashboard.title' },
        },
        {
          path: 'profit',
          name: 'profit.index',
          component: () => import('@/pages/profit/ProfitPage.vue'),
          meta: { permission: 'profit.view', titleKey: 'profit.title' },
        },
        {
          path: 'analytics',
          name: 'analytics.index',
          component: () => import('@/pages/analytics/AnalyticsPage.vue'),
          meta: { permission: 'dashboard.view', titleKey: 'analytics.title' },
        },
        {
          path: 'finance',
          name: 'finance.overview',
          component: () => import('@/pages/finance/FinanceOverviewPage.vue'),
          meta: { permission: 'finance.view', titleKey: 'finance.title' },
        },
        {
          path: 'finance/expenses',
          name: 'finance.expenses',
          component: () => import('@/pages/finance/ExpenseListPage.vue'),
          meta: { permission: 'expenses.view', titleKey: 'expenses.title' },
        },
        {
          path: 'finance/settlements',
          name: 'finance.settlements',
          component: () => import('@/pages/finance/SettlementListPage.vue'),
          meta: { permission: 'finance.view', titleKey: 'settlements.title' },
        },
        {
          path: 'finance/settlements/:id',
          name: 'finance.settlements.show',
          component: () => import('@/pages/finance/SettlementDetailPage.vue'),
          meta: {
            permission: 'finance.view',
            titleKey: 'pageTitle.settlementDetail',
            breadcrumbKey: 'settlements.title',
            titleParam: 'id',
          },
        },
        {
          path: 'finance/payouts',
          name: 'finance.payouts',
          component: () => import('@/pages/finance/PayoutListPage.vue'),
          meta: { permission: 'finance.view', titleKey: 'payouts.title' },
        },
        {
          path: 'products',
          name: 'catalogue.products',
          component: () => import('@/pages/products/ProductListPage.vue'),
          meta: { permission: 'products.view', titleKey: 'products.title' },
        },
        {
          path: 'products/new',
          name: 'catalogue.products.create',
          component: () => import('@/pages/products/ProductFormPage.vue'),
          meta: { permission: 'products.create', titleKey: 'pageTitle.newProduct', breadcrumbKey: 'products.title' },
        },
        {
          path: 'products/:slug',
          name: 'catalogue.products.show',
          component: () => import('@/pages/products/ProductDetailPage.vue'),
          meta: { permission: 'products.view', titleKey: 'pageTitle.productDetail', breadcrumbKey: 'products.title', titleParam: 'slug' },
        },
        {
          path: 'products/:slug/edit',
          name: 'catalogue.products.edit',
          component: () => import('@/pages/products/ProductFormPage.vue'),
          meta: { permission: 'products.update', titleKey: 'pageTitle.editProduct', breadcrumbKey: 'products.title', titleParam: 'slug' },
        },
        {
          path: 'bundles',
          name: 'catalogue.bundles',
          component: () => import('@/pages/bundles/BundlesPage.vue'),
          meta: { permission: 'products.view', titleKey: 'bundles.title' },
        },
        {
          path: 'categories',
          name: 'catalogue.categories',
          component: () => import('@/pages/categories/CategoriesPage.vue'),
          meta: { permission: 'categories.view', titleKey: 'categories.title' },
        },
        {
          path: 'inventory',
          name: 'inventory.index',
          component: () => import('@/pages/inventory/InventoryPage.vue'),
          meta: { permission: 'inventory.view', titleKey: 'inventory.title' },
        },
        {
          path: 'customers',
          name: 'customers.index',
          component: () => import('@/pages/customers/CustomerListPage.vue'),
          meta: { permission: 'customers.view', titleKey: 'customers.title' },
        },
        {
          path: 'customers/:id',
          name: 'customers.show',
          component: () => import('@/pages/customers/CustomerDetailPage.vue'),
          meta: { permission: 'customers.view', titleKey: 'pageTitle.customerDetail', breadcrumbKey: 'customers.title', titleParam: 'id' },
        },
        {
          path: 'orders',
          name: 'orders.index',
          component: () => import('@/pages/orders/OrderListPage.vue'),
          meta: { permission: 'orders.view', titleKey: 'orders.title' },
        },
        {
          path: 'orders/new',
          name: 'orders.create',
          component: () => import('@/pages/orders/OrderCreatePage.vue'),
          meta: { permission: 'orders.create', titleKey: 'pageTitle.orderCreate', breadcrumbKey: 'orders.title' },
        },
        {
          path: 'orders/:orderNumber',
          name: 'orders.show',
          component: () => import('@/pages/orders/OrderDetailPage.vue'),
          meta: { permission: 'orders.view', titleKey: 'pageTitle.orderDetail', breadcrumbKey: 'orders.title', titleParam: 'orderNumber' },
        },
        {
          path: 'orders/:orderNumber/returns/new',
          name: 'returns.create',
          component: () => import('@/pages/returns/ReturnCreatePage.vue'),
          meta: { permission: 'returns.create', titleKey: 'pageTitle.returnCreate', breadcrumbKey: 'orders.title', titleParam: 'orderNumber' },
        },
        {
          path: 'returns',
          name: 'returns.index',
          component: () => import('@/pages/returns/ReturnListPage.vue'),
          meta: { permission: 'returns.view', titleKey: 'returns.title' },
        },
        {
          path: 'returns/policy',
          name: 'returns.policy',
          component: () => import('@/pages/returns/ReturnPolicyPage.vue'),
          meta: { permission: 'returns.view', titleKey: 'returns.policy.title', breadcrumbKey: 'returns.title' },
        },
        {
          path: 'returns/:id',
          name: 'returns.show',
          component: () => import('@/pages/returns/ReturnDetailPage.vue'),
          meta: { permission: 'returns.view', titleKey: 'pageTitle.returnDetail', breadcrumbKey: 'returns.title', titleParam: 'id' },
        },
        {
          path: 'recovery',
          name: 'recovery.index',
          component: () => import('@/pages/recovery/RecoveryPage.vue'),
          meta: { permission: 'recovery.view', titleKey: 'recovery.title' },
        },
        {
          path: 'automations',
          name: 'automation.index',
          component: () => import('@/pages/automation/AutomationsPage.vue'),
          meta: { permission: 'automation.view', titleKey: 'automation.title' },
        },
        {
          path: 'conversations',
          name: 'conversations.index',
          component: () => import('@/pages/conversations/ConversationsPage.vue'),
          meta: { permission: 'conversations.view', titleKey: 'conversations.title' },
        },
        {
          path: 'whatsapp',
          name: 'whatsapp.index',
          component: () => import('@/pages/whatsapp/WhatsappPage.vue'),
          meta: { permission: 'whatsapp.view', titleKey: 'whatsapp.title' },
        },
        {
          path: 'integrations',
          name: 'integrations.index',
          component: () => import('@/pages/integrations/IntegrationsPage.vue'),
          meta: { permission: 'integrations.view', titleKey: 'integrations.title' },
        },
        /*
         * Dukavo Connect and its Calendar surface. The nav reaches both directly;
         * a workspace must be selected because these are tenant-scoped APIs.
         */
        {
          path: 'connect',
          name: 'connect.index',
          component: () => import('@/pages/connect/ConnectMarketplacePage.vue'),
          meta: { permission: 'integrations.view', titleKey: 'connect.title' },
        },
        {
          path: 'connect/guides',
          name: 'connect.guides',
          component: () => import('@/pages/connect/ConnectGuidesPage.vue'),
          meta: { permission: 'integrations.view', titleKey: 'connect.guides.title', breadcrumbKey: 'connect.title' },
        },
        {
          path: 'connect/health',
          name: 'connect.health',
          component: () => import('@/pages/connect/ConnectHealthPage.vue'),
          meta: { permission: 'integrations.view', titleKey: 'connect.health.title', breadcrumbKey: 'connect.title' },
        },
        {
          path: 'connect/connections',
          name: 'connect.connections',
          component: () => import('@/pages/connect/ConnectConnectionsPage.vue'),
          meta: { permission: 'integrations.view', titleKey: 'connect.connectionsTitle', breadcrumbKey: 'connect.title' },
        },
        {
          path: 'connect/policy',
          name: 'connect.policy',
          component: () => import('@/pages/connect/ConnectPolicyPage.vue'),
          meta: { permission: 'integrations.view', titleKey: 'connect.policy.title', breadcrumbKey: 'connect.title' },
        },
        {
          path: 'connect/usage',
          name: 'connect.usage',
          component: () => import('@/pages/connect/ConnectUsagePage.vue'),
          meta: { permission: 'integrations.view', titleKey: 'connect.usage.title', breadcrumbKey: 'connect.title' },
        },
        {
          path: 'connect/quotas',
          name: 'connect.quotas',
          component: () => import('@/pages/connect/ConnectQuotaPage.vue'),
          meta: { permission: 'integrations.view', titleKey: 'connect.quota.title', breadcrumbKey: 'connect.title' },
        },
        {
          path: 'connect/calendar',
          name: 'connect.calendar',
          component: () => import('@/pages/connect/CalendarPage.vue'),
          meta: { permission: 'integrations.view', titleKey: 'connect.calendar.title' },
        },
        {
          path: 'connect/providers/:provider',
          name: 'connect.providers.show',
          component: () => import('@/pages/connect/ConnectProviderPage.vue'),
          meta: { permission: 'integrations.view', titleKey: 'pageTitle.connectProvider', breadcrumbKey: 'connect.title', titleParam: 'provider' },
        },
        {
          path: 'setup',
          name: 'setup.index',
          component: () => import('@/pages/onboarding/SetupWizardPage.vue'),
          meta: { permission: 'settings.view', titleKey: 'setup.title' },
        },
        {
          path: 'data/imports',
          name: 'data.imports',
          component: () => import('@/pages/data/DataImportsPage.vue'),
          meta: { permission: 'data_import.view', titleKey: 'dataImports.title' },
        },
        {
          path: 'data/exports',
          name: 'data.exports',
          component: () => import('@/pages/data/DataExportsPage.vue'),
          meta: { permission: 'data_export.view', titleKey: 'pageTitle.dataExports' },
        },
        {
          path: 'stores',
          name: 'stores.index',
          component: () => import('@/pages/stores/StoresPage.vue'),
          meta: { permission: 'stores.view', titleKey: 'stores.title' },
        },
        {
          path: 'storefront',
          name: 'storefrontAdmin.index',
          component: () => import('@/pages/storefront/StorefrontSettingsPage.vue'),
          meta: { permission: 'storefront.view', titleKey: 'shop.admin.storefront.title' },
        },
        {
          path: 'shipping',
          name: 'shippingAdmin.index',
          component: () => import('@/pages/shipping/ShippingZonesPage.vue'),
          meta: { permission: 'shipping.view', titleKey: 'shop.admin.shipping.title' },
        },
        {
          path: 'payments',
          name: 'paymentAdmin.index',
          component: () => import('@/pages/payments/PaymentSettingsPage.vue'),
          meta: { permission: 'payments.view', titleKey: 'shop.admin.payments.title' },
        },
        {
          path: 'users',
          name: 'users.index',
          component: () => import('@/pages/users/UsersPage.vue'),
          meta: { permission: 'users.view', titleKey: 'users.title' },
        },
        {
          path: 'roles',
          name: 'roles.index',
          component: () => import('@/pages/roles/RolesPage.vue'),
          meta: { permission: 'roles.view', titleKey: 'roles.title' },
        },
        {
          path: 'ai/assistant',
          name: 'assistant.merchant',
          component: () => import('@/pages/ai/AssistantPage.vue'),
          props: { scope: 'merchant' },
          meta: { permission: 'ai.use', titleKey: 'assistant.title' },
        },
        {
          path: 'ai/sales/approvals',
          name: 'ai-sales-approvals',
          component: () => import('@/pages/ai/SalesApprovalsPage.vue'),
          meta: { permission: 'ai_sales.view', titleKey: 'ai.salesApprovals.title' },
        },
        {
          path: 'ai/sales/analytics',
          name: 'ai-sales-analytics',
          component: () => import('@/pages/ai/SalesAnalyticsPage.vue'),
          meta: { permission: 'ai_sales.view', titleKey: 'pageTitle.salesAnalytics' },
        },
        {
          path: 'ai/sales/settings',
          name: 'ai-sales-settings',
          component: () => import('@/pages/ai/SalesSettingsPage.vue'),
          meta: { permission: 'ai_sales.view', titleKey: 'pageTitle.salesAiSettings' },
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
          meta: { permission: 'ai_settings.view', titleKey: 'aiSettings.title' },
        },
        {
          path: 'audit',
          name: 'audit.index',
          component: () => import('@/pages/audit/AuditPage.vue'),
          meta: { permission: 'audit.view', titleKey: 'audit.title' },
        },
        {
          path: 'notifications',
          name: 'notifications.index',
          component: () => import('@/pages/notifications/NotificationsPage.vue'),
          meta: { titleKey: 'notifications.center.title' },
        },
        {
          path: 'profile',
          name: 'profile.index',
          component: () => import('@/pages/profile/ProfilePage.vue'),
          meta: { titleKey: 'profile.title' },
        },
        {
          path: 'settings',
          component: () => import('@/pages/settings/SettingsLayout.vue'),
          meta: { titleKey: 'settings.title' },
          children: [
            {
              path: '',
              name: 'settings.index',
              component: () => import('@/pages/settings/SettingsPage.vue'),
              meta: { titleKey: 'settings.title' },
            },
            {
              path: 'security',
              name: 'settings.security',
              component: () => import('@/pages/settings/SecurityPage.vue'),
              meta: { titleKey: 'pageTitle.securitySettings' },
            },
            {
              path: 'notifications',
              name: 'settings.notifications',
              component: () => import('@/pages/settings/NotificationsPage.vue'),
              meta: { titleKey: 'notifications.center.title' },
            },
            {
              path: 'workspace',
              name: 'settings.workspace',
              component: () => import('@/pages/settings/WorkspaceSettingsPage.vue'),
              meta: { titleKey: 'app.workspace', permission: 'settings.view', requiresMerchant: true },
            },
          ],
        },
        {
          // The one place a merchant decides what AI may do and when. It lives
          // at a settings URL but keeps its own full-width layout; the sidebar
          // links it under AI & Automation and the settings tabs link by name.
          path: 'settings/ai-control',
          name: 'settings.ai-control',
          component: () => import('@/pages/settings/AiControlPage.vue'),
          meta: { titleKey: 'aiControl.title', permission: 'ai_settings.view', requiresMerchant: true },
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
          meta: { titleKey: 'helpCenter.title' },
        },
        {
          path: 'support/categories/:slug',
          name: 'support.category',
          component: () => import('@/pages/support/SupportCategoryPage.vue'),
          meta: { titleKey: 'helpCenter.title' },
        },
        {
          path: 'support/articles/:slug',
          name: 'support.article',
          component: () => import('@/pages/support/SupportArticlePage.vue'),
          meta: { titleKey: 'helpCenter.title' },
        },
        {
          path: 'overview',
          name: 'platform.commandCenter',
          component: () => import('@/pages/platform/PlatformCommandCenterPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'platform.command.title' },
        },
        {
          path: 'platform',
          name: 'platform.dashboard',
          component: () => import('@/pages/platform/PlatformOverviewPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'platform.overview.title' },
        },
        {
          path: 'platform/analytics',
          name: 'platform.analytics.overview',
          component: () => import('@/pages/platform/analytics/AnalyticsOverviewPage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.view', titleKey: 'pageTitle.platformAnalyticsOverview' },
        },
        {
          path: 'platform/analytics/website',
          name: 'platform.analytics.website',
          component: () => import('@/pages/platform/analytics/AnalyticsWebsitePage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.view', titleKey: 'pageTitle.platformAnalyticsWebsite' },
        },
        {
          path: 'platform/analytics/sources',
          name: 'platform.analytics.sources',
          component: () => import('@/pages/platform/analytics/AnalyticsSourcesPage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.view', titleKey: 'pageTitle.platformAnalyticsSources' },
        },
        {
          path: 'platform/analytics/campaigns',
          name: 'platform.analytics.campaigns',
          component: () => import('@/pages/platform/analytics/AnalyticsCampaignsPage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.view', titleKey: 'pageTitle.platformAnalyticsCampaigns' },
        },
        {
          path: 'platform/analytics/funnel',
          name: 'platform.analytics.funnel',
          component: () => import('@/pages/platform/analytics/AnalyticsFunnelPage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.view', titleKey: 'pageTitle.platformAnalyticsFunnel' },
        },
        {
          path: 'platform/analytics/growth',
          name: 'platform.analytics.growth',
          component: () => import('@/pages/platform/analytics/AnalyticsGrowthPage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.view', titleKey: 'pageTitle.platformAnalyticsGrowth' },
        },
        {
          path: 'platform/analytics/product',
          name: 'platform.analytics.product',
          component: () => import('@/pages/platform/analytics/AnalyticsProductPage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.view', titleKey: 'pageTitle.platformAnalyticsProduct' },
        },
        {
          path: 'platform/analytics/ai',
          name: 'platform.analytics.ai',
          component: () => import('@/pages/platform/analytics/AnalyticsAiPage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.view', titleKey: 'pageTitle.platformAnalyticsAi' },
        },
        {
          path: 'platform/analytics/mobile',
          name: 'platform.analytics.mobile',
          component: () => import('@/pages/platform/analytics/AnalyticsMobilePage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.view', titleKey: 'pageTitle.platformAnalyticsMobile' },
        },
        {
          path: 'platform/analytics/settings',
          name: 'platform.analytics.settings',
          component: () => import('@/pages/platform/analytics/AnalyticsSettingsPage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.manage', titleKey: 'pageTitle.platformAnalyticsSettings' },
        },
        {
          path: 'platform/analytics/data',
          name: 'platform.analytics.data',
          component: () => import('@/pages/platform/analytics/AnalyticsDataPage.vue'),
          meta: { requiresPlatform: true, permission: 'analytics.manage', titleKey: 'pageTitle.platformAnalyticsData' },
        },
        {
          path: 'tenants',
          name: 'platform.tenants',
          component: () => import('@/pages/platform/TenantsPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'nav.tenants' },
        },
        {
          path: 'platform/users',
          name: 'platform.users',
          component: () => import('@/pages/platform/PlatformUsersPage.vue'),
          meta: { requiresPlatform: true, permission: 'users.view', titleKey: 'platform.users.title' },
        },
        {
          path: 'platform/roles',
          name: 'platform.roles',
          component: () => import('@/pages/roles/RolesPage.vue'),
          props: { platform: true },
          meta: { requiresPlatform: true, permission: 'roles.view', titleKey: 'platform.roles.title' },
        },
        {
          path: 'platform/app-downloads',
          name: 'platform.app-downloads',
          component: () => import('@/pages/platform/AppDownloadsPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'app_management.view',
            titleKey: 'platform.appDownloads.title',
          },
        },
        {
          path: 'platform/payments',
          name: 'platform.payments',
          component: () => import('@/pages/platform/PaymentCataloguePage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'platform_payments.view',
            titleKey: 'nav.paymentCatalogue',
          },
        },
        {
          path: 'platform/integrations',
          name: 'platform.integrations',
          component: () => import('@/pages/platform/IntegrationsPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'integrations_admin.view',
            titleKey: 'nav.platformIntegrations',
          },
        },
        {
          path: 'platform/connect',
          name: 'platform.connect',
          component: () => import('@/pages/platform/connect/PlatformConnectPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'integrations_admin.view',
            titleKey: 'pageTitle.connectCatalogue',
          },
        },
        {
          path: 'platform/connect/launch-policy',
          name: 'platform.connect.launch-policy',
          component: () => import('@/pages/platform/connect/PlatformConnectLaunchPolicyPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'integrations_admin.view',
            titleKey: 'connect.launchPolicy.title',
            breadcrumbKey: 'pageTitle.connectCatalogue',
          },
        },
        {
          path: 'platform/connect/usage',
          name: 'platform.connect.usage',
          component: () => import('@/pages/platform/connect/PlatformConnectUsagePage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'integrations_admin.view',
            titleKey: 'connect.platformUsage.title',
            breadcrumbKey: 'pageTitle.connectCatalogue',
          },
        },
        {
          path: 'platform/connect/pricing',
          name: 'platform.connect.pricing',
          component: () => import('@/pages/platform/connect/PlatformConnectPricingPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'integrations_admin.view',
            titleKey: 'connect.pricing.title',
            breadcrumbKey: 'pageTitle.connectCatalogue',
          },
        },
        {
          path: 'platform/connect/quotas',
          name: 'platform.connect.quotas',
          component: () => import('@/pages/platform/connect/PlatformConnectQuotaPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'integrations_admin.view',
            titleKey: 'connect.platformQuota.title',
            breadcrumbKey: 'pageTitle.connectCatalogue',
          },
        },
        {
          path: 'platform/connect/:provider',
          name: 'platform.connect.detail',
          component: () => import('@/pages/platform/connect/PlatformConnectDetailPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'integrations_admin.view',
            titleKey: 'pageTitle.connectProviderHealth', breadcrumbKey: 'pageTitle.connectCatalogue', titleParam: 'provider',
          },
        },
        {
          path: 'platform/assistant',
          name: 'assistant.platform',
          component: () => import('@/pages/ai/AssistantPage.vue'),
          props: { scope: 'platform' },
          meta: { requiresPlatform: true, permission: 'ai.use', titleKey: 'pageTitle.platformAssistant' },
        },
        {
          path: 'platform/ai',
          name: 'platform.ai.overview',
          component: () => import('@/pages/platform/ai/AiOverviewPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', titleKey: 'aiAdmin.overview.title' },
        },
        {
          path: 'platform/ai/tenants',
          name: 'platform.ai.tenants',
          component: () => import('@/pages/platform/ai/AiTenantsPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', titleKey: 'pageTitle.aiByTenant' },
        },
        {
          path: 'platform/ai/providers',
          name: 'platform.ai.providers',
          component: () => import('@/pages/platform/ai/AiProvidersPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', titleKey: 'aiAdmin.providers.title' },
        },
        {
          path: 'platform/ai/routing',
          name: 'platform.ai.routing',
          component: () => import('@/pages/platform/ai/AiRoutingPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', titleKey: 'aiAdmin.routing.title' },
        },
        {
          path: 'platform/ai/prompts',
          name: 'platform.ai.prompts',
          component: () => import('@/pages/platform/ai/AiPromptsPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', titleKey: 'aiAdmin.prompts.title' },
        },
        {
          path: 'platform/ai/usage',
          name: 'platform.ai.usage',
          component: () => import('@/pages/platform/ai/AiUsagePage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', titleKey: 'aiAdmin.usage.title' },
        },
        {
          path: 'platform/ai/activity',
          name: 'platform.ai.activity',
          component: () => import('@/pages/platform/ai/AiActivityPage.vue'),
          meta: { requiresPlatform: true, permission: 'ai_admin.view', titleKey: 'aiAdmin.activity.title' },
        },
        {
          path: 'platform/audit',
          name: 'platform.audit',
          component: () => import('@/pages/audit/AuditPage.vue'),
          props: { platform: true },
          meta: { requiresPlatform: true, permission: 'audit.view', titleKey: 'platform.audit.title' },
        },
        {
          path: 'platform/automation-templates',
          name: 'platform.automation-templates',
          component: () => import('@/pages/platform/AutomationTemplatesPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'automation.view',
            titleKey: 'automation.platform.title',
          },
        },
        {
          path: 'platform/notification-campaigns',
          name: 'platform.notification-campaigns',
          component: () => import('@/pages/platform/NotificationCampaignsPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'notifications.view',
            titleKey: 'platform.campaigns.title',
          },
        },
        {
          path: 'platform/email-templates',
          name: 'platform.email-templates',
          component: () => import('@/pages/platform/EmailTemplatesPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'notifications.view',
            titleKey: 'platform.emailTemplates.title',
          },
        },
        {
          path: 'platform/notification-deliveries',
          name: 'platform.notification-deliveries',
          component: () => import('@/pages/platform/NotificationDeliveryMonitorPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'notifications.view',
            titleKey: 'platform.deliveries.title',
          },
        },
        {
          path: 'platform/database',
          name: 'platform.database',
          component: () => import('@/pages/platform/DatabaseReliabilityPage.vue'),
          meta: {
            requiresPlatform: true,
            permission: 'database.view',
            titleKey: 'pageTitle.platformDatabase',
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
          meta: { requiresPlatform: true, titleKey: 'platformSettings.title' },
          children: [
            {
              path: '',
              name: 'platform.settings',
              component: () => import('@/pages/platform/settings/PlatformSettingsHomePage.vue'),
              // The catalogue endpoint is filtered to the caller's grants, so
              // the hub is safe to open with any one settings permission. Each
              // section keeps its own stricter guard.
              meta: { requiresPlatform: true, titleKey: 'platformSettings.title' },
            },
            {
              path: 'general',
              name: 'platform.settings.general',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'general' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.generalSettings' },
            },
            {
              path: 'localization',
              name: 'platform.settings.localization',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'localization' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.localizationSettings' },
            },
            {
              path: 'ai',
              name: 'platform.settings.ai',
              component: () => import('@/pages/platform/settings/PlatformSettingsAiPage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'aiSettings.title' },
            },
            {
              path: 'payments',
              name: 'platform.settings.payments',
              component: () => import('@/pages/platform/settings/PlatformSettingsPaymentsPage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.paymentSettings' },
            },
            {
              path: 'whatsapp',
              name: 'platform.settings.whatsapp',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'whatsapp' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.whatsappSettings' },
            },
            {
              path: 'email',
              name: 'platform.settings.email',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'email' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.emailSettings' },
            },
            {
              path: 'storage',
              name: 'platform.settings.storage',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'storage' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.storageSettings' },
            },
            {
              path: 'firebase',
              name: 'platform.settings.firebase',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'firebase' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.firebaseSettings' },
            },
            {
              path: 'realtime',
              name: 'platform.settings.realtime',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'realtime' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.realtimeSettings' },
            },
            {
              path: 'integrations',
              name: 'platform.settings.integrations',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'integrations' },
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.integrationsSettings' },
            },
            {
              path: 'security',
              name: 'platform.settings.security',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'security' },
              meta: { requiresPlatform: true, permission: 'platform_security.view', titleKey: 'pageTitle.securitySettings' },
            },
            {
              path: 'features',
              name: 'platform.settings.features',
              component: () => import('@/pages/platform/settings/PlatformSettingsFeaturesPage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_features.view', titleKey: 'pageTitle.platformFeatures' },
            },
            {
              path: 'maintenance',
              name: 'platform.settings.maintenance',
              component: () => import('@/pages/platform/settings/PlatformSettingsSectionPage.vue'),
              props: { category: 'maintenance' },
              meta: { requiresPlatform: true, permission: 'platform_security.view', titleKey: 'pageTitle.maintenance' },
            },
            {
              path: 'health',
              name: 'platform.settings.health',
              component: () => import('@/pages/platform/settings/PlatformSettingsHealthPage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'nav.platformIntegrations' },
            },
            {
              path: 'history',
              name: 'platform.settings.history',
              component: () => import('@/pages/platform/settings/PlatformSettingsHistoryPage.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.configurationHistory' },
            },
            {
              path: 'infrastructure',
              name: 'platform.settings.infrastructure',
              component: () => import('@/pages/platform/settings/PlatformSettingsInfrastructureLayout.vue'),
              meta: { requiresPlatform: true, permission: 'platform_settings.view', titleKey: 'pageTitle.infrastructure' },
              children: [
                {
                  path: '',
                  redirect: { name: `platform.settings.infrastructure.${INFRASTRUCTURE_DEFAULT_CHILD}` },
                },
                {
                  path: INFRASTRUCTURE_OVERVIEW_ROUTE.path,
                  name: INFRASTRUCTURE_OVERVIEW_ROUTE.name,
                  component: () => import('@/pages/platform/settings/PlatformSettingsInfrastructurePage.vue'),
                  meta: {
                    requiresPlatform: true,
                    permission: 'platform_settings.view',
                    titleKey: INFRASTRUCTURE_OVERVIEW_ROUTE.titleKey,
                  },
                },
                ...INFRASTRUCTURE_CHILD_ROUTES.map((child) => ({
                  path: child.path,
                  name: child.name,
                  component: infrastructureChildComponents[child.key],
                  meta: {
                    requiresPlatform: true,
                    permission: 'platform_settings.view',
                    titleKey: child.titleKey,
                  },
                })),
              ],
            },
          ],
        },
        {
          path: 'pricing-plans',
          name: 'platform.pricing-plans',
          component: () => import('@/pages/platform/PricingPlansPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'platform.pricing.title' },
        },
        {
          path: 'faq-entries',
          name: 'platform.faq-entries',
          component: () => import('@/pages/platform/FaqEntriesPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'nav.faqEntries' },
        },
        {
          path: 'content-pages',
          name: 'platform.content-pages',
          component: () => import('@/pages/platform/ContentPagesPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'nav.contentPages' },
        },
        {
          path: 'contact-messages',
          name: 'platform.contact-messages',
          component: () => import('@/pages/platform/ContactMessagesPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'nav.contactMessages' },
        },
        {
          path: 'newsletter-subscribers',
          name: 'platform.newsletter-subscribers',
          component: () => import('@/pages/platform/NewsletterSubscribersPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'nav.newsletterSubscribers' },
        },
        {
          path: 'newsletters',
          name: 'platform.newsletters',
          component: () => import('@/pages/platform/NewslettersPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'platform.newsletters.title' },
        },
        {
          path: 'newsletters/new',
          name: 'platform.newsletters.create',
          component: () => import('@/pages/platform/NewsletterFormPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'pageTitle.newEdition' },
        },
        {
          path: 'newsletters/:id/edit',
          name: 'platform.newsletters.edit',
          component: () => import('@/pages/platform/NewsletterFormPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'pageTitle.editEdition' },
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
          meta: { requiresPlatform: true, titleKey: 'nav.helpCenterOverview' },
        },
        {
          path: 'help-center/categories',
          name: 'platform.help-center.categories',
          component: () => import('@/pages/platform/HelpCategoriesPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'nav.helpCategories' },
        },
        {
          path: 'help-center/articles',
          name: 'platform.help-center.articles',
          component: () => import('@/pages/platform/HelpArticlesPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'nav.helpArticles' },
        },
        {
          path: 'help-center/articles/new',
          name: 'platform.help-center.articles.create',
          component: () => import('@/pages/platform/HelpArticleFormPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'pageTitle.newHelpArticle' },
        },
        {
          path: 'help-center/articles/:id/edit',
          name: 'platform.help-center.articles.edit',
          component: () => import('@/pages/platform/HelpArticleFormPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'pageTitle.editHelpArticle' },
        },
        {
          path: 'help-center/tags',
          name: 'platform.help-center.tags',
          component: () => import('@/pages/platform/HelpTagsPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'nav.helpTags' },
        },
        {
          path: 'help-center/feedback',
          name: 'platform.help-center.feedback',
          component: () => import('@/pages/platform/HelpFeedbackReviewPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'pageTitle.helpFeedback' },
        },
        {
          path: 'help-center/analytics',
          name: 'platform.help-center.analytics',
          component: () => import('@/pages/platform/HelpAnalyticsPage.vue'),
          meta: { requiresPlatform: true, titleKey: 'nav.helpAnalytics' },
        },
      ],
    },
    {
      path: '/403',
      name: 'errors.forbidden',
      component: ForbiddenPage,
      meta: { titleKey: 'pageTitle.forbidden' },
    },
    {
      path: '/500',
      name: 'errors.fatal',
      component: ErrorPage,
      meta: { titleKey: 'error.title' },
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

  // Guest-only surfaces must never be shown to an account that already exists.
  // The destination is derived from the account, not from whichever public
  // page happened to be open. The signed status link stays public because its
  // authority comes from the signature, not from a session.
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

  // Merchant-owned settings facets never render for a platform account, even
  // when that account has deliberately opened a workspace for support. The API
  // enforces the same account-type boundary independently.
  if (to.meta.requiresMerchant && auth.isPlatformUser) {
    return { name: 'settings.index' }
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