// COMMUNITY CONNECT V1.2 — TASK 8.4.7
// Internal resource policy, never construct facts from HTTP input.
import { isModerationStatus } from "../moderation/moderation-transition.policy.js";
import { CommunityError } from "../../errors/community.error.js";
import { canReadCommunityMediaMetadata, getCommunityViewerId,
  meetsCommunityMediaDeliveryPrerequisites } from "../community/community-access.policy.js";
import type { CommunityAccessContext, CommunityMediaScope } from "../community/community-access.policy.js";
import type { MediaRepositoryCandidate } from "./media-repository.types.js";
import { getCommunityStoragePurpose, COMMUNITY_LOCAL_STORAGE_PROVIDER } from "./media-storage-key.js";

export type ScopedMediaAccess = Readonly<{
  context: CommunityAccessContext;
  candidate: MediaRepositoryCandidate;
  scope: CommunityMediaScope;
}>;

function matchesScope({ candidate, scope }: ScopedMediaAccess): boolean {
  const { metadata, facts, storage, purpose } = candidate;
  if (metadata.id !== facts.id || metadata.visibility !== facts.visibility ||
      metadata.status !== facts.status || facts.deletedAt !== null ||
      storage.provider !== COMMUNITY_LOCAL_STORAGE_PROVIDER ||
      getCommunityStoragePurpose(storage.key) !== purpose) return false;
  if (scope.kind === "PROFILE") {
    return scope.profile.account.id === facts.uploader.id &&
      (purpose === "AVATAR" ? scope.profile.avatarMediaId === facts.id && scope.profile.coverMediaId !== facts.id :
       purpose === "COVER" ? scope.profile.coverMediaId === facts.id && scope.profile.avatarMediaId !== facts.id : false);
  }
  if (scope.kind === "POST") return purpose === "POST" && scope.link.mediaId === facts.id &&
    scope.link.postId === scope.post.id && scope.post.author.id === facts.uploader.id;
  return false;
}

// Additional scope check; existing foundation owns moderation and privacy.
export function requireScopedMediaMetadataAccess(access: ScopedMediaAccess): void {
  // D07.6: owner-only metadata remains independent of future public policy.
  if (access.context.actor.kind !== "AUTHENTICATED" ||
      getCommunityViewerId(access.context) !== access.candidate.facts.uploader.id ||
      !isModerationStatus(access.candidate.facts.status) ||
      !matchesScope(access) ||
      !canReadCommunityMediaMetadata(access.context, access.candidate.facts, access.scope)) {
    throw new CommunityError("NOT_FOUND");
  }
}

// Binary delivery remains explicitly disabled independently of future edits to
// Community Foundation. No caller should read storage bytes for HTTP delivery.
export function requireScopedMediaDeliveryAccess(access: ScopedMediaAccess): never {
  if (!matchesScope(access) || !meetsCommunityMediaDeliveryPrerequisites(access.context, access.candidate.facts, access.scope)) {
    throw new CommunityError("NOT_FOUND");
  }
  // B03 unresolved; a separate reviewed release must replace this gate.
  throw new CommunityError("NOT_FOUND");
}

// Ensure verification was for the exact storage/metadata snapshot; does not
// grant access. Fresh resource facts and policy must still be checked.
export function sameMediaStorageSnapshot(a: MediaRepositoryCandidate, b: MediaRepositoryCandidate): boolean {
  return a.facts.id === b.facts.id && a.facts.uploader.id === b.facts.uploader.id &&
    a.storage.provider === b.storage.provider && a.storage.key === b.storage.key && a.purpose === b.purpose &&
    a.metadata.id === b.metadata.id && a.metadata.original_name === b.metadata.original_name &&
    a.metadata.mime_type === b.metadata.mime_type && a.metadata.file_size === b.metadata.file_size &&
    a.metadata.created_at.getTime() === b.metadata.created_at.getTime();
}

// D07.6: unlike the immutable storage comparison, this also rejects a changed
// visibility or moderation state during preflight. Fresh scope checks remain
// mandatory; equality is not a durable authorization grant.
export function sameMediaAccessSnapshot(a: MediaRepositoryCandidate, b: MediaRepositoryCandidate): boolean {
  return sameMediaStorageSnapshot(a, b) &&
    a.facts.visibility === b.facts.visibility && a.facts.status === b.facts.status &&
    a.metadata.visibility === b.metadata.visibility && a.metadata.status === b.metadata.status &&
    a.facts.deletedAt === null && b.facts.deletedAt === null &&
    a.facts.uploader.status === "ACTIVE" && b.facts.uploader.status === "ACTIVE" &&
    a.facts.uploader.deletedAt === null && b.facts.uploader.deletedAt === null;
}
