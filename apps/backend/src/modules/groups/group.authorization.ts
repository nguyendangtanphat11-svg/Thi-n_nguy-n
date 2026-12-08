import {readRestrictions} from "./group-restrictions.repository.js";
import {restrictionState,effectivePostPolicy,restrictionsEnabled} from "./group-restrictions.policy.js";
import { applyGroupSettings, defaultSettings } from "./group-settings.policy.js";
import { groupAdvancedSettingsEnabled, readAdvancedSettings } from "./group-settings.repository.js";
import { resolvePermissions, type GroupPermission } from "./group-permissions.policy.js";
import { groupCustomPermissionsEnabled, readGroupPermissionRows } from "./group-permissions.repository.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { requireCommunityActionSession, requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import { CommunityError } from "../../errors/community.error.js";
export function requireGroupActor(actor: CommunityActor) {
  const identity = requireCommunityActionIdentity(actor);
  if (identity.principal.user.roles.includes("ADMIN")) throw new CommunityError("FORBIDDEN");
  return identity.userId;
}
export async function groupSession(tx: Prisma.TransactionClient, actor: CommunityActor) {
  const fresh = await requireCommunityActionSession(tx, actor);
  return requireGroupActor(fresh);
}
export async function groupAccess(tx: Prisma.TransactionClient, id: bigint, userId: bigint) {

  // PROD-02.7 GROUP ACCESS LOCK
  // Serialize cooperating group operations in production.
  // Preserve existing authorization and membership checks.

  if (process.env.NODE_ENV === "production") {

    const locked = await tx.$queryRaw<
      {id: bigint}[]
    >`
      SELECT id
      FROM community_groups
      WHERE id = ${id}
        AND status = 'ACTIVE'
        AND deleted_at IS NULL
      FOR UPDATE
    `;

    if (locked.length !== 1) {
      throw new CommunityError("NOT_FOUND");
    }
  }

  const group = await tx.community_groups.findFirst({ where: { id, status: "ACTIVE", deleted_at: null } });
  if (!group) throw new CommunityError("NOT_FOUND");
  const member = await tx.group_members.findFirst({ where: { group_id: id, user_id: userId } });
  if (member?.status === "BANNED") throw new CommunityError("NOT_FOUND");
  if ((member?.role === "OWNER" && (group.owner_id !== userId || member.status !== "ACTIVE")) ||
      (group.owner_id === userId && (member?.role !== "OWNER" || member.status !== "ACTIVE"))) {
    throw new CommunityError("CONFLICT");
  }
  const active = member?.status === "ACTIVE";
  const owner = active && member?.role === "OWNER" && group.owner_id === userId;
  const manager = owner || (active && member?.role === "ADMIN" && group.owner_id !== userId);
  const rows = active && !owner && groupCustomPermissionsEnabled() ? await readGroupPermissionRows(tx,id) : [];
  const settings = active && groupAdvancedSettingsEnabled() ? await readAdvancedSettings(tx,id) : {...defaultSettings};
  const basePermissions = applyGroupSettings(resolvePermissions(active,owner,member?.role,rows),settings,member?.role,active,owner);
  const restrictions=active&&!owner?await readRestrictions(tx,id,userId):restrictionState([]);
  const permissions=Object.freeze({...basePermissions,POST_CREATE:basePermissions.POST_CREATE&&!restrictions.postBlocked,COMMENT_CREATE:basePermissions.COMMENT_CREATE&&!restrictions.commentBlocked});
  const postPolicy=effectivePostPolicy(group.post_policy,restrictions.requireReview,restrictionsEnabled()&&permissions.BYPASS_POST_REVIEW);
  return { group, member, active, owner, manager, permissions, settings, restrictions, postPolicy };
}
export function requireGroupPermission(access:{permissions:Readonly<Record<GroupPermission,boolean>>},code:GroupPermission){
  if(!access.permissions[code])throw new CommunityError("FORBIDDEN");
}
