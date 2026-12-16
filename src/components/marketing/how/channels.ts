import type { MessageKey } from '@/i18n'

/**
 * The messaging channels shown on the public "how it works" page.
 *
 * The list is intentionally closed: it is the same five channels documented for
 * the omnichannel integration, and SMS is absent because it still depends on a
 * configured gateway. WhatsApp, Instagram and Messenger are flagged
 * `earlyAccess`: the Meta multi-merchant connection is not generally available,
 * so the visuals label them as early access instead of as connected. Keeping
 * the ids and flags here means the hero, the connect visual and the copy can
 * never drift into advertising a channel the product cannot connect.
 */
export type ChannelId = 'whatsapp' | 'instagram' | 'messenger' | 'telegram' | 'email'

export interface ChannelDefinition {
  id: ChannelId
  /** Full product name, used in the step copy and the connect visual. */
  nameKey: MessageKey
  /** Short name for narrow chips in the hero composition. */
  shortKey: MessageKey
  /** True while the channel is early access and not generally available. */
  earlyAccess: boolean
}

export const CHANNELS: readonly ChannelDefinition[] = [
  {
    id: 'whatsapp',
    nameKey: 'marketing.home.channelWhatsapp',
    shortKey: 'marketing.how.channelWhatsappShort',
    earlyAccess: true,
  },
  {
    id: 'instagram',
    nameKey: 'marketing.home.channelInstagram',
    shortKey: 'marketing.home.channelInstagram',
    earlyAccess: true,
  },
  {
    id: 'messenger',
    nameKey: 'marketing.home.channelMessenger',
    shortKey: 'marketing.home.channelMessenger',
    earlyAccess: true,
  },
  {
    id: 'telegram',
    nameKey: 'marketing.home.channelTelegram',
    shortKey: 'marketing.home.channelTelegram',
    earlyAccess: false,
  },
  {
    id: 'email',
    nameKey: 'marketing.home.channelEmail',
    shortKey: 'marketing.home.channelEmail',
    earlyAccess: false,
  },
] as const
