// Phase 07 supplies server-validated identity. No browser storage is authority.
export const systemRoles = ['USER', 'VOLUNTEER', 'SPONSOR', 'COORDINATOR', 'ADMIN'] as const;
export type SystemRole = (typeof systemRoles)[number];
export type AuthState =
  | { status: 'loading' | 'guest' | 'invalid' | 'offline' | 'error' | 'mfa-required' }
  | { status: 'authenticated'; userId: string; sessionId: string; roles: readonly SystemRole[]; permissions: readonly string[] };

export const unauthenticated: AuthState = { status: 'guest' };

// Bind each asynchronous scope check to one navigation. Cleanup invalidates
// its result even when the next request targets the same organization.
export function scopeRequest(sessionId: string, organizationId: string) {
  let active = true;
  return {
    cancel() { active = false; },
    accepts(result: { sessionId: string; organizationId: string }) {
      return active && sessionId === result.sessionId && organizationId === result.organizationId;
    },
  };
}
