import {
  Bell,
  Boxes,
  CreditCard,
  FileText,
  FolderTree,
  Globe,
  HelpCircle,
  History,
  Inbox,
  LifeBuoy,
  MessageCircle,
  Newspaper,
  Package,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  UserCog,
  Users,
  Wallet,
  Workflow,
  type LucideIcon,
} from '@/components/icons'

/**
 * Maps a server-provided icon name to Dukavo's icon set.
 *
 * The server names a concept rather than a component, so an unknown name is a
 * safe fallback instead of a runtime error. Providers that add a new shelf can
 * ship immediately; the palette simply renders the neutral search glyph until
 * the design adds a specific one.
 */
const ICONS: Record<string, LucideIcon> = {
  command: Search,
  package: Package,
  'folder-tree': FolderTree,
  'shopping-bag': ShoppingBag,
  users: Users,
  warehouse: Boxes,
  'message-circle': MessageCircle,
  store: Store,
  'user-cog': UserCog,
  workflow: Workflow,
  building: Globe,
  'user-shield': ShieldCheck,
  'life-buoy': LifeBuoy,
  newspaper: Newspaper,
  'circle-help': HelpCircle,
  'credit-card': CreditCard,
  settings: Settings,
  'scroll-text': History,
  inbox: Inbox,
  wallet: Wallet,
  sparkles: Sparkles,
  smartphone: Smartphone,
  megaphone: Bell,
  'file-text': FileText,
  globe: Globe,
  search: Search,
}

export function resolveSearchIcon(name?: string | null): LucideIcon {
  if (!name) {
    return Search
  }

  return ICONS[name] ?? Search
}
