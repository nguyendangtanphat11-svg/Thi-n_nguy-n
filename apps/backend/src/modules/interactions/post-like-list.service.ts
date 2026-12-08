import type { Prisma } from "../../generated/prisma/client.js";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import { PERMISSIONS } from "../../constants/permissions.js";
import type { CommunityActor } from "../community/community.types.js";
import { requireCommunityActionIdentity, requireCommunityActionSession } from "../community/community-action-session.repository.js";
import { canReadCommunityPost } from "../community/community-access.policy.js";
import { communityPageQuerySchema } from "../community/community.validator.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import { requireGroupPostAccess, withGroupPostTransaction } from "../groups/group-post.authorization.js";
import { loadInteractionContext, loadInteractionPost } from "./interaction-target.repository.js";
import { mapInteractionDatabaseError } from "./interaction-error.policy.js";

// Filter before pagination; never emit a private identity or hidden actor ID.
// Counts elsewhere intentionally retain their existing (broader) semantics.
async function listVisible(tx: Prisma.TransactionClient, actor: CommunityActor, postId: bigint, input: unknown) {
  const fresh = await requireCommunityActionSession(tx, actor);
  const { userId, principal } = requireCommunityActionIdentity(fresh);
  if (!principal.permissions.includes(PERMISSIONS.PROFILE_READ)) throw new CommunityError("FORBIDDEN");
  const query = communityPageQuerySchema.parse(input);
  const w = buildCommunityPageWindow(query);
  const visible: Prisma.usersWhereInput = {
    status: "ACTIVE", deleted_at: null, email_verified_at: { not: null },
    user_roles_user_roles_user_idTousers: { none: { roles: { is: { code: "ADMIN", is_active: true } } } },
    user_blocks_user_blocks_blocker_idTousers: { none: { blocked_id: userId } },
    user_blocks_user_blocks_blocked_idTousers: { none: { blocker_id: userId } },
    user_profiles: { is: { OR: [{ user_id: userId }, { profile_visibility: "PUBLIC" }] } },
  };
  const rows = await tx.post_likes.findMany({
    where: { post_id: postId, users: { is: visible }, ...(w.beforeId === null ? {} : { id: { lt: w.beforeId } }) },
    select: { id: true, user_id: true, users: { select: { user_profiles: { select: { display_name: true } } } } },
    orderBy: { id: "desc" }, take: w.take,
  });
  const page = finishCommunityPage(rows, query, r => r.id);
  const items = page.items.map(r => ({ userId: String(r.user_id), displayName: r.users.user_profiles?.display_name ?? null }));
  await requireCommunityActionSession(tx, fresh);
  return { items, nextCursor: page.nextCursor };
}
export async function listCommunityPostLikes(actor: CommunityActor, postId: bigint, input: unknown) {
  try { return await getPrismaClient().$transaction(async tx => {
    const fresh = await requireCommunityActionSession(tx, actor);
    const post = await loadInteractionPost(tx, postId);
    if (!post || !canReadCommunityPost(await loadInteractionContext(tx, fresh, [post.author.id]), post)) throw new CommunityError("NOT_FOUND");
    return listVisible(tx, fresh, postId, input);
  }, { isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable" }); } catch (e) { throw mapInteractionDatabaseError(e); }
}
export async function listGroupPostLikes(actor: CommunityActor, groupId: bigint, postId: bigint, input: unknown) {
  try { return await withGroupPostTransaction(actor, async (tx, uid) => {
    const a = await requireGroupPostAccess(tx, groupId, uid, "READ", postId);
    if (a.post?.status !== "APPROVED") throw new CommunityError("NOT_FOUND");
    return listVisible(tx, actor, postId, input);
  }); } catch (e) { throw mapInteractionDatabaseError(e); }
}
