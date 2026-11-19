import {
  ArrowLeftRight,
  Bell,
  Bot,
  Boxes,
  FileText,
  Languages,
  Layers,
  LifeBuoy,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Package,
  Phone,
  Settings,
  ShoppingCart,
  Store,
  TrendingUp,
  Truck,
  UserCog,
  Users,
  Wallet,
  Workflow,
  type LucideIcon,
} from '@/components/icons'
import type { MarketingFeature } from '@/types/marketing'

/**
 * Per-capability glyphs, keyed by the backend slug.
 *
 * The icon is decorative: the name, description and status always carry the
 * meaning. A missing slug falls back to a neutral layers glyph rather than
 * breaking the row.
 */
export const FEATURE_ICONS: Record<string, LucideIcon> = {
  products: Package,
  inventory: Boxes,
  'stock-transfers': ArrowLeftRight,
  bundles: Layers,
  orders: ShoppingCart,
  customers: Users,
  conversations: MessageCircle,
  recovery: Wallet,
  whatsapp: Phone,
  instagram: MessageCircle,
  messenger: MessageSquare,
  telegram: MessageCircle,
  'email-channel': Mail,
  sms: Phone,
  storefront: Store,
  'public-cart': ShoppingCart,
  'guest-checkout': ShoppingCart,
  'order-tracking': MapPin,
  payments: Wallet,
  shipping: Truck,
  'ai-copilot': Bot,
  'ai-summary': FileText,
  'ai-translation': Languages,
  'ai-insights': TrendingUp,
  'ai-providers': Workflow,
  automation: Settings,
  'automation-rules': Workflow,
  analytics: TrendingUp,
  'profit-intelligence': TrendingUp,
  'inventory-intelligence': Boxes,
  team: UserCog,
  'multi-store': Store,
  translations: Languages,
  notifications: Bell,
  mobile: Phone,
  'help-center': LifeBuoy,
}

export function featureIcon(feature: MarketingFeature): LucideIcon {
  return FEATURE_ICONS[feature.slug] ?? Layers
}
