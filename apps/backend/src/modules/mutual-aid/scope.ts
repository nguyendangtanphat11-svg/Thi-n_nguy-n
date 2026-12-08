import type { ScopedMembership } from './types.js';

export function isOwner(actorId: bigint, ownerId: bigint): boolean {
  return actorId === ownerId;
}
export function isParticipant(actorId: bigint, participants: readonly bigint[]): boolean {
  return participants.includes(actorId);
}
// Facts must originate in an authorized transaction, never the HTTP body.
export function hasActiveScope(
  actorId: bigint, scopeId: bigint, membership: ScopedMembership | null, now: Date,
): boolean {
  return membership !== null && membership.userId === actorId && membership.scopeId === scopeId &&
    membership.status === 'ACTIVE' && membership.startsAt <= now &&
    (membership.expiresAt === null || membership.expiresAt > now);
}
