// COMMUNITY CONNECT V1.2 — TASK 8.2.7
// Pure resource policy. All facts must be loaded by trusted server services.
// Never construct these facts from HTTP request bodies or client claims.
import { PERMISSIONS } from "../../constants/permissions.js";
import { AuthError } from "../../errors/auth.error.js";
import { CommunityError } from "../../errors/community.error.js";
import { getSessionAccessPolicyFailure } from "../auth/session.repository.js";
import { COMMUNITY_ID_LIMITS, COMMUNITY_VISIBILITY } from "./community.constants.js";
import { isModerationStatus } from "../moderation/moderation-transition.policy.js";
import type { CommunityActor, CommunityId } from "./community.types.js";

// Moderation states are VARCHAR in the current schema. No public state has
// been approved in Task 8.1. Explicitly populate these lists only after a
// reviewed moderation lifecycle is agreed; never derive them from input.
const PUBLIC_POST_STATES: readonly string[] = Object.freeze(["APPROVED"]);
const PUBLIC_COMMENT_STATES: readonly string[] = Object.freeze(["APPROVED"]);
const PUBLIC_MEDIA_STATES: readonly string[] = Object.freeze([]);

export interface CommunityAccountFacts {
  readonly id: CommunityId;
  readonly status: string;
  readonly deletedAt: Date | null;
}
export interface CommunityBlockFacts {
  readonly viewerId: CommunityId;
  readonly targetId: CommunityId;
  readonly blockedInEitherDirection: boolean;
}
export interface CommunityAccessContext {
  readonly actor: CommunityActor;
  // Fresh database projection for this principal; null only for guests.
  readonly viewerAccount: CommunityAccountFacts | null;
  // Explicit result for each relevant pair; missing/conflicting result denies.
  readonly blockChecks: readonly CommunityBlockFacts[];
}
export interface CommunityProfileFacts {
  readonly account: CommunityAccountFacts;
  readonly visibility: string;
  readonly avatarMediaId: CommunityId | null;
  readonly coverMediaId: CommunityId | null;
}
export interface CommunityPostFacts {
  readonly id: CommunityId;
  readonly author: CommunityAccountFacts;
  readonly organizationId: CommunityId | null;
  readonly status: string;
  readonly deletedAt: Date | null;
}
export interface CommunityCommentFacts {
  readonly id: CommunityId;
  readonly postId: CommunityId;
  readonly parentId: CommunityId | null;
  readonly author: CommunityAccountFacts;
  readonly status: string;
  readonly deletedAt: Date | null;
}
export interface CommunityMediaFacts {
  readonly id: CommunityId;
  readonly uploader: CommunityAccountFacts;
  readonly visibility: string;
  readonly status: string;
  readonly deletedAt: Date | null;
}
// A post-media edge must come from post_media. A profile edge comes from
// user_profiles. Neither is inferred from a media ID supplied by a client.
export type CommunityMediaScope =
  | Readonly<{ kind: "POST"; post: CommunityPostFacts; link: { postId: CommunityId; mediaId: CommunityId } }>
  | Readonly<{ kind: "PROFILE"; profile: CommunityProfileFacts }>;

