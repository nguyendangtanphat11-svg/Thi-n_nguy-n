// COMMUNITY CONNECT V1.2 — TASK 8.6.3
import { AuthError } from "../../errors/auth.error.js";
import { CommunityError } from "../../errors/community.error.js";
import { getCommunityViewerId } from "../community/community-access.policy.js";
import type { CommunityAccessContext } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityIdSchema } from "../community/community.validator.js";
import type { CommentReadRepository } from "./comment.repository.js";
import { COMMUNITY_ACTION as A } from "../community/community-action.constants.js";
import { requireCommunityActionEligibility } from "../community/community-action.policy.js";

export async function loadCommentAccessContext(repo: CommentReadRepository, actor: CommunityActor, targetIds: readonly bigint[] = []): Promise<CommunityAccessContext> {
  let viewerId: bigint | null = null;
  if (actor.kind === "AUTHENTICATED") {
    const parsed = communityIdSchema.safeParse(actor.principal.user.id);
    if (!parsed.success) throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Phiên xác thực không hợp lệ hoặc đã hết hạn.");
    viewerId = BigInt(parsed.data);
  }
  const viewerAccount = viewerId === null ? null : await repo.findAccount(viewerId);
  const base: CommunityAccessContext = { actor, viewerAccount, blockChecks: [] };
  if (getCommunityViewerId(base) !== viewerId) throw new CommunityError("FORBIDDEN");
  if (viewerId === null) return base;
  const blockChecks = [];
  for (const targetId of new Set(targetIds)) {
    if (targetId !== viewerId) blockChecks.push(await repo.findBlockFacts(viewerId, targetId));
  }
  return { actor, viewerAccount, blockChecks };
}

// Eligibility only; resource authorization is mandatory in the write transaction.
export function requireCreateCommentAuthorization(context: CommunityAccessContext): void {
  requireCommunityActionEligibility(context, A.CREATE_COMMENT);
}
export function requireReplyCommentAuthorization(context: CommunityAccessContext): void {
  requireCommunityActionEligibility(context, A.REPLY_COMMENT);
}
export function requireUpdateCommentAuthorization(context: CommunityAccessContext): void {
  requireCommunityActionEligibility(context, A.UPDATE_COMMENT);
}
export function requireDeleteCommentAuthorization(context: CommunityAccessContext): void {
  requireCommunityActionEligibility(context, A.DELETE_COMMENT);
}
