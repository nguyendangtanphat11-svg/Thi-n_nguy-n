// COMMUNITY CONNECT V1.2 — TASK 8.5.4 / 8.5.7 / 8.5.8
// Actor comes only from verified authentication middleware. No role fallback.
import { AuthError } from "../../errors/auth.error.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireCommunityViewer } from "../community/community-access.policy.js";
import type { CommunityAccessContext } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityIdSchema } from "../community/community.validator.js";
import type { PostReadRepository } from "./post.repository.js";
import { COMMUNITY_ACTION as A } from "../community/community-action.constants.js";
import { requireCommunityActionEligibility } from "../community/community-action.policy.js";

export function requirePostPrincipalId(actor: CommunityActor): bigint {
  if (actor.kind === "AUTHENTICATED") {
    const parsed = communityIdSchema.safeParse(actor.principal.user.id);
    if (parsed.success) return BigInt(parsed.data);
  }
  throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Phiên xác thực không hợp lệ hoặc đã hết hạn.");
}

export async function loadOwnPostAccessContext(
  repo: Pick<PostReadRepository, "findAccount">,
  actor: CommunityActor,
): Promise<CommunityAccessContext> {
  const userId = requirePostPrincipalId(actor);
  const viewerAccount = await repo.findAccount(userId);
  const context: CommunityAccessContext = { actor, viewerAccount, blockChecks: [] };
  if (requireCommunityViewer(context) !== userId) throw new CommunityError("FORBIDDEN");
  return context;
}

// Eligibility only. Resource authorization must be repeated in the write tx.
export function requireCreatePostAuthorization(context: CommunityAccessContext): void {
  requireCommunityActionEligibility(context, A.CREATE_POST);
}
export function requireUpdatePostAuthorization(context: CommunityAccessContext): void {
  requireCommunityActionEligibility(context, A.UPDATE_POST);
}
export function requireDeletePostAuthorization(context: CommunityAccessContext): void {
  requireCommunityActionEligibility(context, A.DELETE_POST);
}
