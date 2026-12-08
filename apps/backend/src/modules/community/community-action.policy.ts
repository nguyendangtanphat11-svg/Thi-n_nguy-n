// COMMUNITY CONNECT V1.2 — D06.3
// Application-level policy. No database changes, no new permission codes.
// Eligibility is not final resource authorization. Facts MUST be server-loaded.
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ACTION as A, isCommunityAction } from "./community-action.constants.js";
import type { CommunityAction } from "./community-action.constants.js";
import { requireCommunityActionIdentity } from "./community-action-session.repository.js";
import {
  requireCommunityViewer, requireCommunityResourceAccess,
  canManageCommunityPost, canReadCommunityPost, canReadCommunityComment,
  canDeleteCommunityComment,
} from "./community-access.policy.js";
import type { CommunityAccessContext, CommunityPostFacts, CommunityCommentFacts } from "./community-access.policy.js";
import { MODERATION_TARGET as T, MODERATION_STATUS as S } from "../moderation/moderation.constants.js";
import { getOwnerContentEditNextStatus } from "../moderation/moderation-transition.policy.js";

export type CommunityActionRequest =
  | Readonly<{ action: typeof A.CREATE_POST; categoryActive: boolean }>
  | Readonly<{ action: typeof A.UPDATE_POST | typeof A.DELETE_POST; post: CommunityPostFacts }>
  | Readonly<{ action: typeof A.CREATE_COMMENT; post: CommunityPostFacts }>
  | Readonly<{ action: typeof A.REPLY_COMMENT; post: CommunityPostFacts; parent: CommunityCommentFacts; ancestors: readonly CommunityCommentFacts[] }>
  | Readonly<{ action: typeof A.UPDATE_COMMENT | typeof A.DELETE_COMMENT; post: CommunityPostFacts; comment: CommunityCommentFacts; ancestors: readonly CommunityCommentFacts[] }>;

/** Preflight only; never use as the sole grant for a mutation. */
export function requireCommunityActionEligibility(context: CommunityAccessContext, action: CommunityAction): bigint {
  if (!isCommunityAction(action)) throw new CommunityError("FORBIDDEN");
  const { userId } = requireCommunityActionIdentity(context.actor);
  if (requireCommunityViewer(context) !== userId) throw new CommunityError("FORBIDDEN");
  return userId;
}

/** Resource grant, to be called with the fresh actor and facts in the same tx.
 * Category/area, revision CAS, storage and input checks also remain mandatory
 * in the existing repository/service. This policy does not open feature flags.
 */
export function requireCommunityActionAuthorization(context: CommunityAccessContext, request: CommunityActionRequest): bigint {
  const userId = requireCommunityActionEligibility(context, request.action);
  switch (request.action) {
    case A.CREATE_POST:
      if (request.categoryActive !== true) throw new CommunityError("CATEGORY_UNAVAILABLE");
      break;
    case A.UPDATE_POST:
      requireCommunityResourceAccess(canManageCommunityPost(context, request.post));
      if (getOwnerContentEditNextStatus({ kind: T.POST, status: request.post.status, deletedAt: request.post.deletedAt }) === null) {
        throw new CommunityError("CONFLICT");
      }
      break;
    case A.DELETE_POST:
      requireCommunityResourceAccess(canManageCommunityPost(context, request.post));
      break;
    case A.CREATE_COMMENT:
      requireCommunityResourceAccess(request.post.status === S.APPROVED && canReadCommunityPost(context, request.post, "PUBLIC"));
      break;
    case A.REPLY_COMMENT:
      requireCommunityResourceAccess(request.post.status === S.APPROVED && request.parent.status === S.APPROVED &&
        canReadCommunityComment(context, request.parent, request.post, request.ancestors, "PUBLIC"));
      // Preserve existing two-level reply policy. No deeper new replies.
      if (request.parent.parentId !== null || request.ancestors.length !== 0) {
        throw new CommunityError("INVALID_REQUEST_BODY");
      }
      break;
    case A.UPDATE_COMMENT:
      requireCommunityResourceAccess(canReadCommunityComment(context, request.comment, request.post, request.ancestors, "OWNER"));
      if (getOwnerContentEditNextStatus({ kind: T.COMMENT, status: request.comment.status, deletedAt: request.comment.deletedAt }) === null) {
        throw new CommunityError("CONFLICT");
      }
      break;
    case A.DELETE_COMMENT:
      requireCommunityResourceAccess(canDeleteCommunityComment(context, request.comment, request.post, request.ancestors));
      break;
    default:
      throw new CommunityError("FORBIDDEN");
  }
  return userId;
}
