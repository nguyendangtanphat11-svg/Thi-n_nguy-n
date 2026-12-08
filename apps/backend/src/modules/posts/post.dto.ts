// COMMUNITY CONNECT V1.2 — TASK 8.5.2
// Only use with server-loaded facts from the same transaction. No raw ORM graph.
import type {
  CommunityOwnPostDto,
  CommunityPostDto,
  CommunityUserSummaryDto,
} from "@community-connect/api-contracts";
import {
  canReadCommunityPost,
  canReadCommunityProfile,
  requireCommunityResourceAccess,
} from "../community/community-access.policy.js";
import type { CommunityAccessContext, CommunityPostFacts } from "../community/community-access.policy.js";
import {
  toCommunityIdDto,
  toNullableCommunityIdDto,
  toCommunityDateTimeDto,
  toCommunityPostCategoryDto,
} from "../community/community.dto.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireScopedMediaMetadataAccess } from "../media/media-access.policy.js";
import { toCommunityPostMediaDto } from "../media/media.dto.js";
import { COMMUNITY_VALIDATION_LIMITS } from "../community/community.validator.js";
import type { VerifiedPostMediaLinks } from "./post-media.types.js";
import type { PostSnapshot } from "./post.types.js";

export function toCommunityPostFacts(snapshot: PostSnapshot): CommunityPostFacts {
  const { post, authorAccount, category } = snapshot;
  if (post.author_id !== authorAccount.id || post.category_id !== category.id) {
    throw new Error("Inconsistent post snapshot.");
  }
  // Validate database IDs before the facts are passed to policy.
  toCommunityIdDto(post.id);
  toCommunityIdDto(post.author_id);
  toCommunityIdDto(post.category_id);
  toNullableCommunityIdDto(post.organization_id);
  return {
    id: post.id,
    author: authorAccount,
    organizationId: post.organization_id,
    status: post.status,
    deletedAt: post.deleted_at,
  };
}

function projectAuthor(context: CommunityAccessContext, snapshot: PostSnapshot): CommunityUserSummaryDto | null {
  const source = snapshot.authorProfile;
  if (source === null) return null;
  const account = source.profile.account;
  if (account.id !== snapshot.post.author_id || account.status !== snapshot.authorAccount.status ||
      (account.deletedAt?.getTime() ?? null) !== (snapshot.authorAccount.deletedAt?.getTime() ?? null)) {
    throw new Error("Inconsistent post author profile snapshot.");
  }
  // Post readability does not imply profile readability (e.g. private profile).
  if (!canReadCommunityProfile(context, source.profile)) return null;
  return {
    userId: toCommunityIdDto(account.id),
    displayName: source.displayName,
    // Avatar eligibility/delivery is a separate media policy.
    avatarMediaId: null,
  };
}

function projectPost(context: CommunityAccessContext, snapshot: PostSnapshot): CommunityPostDto {
  const { post, category } = snapshot;
  return {
    id: toCommunityIdDto(post.id),
    author: projectAuthor(context, snapshot),
    // An inactive historical category remains a label, not a new-write grant.
    category: toCommunityPostCategoryDto(category),
    title: post.title,
    content: post.content,
    areaId: toNullableCommunityIdDto(post.area_id),
    // Public projection stays empty under B03. Owner mapping may supply verified links.
    media: [],
    createdAt: toCommunityDateTimeDto(post.created_at),
    updatedAt: toCommunityDateTimeDto(post.updated_at),
  };
}

export function toCommunityPublicPostDto(context: CommunityAccessContext, snapshot: PostSnapshot): CommunityPostDto {
  requireCommunityResourceAccess(canReadCommunityPost(context, toCommunityPostFacts(snapshot), "PUBLIC"));
  // B03 currently denies all public post states. Do not fall back to OWNER.
  return projectPost(context, snapshot);
}

export function toCommunityOwnPostDto(context: CommunityAccessContext, snapshot: PostSnapshot,
  verifiedLinks: VerifiedPostMediaLinks = []): CommunityOwnPostDto {
  requireCommunityResourceAccess(canReadCommunityPost(context, toCommunityPostFacts(snapshot), "OWNER"));
  const status = snapshot.post.status;
  if (typeof status !== "string" || status.length === 0 || status.length > 30 ||
      status.trim() !== status || /[\x00-\x1f\x7f-\x9f]/u.test(status)) {
    throw new RangeError("Invalid internal post status.");
  }
  if (verifiedLinks.length > COMMUNITY_VALIDATION_LIMITS.POST_MEDIA_MAX ||
      new Set(verifiedLinks.map(link => link.media.facts.id)).size !== verifiedLinks.length) {
    throw new CommunityError("MEDIA_UNAVAILABLE");
  }
  const post = toCommunityPostFacts(snapshot);
  const media = verifiedLinks.map((link, index) => {
    if (link.postId !== post.id || link.sortOrder !== index || link.media.purpose !== "POST" ||
        (link.media.facts.visibility !== "PRIVATE" && link.media.facts.visibility !== "PUBLIC")) throw new CommunityError("MEDIA_UNAVAILABLE");
    requireScopedMediaMetadataAccess({ context, candidate: link.media,
      scope: { kind: "POST", post, link: { postId: post.id, mediaId: link.media.facts.id } } });
    return toCommunityPostMediaDto(link.media.metadata, link.sortOrder);
  });
  return { ...projectPost(context, snapshot), media, status };
}
