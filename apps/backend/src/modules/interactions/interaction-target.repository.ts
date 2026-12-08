// COMMUNITY CONNECT V1.2 — D08.2
// Internal read helpers. No standalone authorization or exposed HTTP DTO.
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import type { AuthenticatedCommunityActor } from "../community/community-action-session.repository.js";
import type { CommunityAccountFacts, CommunityAccessContext, CommunityBlockFacts, CommunityPostFacts } from "../community/community-access.policy.js";

type TargetDb = Pick<Prisma.TransactionClient, "users" | "posts" | "user_blocks">;
const accountSelect = { id: true, status: true, deleted_at: true } as const;
function account(row: { id: bigint; status: string; deleted_at: Date | null }): CommunityAccountFacts {
  return { id: row.id, status: row.status, deletedAt: row.deleted_at };
}
export async function loadInteractionPost(db: TargetDb, postId: bigint): Promise<CommunityPostFacts | null> {
  const row = await db.posts.findUnique({ where: { id: postId, group_id: null }, select: {
    id: true, author_id: true, organization_id: true, status: true, deleted_at: true,
    users: { select: accountSelect }, post_categories: {select:{is_active:true}},
  } });
  if (row === null || !row.post_categories.is_active) return null;
  if (row.id !== postId || row.author_id !== row.users.id) throw new CommunityError("CONFLICT");
  return { id: row.id, author: account(row.users), organizationId: row.organization_id,
    status: row.status, deletedAt: row.deleted_at };
}
export async function loadInteractionContext(db: TargetDb, actor: AuthenticatedCommunityActor,
  targetIds: readonly bigint[] = []): Promise<CommunityAccessContext> {
  const { userId } = requireCommunityActionIdentity(actor);
  const viewer = await db.users.findUnique({ where: { id: userId }, select: accountSelect });
  const blockChecks: CommunityBlockFacts[] = [];
  for (const targetId of new Set(targetIds)) {
    if (targetId === userId) continue;
    const row = await db.user_blocks.findFirst({ where: { OR: [
      { blocker_id: userId, blocked_id: targetId },
      { blocker_id: targetId, blocked_id: userId },
    ] }, select: { blocker_id: true, blocked_id: true } });
    if (row !== null && !((row.blocker_id === userId && row.blocked_id === targetId) ||
        (row.blocker_id === targetId && row.blocked_id === userId))) throw new CommunityError("CONFLICT");
    blockChecks.push({ viewerId: userId, targetId, blockedInEitherDirection: row !== null });
  }
  return { actor, viewerAccount: viewer === null ? null : account(viewer), blockChecks };
}
