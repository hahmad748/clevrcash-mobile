import {apiClient} from '../services/apiClient';

export function isSettledAmount(amount: number): boolean {
  return Math.abs(amount) < 0.01;
}

export type SettlementCelebrateTarget =
  | {scope: 'friend'}
  | {scope: 'group'; groupId: string};

let pendingCelebrate: SettlementCelebrateTarget | null = null;

/** Call after settle/expense when balance may have reached zero. */
export function requestSettlementCelebrate(target: SettlementCelebrateTarget): void {
  pendingCelebrate = target;
}

/** Returns true once if a celebration was requested for this screen. */
export function consumeSettlementCelebrate(target: SettlementCelebrateTarget): boolean {
  if (!pendingCelebrate) {
    return false;
  }
  const matches =
    pendingCelebrate.scope === target.scope &&
    (pendingCelebrate.scope === 'friend' ||
      pendingCelebrate.groupId === target.groupId);
  if (matches) {
    pendingCelebrate = null;
    return true;
  }
  return false;
}

export async function fetchFriendBalanceSettled(options: {
  friendId?: number;
  invitationId?: number;
  externalParticipantId?: number;
}): Promise<boolean> {
  if (options.externalParticipantId) {
    const balance = await apiClient.getExternalContactBalance(
      options.externalParticipantId,
    );
    return isSettledAmount(balance.converted_balance ?? balance.balance ?? 0);
  }
  if (options.invitationId) {
    const balance = await apiClient.getInvitedContactBalance(options.invitationId);
    return isSettledAmount(balance.converted_balance ?? balance.balance ?? 0);
  }
  if (options.friendId && options.friendId > 0) {
    const balance = await apiClient.getFriendBalance(options.friendId);
    return isSettledAmount(balance.converted_balance ?? balance.balance ?? 0);
  }
  return false;
}

export async function fetchGroupBalanceSettled(groupId: string): Promise<boolean> {
  const balances = await apiClient.getGroupBalances(groupId);
  return isSettledAmount(balances.user_balance ?? 0);
}
