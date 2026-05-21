import type {ExpenseSplit, Payment, User} from '../types/api';

/** Settle-up uses 0 for “contact pays / receives” when there is no app user id. */
export const CONTACT_PAYER_USER_ID = 0;

export const isContactUserId = (userId?: number | null): boolean =>
  userId == null || userId === CONTACT_PAYER_USER_ID;

export const isPendingFriend = (friend?: User | null): boolean =>
  Boolean(friend?.invited_contact) || (friend?.id != null && friend.id < 0);

export function getFriendDisplayName(friend?: User | null): string {
  if (!friend) {
    return 'Unknown';
  }
  return friend.name || friend.email || friend.phone || 'Unknown';
}

export function getExternalDisplayName(
  external?: {name?: string; email?: string; phone?: string} | null,
): string {
  if (!external) {
    return 'Unknown';
  }
  const name = external.name?.trim();
  if (name) {
    return name;
  }
  if (external.email) {
    const localPart = external.email.split('@')[0] ?? '';
    const friendly = localPart.replace(/[.+_-]/g, ' ').trim();
    if (friendly) {
      return friendly.charAt(0).toUpperCase() + friendly.slice(1);
    }
    return external.email;
  }
  return external.phone || 'Unknown';
}

export function getExternalDisplaySubtext(
  external?: {name?: string; email?: string; phone?: string} | null,
): string | undefined {
  if (!external) {
    return undefined;
  }
  if (external.name?.trim() && external.email) {
    return external.email;
  }
  if (external.name?.trim() && external.phone) {
    return external.phone;
  }
  if (!external.name?.trim() && external.email && external.phone) {
    return external.phone;
  }
  return undefined;
}

export function getPaymentPartyDisplay(
  payment: Payment,
  side: 'from' | 'to',
  options?: {currentUser?: User | null; contactName?: string},
): {label: string; sublabel?: string} {
  const label = getPaymentPartyName(payment, side, options);
  const external = payment.external_participant || payment.externalParticipant || null;

  if (label === 'You') {
    return {label};
  }

  const isExternalSide =
    (side === 'from' &&
      isContactUserId(payment.from_user_id) &&
      (payment.external_participant_id || external)) ||
    (side === 'to' &&
      isContactUserId(payment.to_user_id) &&
      (payment.external_participant_id || external));

  if (isExternalSide && external) {
    return {
      label: getExternalDisplayName(external),
      sublabel: getExternalDisplaySubtext(external),
    };
  }

  const user = side === 'from' ? payment.fromUser || payment.from_user : payment.toUser || payment.to_user;
  if (user?.email && user.name) {
    return {label: user.name, sublabel: user.email};
  }

  return {label};
}

export function getPaymentPartyInitial(
  payment: Payment,
  side: 'from' | 'to',
  options?: {currentUser?: User | null; contactName?: string},
): string {
  const {label} = getPaymentPartyDisplay(payment, side, options);
  if (label === 'You') {
    return 'Y';
  }
  const letter = label.trim().charAt(0);
  return letter ? letter.toUpperCase() : '?';
}

export function getSplitParticipantLabel(
  split: ExpenseSplit,
  currentUserId?: number,
): string {
  if (split.user_id != null && split.user_id === currentUserId) {
    return 'You';
  }
  if (split.user?.name) {
    return split.user.name;
  }
  if (split.external_participant) {
    return getExternalDisplayName(split.external_participant);
  }
  return 'Unknown';
}

export function getSplitParticipantSubtext(split: ExpenseSplit): string {
  if (split.external_participant) {
    return split.external_participant.email || split.external_participant.phone || '';
  }
  return split.user?.email || split.user?.phone || '';
}

export function getSplitParticipantInitial(
  split: ExpenseSplit,
  currentUserId?: number,
): string {
  const label = getSplitParticipantLabel(split, currentUserId);
  if (label === 'You') {
    return 'Y';
  }
  return label.charAt(0).toUpperCase() || '?';
}

export function isSplitPending(split: ExpenseSplit): boolean {
  return Boolean(split.external_participant_id) || isPendingFriend(split.user);
}

export function getPaymentPartyName(
  payment: Payment,
  side: 'from' | 'to',
  options?: {currentUser?: User | null; contactName?: string},
): string {
  const currentUser = options?.currentUser;
  const contactName = options?.contactName;
  const external =
    payment.external_participant || payment.externalParticipant || null;
  const externalName = getExternalDisplayName(external);
  const resolvedContactName = contactName || externalName;

  const fromUser = payment.fromUser || payment.from_user;
  const toUser = payment.toUser || payment.to_user;

  if (side === 'from') {
    if (fromUser?.name) {
      return fromUser.name;
    }
    if (!isContactUserId(payment.from_user_id) && payment.from_user_id === currentUser?.id) {
      return 'You';
    }
    if (
      isContactUserId(payment.from_user_id) &&
      !isContactUserId(payment.to_user_id) &&
      payment.to_user_id === currentUser?.id
    ) {
      return resolvedContactName;
    }
    if (isContactUserId(payment.from_user_id) && payment.external_participant_id) {
      return resolvedContactName;
    }
    return resolvedContactName !== 'Unknown' ? resolvedContactName : 'Unknown';
  }

  if (toUser?.name) {
    return toUser.name;
  }
  if (!isContactUserId(payment.to_user_id) && payment.to_user_id === currentUser?.id) {
    return 'You';
  }
  if (
    isContactUserId(payment.to_user_id) &&
    !isContactUserId(payment.from_user_id) &&
    payment.from_user_id === currentUser?.id
  ) {
    return resolvedContactName;
  }
  if (isContactUserId(payment.to_user_id) && payment.external_participant_id) {
    return resolvedContactName;
  }
  return resolvedContactName !== 'Unknown' ? resolvedContactName : 'Unknown';
}
