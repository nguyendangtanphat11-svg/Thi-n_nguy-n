import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { CommunityError } from "../../errors/community.error.js";
import { groupAccess, requireGroupPermission } from "./group.authorization.js";
import type { GroupPermission } from "./group-permissions.policy.js";
import { requireGroupPostEnabled, requireGroupPostAccess, withGroupPostTransaction } from "./group-post.authorization.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";

type Tx = Prisma.TransactionClient;
export type GroupModerationAction = "APPROVE" | "REJECT" | "HIDE";
export function requireGroupModerationEnabled(write = false): void {
  requireGroupPostEnabled();
  if (process.env.GROUP_MODERATION_ENABLED !== "true") {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
  if (write) requirePostWriteEnabled();
}
export function withGroupModerationTransaction<T>(actor: CommunityActor, write: boolean, work: (tx: Tx, uid: bigint) => Promise<T>): Promise<T> {
  requireGroupModerationEnabled(write);
  return withGroupPostTransaction(actor, async (tx, uid) => {
    requireGroupModerationEnabled(write);
    const result = await work(tx, uid);
    requireGroupModerationEnabled(write);
    return result;
  });
}
export async function requireGroupModerator(tx: Tx, gid: bigint, uid: bigint, permission:GroupPermission="POST_MODERATE") {
  requireGroupModerationEnabled();
  const a = await groupAccess(tx, gid, uid);
  if (!a.active) {
    throw new CommunityError("FORBIDDEN");
  }
  requireGroupPermission(a,permission);
  return a;
}
export function resolveGroupModerationTransition(status: string, action: GroupModerationAction): "APPROVED" | "REJECTED" | "HIDDEN" {
  if (status === "PENDING" && action === "APPROVE") return "APPROVED";
  if (status === "PENDING" && action === "REJECT") return "REJECTED";
  if (status === "APPROVED" && action === "HIDE") return "HIDDEN";
  throw new CommunityError("CONFLICT");
}
export async function requireGroupModerationTarget(tx: Tx, gid: bigint, uid: bigint, pid: bigint, action?: GroupModerationAction) {
  requireGroupModerationEnabled(action !== undefined);
  await requireGroupModerator(tx, gid, uid);
  const a = await requireGroupPostAccess(tx, gid, uid, "MODERATE", pid);
  if (!a.post || a.post.author_id === uid || a.post.group_id !== gid || a.post.organization_id !== null || a.post.deleted_at !== null) {
    throw new CommunityError("NOT_FOUND");
  }
  // Approval requires the author to remain an active member; removal of harmful
  // existing content does not require continuing membership of its author.
  if (action === "APPROVE") {
    const member = await tx.group_members.findFirst({where:{group_id:gid,user_id:a.post.author_id,status:"ACTIVE"},select:{id:true}});
    if (!member) throw new CommunityError("CONFLICT");
  }
  const nextStatus = action === undefined ? null : resolveGroupModerationTransition(a.post.status, action);
  return {...a, post:a.post, nextStatus};
}