function validId(id: bigint): boolean {
  return typeof id === "bigint" && id >= COMMUNITY_ID_LIMITS.MIN && id <= COMMUNITY_ID_LIMITS.MAX;
}
function parsePrincipalId(value: string): bigint | null {
  if (typeof value !== "string" || value.length > COMMUNITY_ID_LIMITS.MAX_DIGITS || !/^[1-9][0-9]*(?![\s\S])/.test(value)) return null;
  const id = BigInt(value);
  return validId(id) ? id : null;
}
export function isCommunityAccountActive(account: CommunityAccountFacts): boolean {
  return validId(account.id) && account.status === "ACTIVE" && account.deletedAt === null;
}
export function getCommunityViewerId(context: CommunityAccessContext): bigint | null {
  if (context.actor.kind === "GUEST") {
    if (context.viewerAccount === null) return null;
  } else if (context.actor.kind === "AUTHENTICATED") {
    const principal = context.actor.principal;
    const id = parsePrincipalId(principal.user.id);
    if (id !== null && principal.user.status === "ACTIVE" && principal.user.emailVerified === true &&
        getSessionAccessPolicyFailure(principal) === null &&
        context.viewerAccount !== null && context.viewerAccount.id === id &&
        isCommunityAccountActive(context.viewerAccount)) return id;
  }
  throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Phiên xác thực không hợp lệ hoặc đã hết hạn.");
}
export function requireCommunityViewer(context: CommunityAccessContext): bigint {
  const id = getCommunityViewerId(context);
  if (id === null) throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Bạn cần đăng nhập để tiếp tục.");
  return id;
}
function hasPermission(context: CommunityAccessContext, permission: string): boolean {
  return context.actor.kind === "AUTHENTICATED" && context.actor.principal.permissions.includes(permission);
}
export function isCommunityOwner(context: CommunityAccessContext, ownerId: bigint): boolean {
  const viewerId = getCommunityViewerId(context);
  return validId(ownerId) && viewerId !== null && viewerId === ownerId;
}
function relationshipAllows(context: CommunityAccessContext, targetId: bigint): boolean {
  const viewerId = getCommunityViewerId(context);
  if (!validId(targetId)) return false;
  // Anonymous public access cannot enforce identity-specific block relations.
  if (viewerId === null || viewerId === targetId) return true;
  const matches = context.blockChecks.filter(fact => fact.viewerId === viewerId && fact.targetId === targetId);
  return matches.length === 1 && matches[0]?.blockedInEitherDirection === false;
}
export function canReadCommunityProfile(context: CommunityAccessContext, profile: CommunityProfileFacts): boolean {
  const viewerId = getCommunityViewerId(context);
  if (!isCommunityAccountActive(profile.account) || !relationshipAllows(context, profile.account.id)) return false;
  if (viewerId !== null && !hasPermission(context, PERMISSIONS.PROFILE_READ)) return false;
  if (profile.visibility !== COMMUNITY_VISIBILITY.PRIVATE && profile.visibility !== COMMUNITY_VISIBILITY.PUBLIC) return false;
  return viewerId === profile.account.id || profile.visibility === COMMUNITY_VISIBILITY.PUBLIC;
}
export function canUpdateCommunityProfile(context: CommunityAccessContext, profile: CommunityProfileFacts): boolean {
  return isCommunityOwner(context, profile.account.id) && isCommunityAccountActive(profile.account) &&
    hasPermission(context, PERMISSIONS.PROFILE_UPDATE);
}
function publicPost(post: CommunityPostFacts): boolean {
  return process.env.PUBLIC_POST_READ_ENABLED === "true" &&
    (process.env.NODE_ENV === "development" ||
     process.env.NODE_ENV === "test" ||
     (process.env.NODE_ENV === "production" &&
      process.env.PROD_COMMUNITY_READ_ENABLED === "true")) && PUBLIC_POST_STATES.includes(post.status);
}
function eligiblePost(context: CommunityAccessContext, post: CommunityPostFacts): boolean {
  return validId(post.id) && post.organizationId === null && post.deletedAt === null &&
    isCommunityAccountActive(post.author) && relationshipAllows(context, post.author.id);
}
// Recognized moderation states are available only on private owner paths.
// Public allowlists intentionally remain empty until reviewed activation.
export function canReadCommunityPost(context: CommunityAccessContext, post: CommunityPostFacts, scope: "PUBLIC" | "OWNER" = "PUBLIC"): boolean {
  if (!eligiblePost(context, post)) return false;
  if (scope === "PUBLIC") return publicPost(post);
  return scope === "OWNER" && isCommunityOwner(context, post.author.id) &&
    isModerationStatus(post.status);
}
export function canManageCommunityPost(context: CommunityAccessContext, post: CommunityPostFacts): boolean {
  return canReadCommunityPost(context, post, "OWNER");
}
function readableComment(context: CommunityAccessContext, comment: CommunityCommentFacts, post: CommunityPostFacts, scope: "PUBLIC" | "OWNER"): boolean {
  if (!validId(comment.id) || comment.postId !== post.id || comment.deletedAt !== null ||
      !isCommunityAccountActive(comment.author) || !relationshipAllows(context, comment.author.id)) return false;
  if (PUBLIC_COMMENT_STATES.includes(comment.status)) return true;
  return scope === "OWNER" && isModerationStatus(comment.status) && isCommunityOwner(context, comment.author.id);
}
// Ancestors must be loaded completely, nearest parent first. Missing links,
// cycles, cross-post references and hidden ancestors deny the entire branch.
export function canReadCommunityComment(context: CommunityAccessContext, comment: CommunityCommentFacts, post: CommunityPostFacts, ancestors: readonly CommunityCommentFacts[], scope: "PUBLIC" | "OWNER" = "PUBLIC"): boolean {
  if (scope !== "PUBLIC" && scope !== "OWNER") return false;
  if (!canReadCommunityPost(context, post, "PUBLIC") && !(scope === "OWNER" && canReadCommunityPost(context, post, "OWNER"))) return false;
  if (scope === "OWNER" && !isCommunityOwner(context, comment.author.id)) return false;
  if (!readableComment(context, comment, post, scope)) return false;
  const visited = new Set<bigint>([comment.id]);
  let expected = comment.parentId;
  for (const ancestor of ancestors) {
    if (expected === null || ancestor.id !== expected || visited.has(ancestor.id) || !readableComment(context, ancestor, post, scope)) return false;
    visited.add(ancestor.id);
    expected = ancestor.parentId;
  }
  return expected === null;
}
export function canDeleteCommunityComment(context: CommunityAccessContext, comment: CommunityCommentFacts, post: CommunityPostFacts, ancestors: readonly CommunityCommentFacts[]): boolean {
  return isCommunityOwner(context, comment.author.id) && canReadCommunityComment(context, comment, post, ancestors, "OWNER");
}
// Ordinary social writes have no dedicated permission in the existing 23-code
// inventory. This checks prerequisites only, NOT a grant to perform writes.
// The domain task must finalize its action-specific authorization before use.
export function meetsCommunityInteractionPrerequisites(context: CommunityAccessContext, post: CommunityPostFacts): boolean {
  return getCommunityViewerId(context) !== null && canReadCommunityPost(context, post, "PUBLIC");
}
export function meetsCommunityFollowPrerequisites(context: CommunityAccessContext, target: CommunityProfileFacts): boolean {
  const viewerId = getCommunityViewerId(context);
  return viewerId !== null && viewerId !== target.account.id && canReadCommunityProfile(context, target);
}
// Blocking must not depend on the target's privacy or existing reverse block.
// Unblock only deletes an edge owned by the current viewer. A missing/inactive
// target must not prevent the owner from removing their existing edge.
export function canBlockCommunityUser(context: CommunityAccessContext, target: CommunityAccountFacts): boolean {
  const viewerId = getCommunityViewerId(context);
  return viewerId !== null && viewerId !== target.id && isCommunityAccountActive(target) && hasPermission(context, PERMISSIONS.USER_BLOCK);
}
export function canUnblockCommunityUser(context: CommunityAccessContext, edge: Readonly<{ blockerId: bigint; blockedId: bigint }>): boolean {
  return validId(edge.blockedId) && edge.blockerId !== edge.blockedId && isCommunityOwner(context, edge.blockerId) && hasPermission(context, PERMISSIONS.USER_BLOCK);
}
function mediaScopeAllows(context: CommunityAccessContext, media: CommunityMediaFacts, scope: CommunityMediaScope, ownerOnly: boolean): boolean {
  if (scope.kind === "POST") {
    return scope.link.mediaId === media.id && scope.link.postId === scope.post.id &&
      scope.post.author.id === media.uploader.id && canReadCommunityPost(context, scope.post, ownerOnly ? "OWNER" : "PUBLIC");
  }
  if (scope.kind === "PROFILE") {
    return scope.profile.account.id === media.uploader.id &&
      (scope.profile.avatarMediaId === media.id || scope.profile.coverMediaId === media.id) &&
      canReadCommunityProfile(context, scope.profile);
  }
  return false;
}
function eligibleMedia(context: CommunityAccessContext, media: CommunityMediaFacts): boolean {
  return validId(media.id) && media.deletedAt === null && isCommunityAccountActive(media.uploader) &&
    relationshipAllows(context, media.uploader.id) &&
    (media.visibility === COMMUNITY_VISIBILITY.PUBLIC || media.visibility === COMMUNITY_VISIBILITY.PRIVATE);
}
// Owner metadata is separate from binary delivery. No generic owner-by-ID
// lookup: media_files is shared with verification and other private modules.
export function canReadCommunityMediaMetadata(context: CommunityAccessContext, media: CommunityMediaFacts, scope: CommunityMediaScope): boolean {
  if (!eligibleMedia(context, media)) return false;
  if (isCommunityOwner(context, media.uploader.id) && mediaScopeAllows(context, media, scope, true)) {
    return isModerationStatus(media.status);
  }
  return media.visibility === COMMUNITY_VISIBILITY.PUBLIC && PUBLIC_MEDIA_STATES.includes(media.status) && mediaScopeAllows(context, media, scope, false);
}
// Only a preliminary delivery decision. Task 8.4 must also establish purpose,
// storage authorization, content safety and exclusion of other private usages.
// No pending bytes are served, even to their uploader, by this policy.
export function meetsCommunityMediaDeliveryPrerequisites(context: CommunityAccessContext, media: CommunityMediaFacts, scope: CommunityMediaScope): boolean {
  if (!eligibleMedia(context, media) || !PUBLIC_MEDIA_STATES.includes(media.status)) return false;
  if (isCommunityOwner(context, media.uploader.id) && mediaScopeAllows(context, media, scope, true)) return true;
  return media.visibility === COMMUNITY_VISIBILITY.PUBLIC && mediaScopeAllows(context, media, scope, false);
}
// Apply NOT_FOUND for concealed resources to avoid disclosing existence.
export function requireCommunityResourceAccess(allowed: boolean): void {
  if (allowed !== true) throw new CommunityError("NOT_FOUND");
}
export function requireCommunityActionAccess(allowed: boolean): void {
  if (allowed !== true) throw new CommunityError("FORBIDDEN");
}
