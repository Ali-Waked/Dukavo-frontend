import type { MessageKey } from '@/i18n'

/**
 * The messaging channels a merchant can connect today.
 *
 * The list is intentionally closed: it is the same five channels documented for
 * the omnichannel integration, and SMS is absent because it still depends on a
 * configured gateway. Keeping the ids here means the hero, the connect visual
 * and the copy can never drift into advertising a channel the product cannot
 * connect.
 */
export type ChannelId = 'whatsapp' | 'instagram' | 'messenger' | 'telegram' | 'email'

export interface ChannelDefinition {
  id: ChannelId
  /** Full product name, used in the step copy and the connect visual. */
  nameKey: MessageKey
  /** Short name for narrow chips in the hero composition. */
  shortKey: MessageKey
}

export const CHANNELS: readonly ChannelDefinition[] = [
  {
    id: 'whatsapp',
    nameKey: 'marketing.home.channelWhatsapp',
    shortKey: 'marketing.how.channelWhatsappShort',
  },
  {
    id: 'instagram',
    nameKey: 'marketing.home.channelInstagram',
    shortKey: 'marketing.home.channelInstagram',
  },
  {
    id: 'messenger',
    nameKey: 'marketing.home.channelMessenger',
    shortKey: 'marketing.home.channelMessenger',
  },
  {
    id: 'telegram',
    nameKey: 'marketing.home.channelTelegram',
    shortKey: 'marketing.home.channelTelegram',
  },
  {
    id: 'email',
    nameKey: 'marketing.home.channelEmail',
    shortKey: 'marketing.home.channelEmail',
  },
] as const
