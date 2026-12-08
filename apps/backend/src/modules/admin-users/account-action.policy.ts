export const accountActions = ['EDIT_NAME','SUSPEND','RESTORE','REVOKE_SESSIONS','HARD_DELETE'] as const;
export type AccountAction = typeof accountActions[number];
export type AccountStatus = 'PENDING'|'ACTIVE'|'SUSPENDED'|'LOCKED';
export function recentMfa(value: string | undefined, now: number): boolean {
  const time = Date.parse(value ?? '');
  return Number.isFinite(time) && time <= now && now - time <= 300_000;
}
export function allowedAccountAction(action: AccountAction, status: AccountStatus, emailVerified: boolean, hasProfile: boolean): boolean {
  switch (action) {
    case 'EDIT_NAME': return hasProfile;
    case 'SUSPEND': return status === 'ACTIVE';
    case 'RESTORE': return status === 'SUSPENDED' && emailVerified;
    case 'REVOKE_SESSIONS': return status === 'ACTIVE';
    case 'HARD_DELETE': return true;
  }
}

// Call only with a verified, current session principal. Session expiry and revocation are checked separately.
export function verifiedSessionMfa(value: string | undefined, now: number): boolean {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) && time <= now;
}
