// COMMUNITY CONNECT V1.2 — D08.6
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import { requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import { requireCommunityViewer, canReadCommunityPost, canReadCommunityComment } from "../community/community-access.policy.js";
import type { CommunityAccessContext, CommunityPostFacts, CommunityCommentFacts } from "../community/community-access.policy.js";
import type { ReportTarget } from "./report.types.js";
export function authorizeCommunityReport(context: CommunityAccessContext, target: ReportTarget,
  post: CommunityPostFacts | null, comment: CommunityCommentFacts | null,
  ancestors: readonly CommunityCommentFacts[]): bigint {
  const { userId } = requireCommunityActionIdentity(context.actor);
  if (requireCommunityViewer(context) !== userId) throw new CommunityError("FORBIDDEN");
  if (typeof target.id !== "bigint" || target.id < COMMUNITY_ID_LIMITS.MIN || target.id > COMMUNITY_ID_LIMITS.MAX ||
      (target.kind !== "POST" && target.kind !== "COMMENT")) throw new CommunityError("INVALID_REQUEST_BODY");
  // No OWNER fallback. B03 owns public activation.
  if (post === null || !canReadCommunityPost(context, post, "PUBLIC")) throw new CommunityError("NOT_FOUND");
  if (target.kind === "POST") {
    if (post.id !== target.id || comment !== null || ancestors.length !== 0) throw new CommunityError("NOT_FOUND");
  } else if (comment === null || comment.id !== target.id ||
      !canReadCommunityComment(context, comment, post, ancestors, "PUBLIC")) {
    throw new CommunityError("NOT_FOUND");
  }
  return userId;
}
