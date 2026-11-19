import { Boxes, CheckCircle2, MessageCircle, ShoppingBag, Truck, type LucideIcon } from '@/components/icons'
import type { MessageKey } from '@/i18n'

/**
 * The five illustrative stations of the sign-in order journey.
 *
 * This is marketing copy, not the order-status catalogue: nothing here is sent
 * to the API or used to render a real order. Both the desktop orbit and the
 * tablet rail read from this one list so the story cannot drift between them.
 */
export interface OrderJourneyStage {
  id: string
  icon: LucideIcon
  labelKey: MessageKey
  bodyKey: MessageKey
}

export const ORDER_JOURNEY: readonly OrderJourneyStage[] = [
  {
    id: 'conversation',
    icon: MessageCircle,
    labelKey: 'auth.loginJourneyConversation',
    bodyKey: 'auth.loginJourneyConversationBody',
  },
  {
    id: 'order',
    icon: ShoppingBag,
    labelKey: 'auth.loginJourneyOrder',
    bodyKey: 'auth.loginJourneyOrderBody',
  },
  {
    id: 'inventory',
    icon: Boxes,
    labelKey: 'auth.loginJourneyInventory',
    bodyKey: 'auth.loginJourneyInventoryBody',
  },
  {
    id: 'team',
    icon: Truck,
    labelKey: 'auth.loginJourneyTeam',
    bodyKey: 'auth.loginJourneyTeamBody',
  },
  {
    id: 'complete',
    icon: CheckCircle2,
    labelKey: 'auth.loginJourneyComplete',
    bodyKey: 'auth.loginJourneyCompleteBody',
  },
]
