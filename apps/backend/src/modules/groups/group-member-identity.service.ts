import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { requireCommunityActionSession } from "../community/community-action-session.repository.js";
import { canReadCommunityProfile, getCommunityViewerId, type CommunityAccessContext } from "../community/community-access.policy.js";
import { PERMISSIONS } from "../../constants/permissions.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireGroupActor } from "./group.authorization.js";

export interface GroupMemberIdentity {
  userId: string;
  displayName: string | null;
  canViewProfile: true;
}

// Internal projection only: pass IDs from already-authorized group rows.
// Never accept a client-supplied list of arbitrary profile IDs.
// Use the existing profile-image endpoint for avatar delivery; no media IDs
// or private profile fields are exposed here.
export async function loadGroupMemberIdentities(
  tx: Prisma.TransactionClient,
  actor: CommunityActor,
  viewerId: bigint,
  targetIds: readonly bigint[],
): Promise<ReadonlyMap<bigint, GroupMemberIdentity>> {
  const result = new Map<bigint, GroupMemberIdentity>();
  const ids = [...new Set(targetIds)];
  if (!ids.length) return result;
  if (ids.length > 100) throw new CommunityError("INVALID_REQUEST_BODY");
  const fresh = await requireCommunityActionSession(tx, actor);
  if (requireGroupActor(fresh) !== viewerId) throw new CommunityError("FORBIDDEN");
  if (!fresh.principal.permissions.includes(PERMISSIONS.PROFILE_READ)) return result;
  const viewer = await tx.users.findUnique({
    where: { id: viewerId },
    select: { id: true, status: true, deleted_at: true },
  });
  const base: CommunityAccessContext = {
    actor: fresh,
    viewerAccount: viewer === null ? null : { id: viewer.id, status: viewer.status, deletedAt: viewer.deleted_at },
    blockChecks: [],
  };
  if (getCommunityViewerId(base) !== viewerId) throw new CommunityError("FORBIDDEN");
  const rows = await tx.user_profiles.findMany({
    where: {
      user_id: { in: ids },
      OR: [{ user_id: viewerId }, { profile_visibility: "PUBLIC" }],
      users: { is: {
        status: "ACTIVE", deleted_at: null, email_verified_at: { not: null },
        user_roles_user_roles_user_idTousers: { none: { roles: { is: { code: "ADMIN", is_active: true } } } },
      } },
    },
    select: {
      user_id: true, display_name: true, profile_visibility: true,
      users: { select: { id: true, status: true, deleted_at: true } },
    },
  });
  const edges = await tx.user_blocks.findMany({
    where: { OR: [
      { blocker_id: viewerId, blocked_id: { in: ids } },
      { blocked_id: viewerId, blocker_id: { in: ids } },
    ] },
    select: { blocker_id: true, blocked_id: true },
  });
  const blocked = new Set(edges.map(edge => edge.blocker_id === viewerId ? edge.blocked_id : edge.blocker_id));
  for (const row of rows) {
    if (row.users.id !== row.user_id || !ids.includes(row.user_id)) throw new CommunityError("CONFLICT");
    const context: CommunityAccessContext = {
      ...base,
      blockChecks: row.user_id === viewerId ? [] : [{ viewerId, targetId: row.user_id, blockedInEitherDirection: blocked.has(row.user_id) }],
    };
    if (!canReadCommunityProfile(context, {
      account: { id: row.users.id, status: row.users.status, deletedAt: row.users.deleted_at },
      visibility: row.profile_visibility,
      avatarMediaId: null, coverMediaId: null,
    })) continue;
    result.set(row.user_id, { userId: String(row.user_id), displayName: row.display_name, canViewProfile: true });
  }
  return result;
}
