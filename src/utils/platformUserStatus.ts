import type { MessageKey } from '@/i18n'
import type { User } from '@/types/admin'
import type { UserStatus } from '@/types/enums'

export type PlatformUserStatusAction = 'activate' | 'suspend'

export interface StatusActionDescriptor {
  key: PlatformUserStatusAction
  target: UserStatus
  labelKey: MessageKey
  titleKey: MessageKey
  confirmationKey: MessageKey
  destructive: boolean
}

/**
 * The supported platform-user status transitions.
 *
 * The backend has exactly three states: active, invited and suspended. "Invited"
 * can still authenticate, so it is restored with the same Activate action as a
 * suspended account. Pending and inactive are not platform-user statuses and are
 * deliberately not offered here.
 */
export function availableStatusActions(user: User): StatusActionDescriptor[] {
  if (user.status === 'active') {
    return [
      {
        key: 'suspend',
        target: 'suspended',
        labelKey: 'users.status.suspend',
        titleKey: 'users.status.suspendTitle',
        confirmationKey: 'users.status.suspendBody',
        destructive: true,
      },
    ]
  }

  return [
    {
      key: 'activate',
      target: 'active',
      labelKey: user.status === 'suspended' ? 'users.status.restore' : 'users.status.activate',
      titleKey: 'users.status.activateTitle',
      confirmationKey: 'users.status.activateBody',
      destructive: false,
    },
  ]
}

/**
 * Only the Platform Owner may offer a status change, and self-deactivation is
 * refused by the backend; hide both in the interface so an administrator is
 * never invited to attempt an action the API will refuse.
 */
export function canChangeStatus(
  user: User,
  actorId: number | null,
  canManage: boolean,
  isPlatformOwner: boolean,
): boolean {
  if (!canManage || !isPlatformOwner) return false
  if (actorId === user.id && availableStatusActions(user)[0]?.destructive) return false
  return true
}
