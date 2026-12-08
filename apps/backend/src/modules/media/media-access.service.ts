// COMMUNITY CONNECT V1.2 — TASK 8.4.7
// Internal service only. No generic media-by-ID or binary HTTP endpoint.
import type { CommunityOwnMediaDto } from "@community-connect/api-contracts";
import { CommunityError } from "../../errors/community.error.js";
import { AuthError } from "../../errors/auth.error.js";
import { getCommunityViewerId, canUpdateCommunityProfile, canReadCommunityProfile } from "../community/community-access.policy.js";
import type { CommunityAccessContext } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import { communityIdSchema } from "../community/community.validator.js";
import { withMediaAuthorizedRead, type MediaReadRepository } from "./media.repository.js";
import { requireScopedMediaMetadataAccess, sameMediaAccessSnapshot, type ScopedMediaAccess } from "./media-access.policy.js";
import { authorizeMediaUpload } from "./media-upload.authorization.js";
import { toCommunityOwnMediaDto } from "./media.dto.js";
import type { MediaRepositoryCandidate } from "./media-repository.types.js";

export type MediaMetadataScope =
  | Readonly<{ kind: "PROFILE"; profileUserId: bigint; purpose: "AVATAR" | "COVER" }>
  | Readonly<{ kind: "POST"; postId: bigint }>;
function concealed(): never { throw new CommunityError("NOT_FOUND"); }
function invalidSession(): never {
  throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Phiên xác thực không hợp lệ hoặc đã hết hạn.");
}

async function loadContext(repo: MediaReadRepository, actor: CommunityActor, targetId: bigint): Promise<CommunityAccessContext> {
  if (actor.kind === "GUEST") return { actor, viewerAccount: null, blockChecks: [] };
  if (actor.kind !== "AUTHENTICATED") return invalidSession();
  const parsed = communityIdSchema.safeParse(actor.principal.user.id);
  if (!parsed.success) return invalidSession();
  const viewerAccount = await repo.findAccount(BigInt(parsed.data));
  const base: CommunityAccessContext = { actor, viewerAccount, blockChecks: [] };
  const viewerId = getCommunityViewerId(base);
  if (viewerId === null) return invalidSession();
  if (viewerId === targetId) return base;
  return { ...base, blockChecks: [await repo.findBlockFacts(viewerId, targetId)] };
}

async function loadScopedAccess(repo: MediaReadRepository, actor: CommunityActor, mediaId: bigint,
  requested: MediaMetadataScope): Promise<ScopedMediaAccess> {
  if (requested.kind === "PROFILE") {
    if (requested.purpose !== "AVATAR" && requested.purpose !== "COVER") return concealed();
    const profile = await repo.findProfileFacts(requested.profileUserId);
    if (profile === null) return concealed();
    const context = await loadContext(repo, actor, profile.account.id);
    if (getCommunityViewerId(context) !== profile.account.id) return concealed(); // B03
    const link = await repo.findProfileLinkedCandidate(mediaId, profile.account.id, requested.purpose);
    if (link === null || link.media.facts.id !== mediaId || link.profileUserId !== profile.account.id || link.purpose !== requested.purpose) return concealed();
    const access: ScopedMediaAccess = { context, candidate: link.media, scope: { kind: "PROFILE", profile } };
    requireScopedMediaMetadataAccess(access);
    return access;
  }
  if (requested.kind === "POST") {
    const post = await repo.findPersonalPostFacts(requested.postId);
    if (post === null) return concealed();
    const context = await loadContext(repo, actor, post.author.id);
    if (getCommunityViewerId(context) !== post.author.id) return concealed(); // B03
    const link = await repo.findPostLinkedCandidate(mediaId, post.id, post.author.id);
    if (link === null || link.media.facts.id !== mediaId || link.postId !== post.id) return concealed();
    const access: ScopedMediaAccess = { context, candidate: link.media,
      scope: { kind: "POST", post, link: { postId: link.postId, mediaId: link.media.facts.id } } };
    requireScopedMediaMetadataAccess(access);
    return access;
  }
  return concealed();
}

async function verifyStorage(candidate: MediaRepositoryCandidate): Promise<void> {
  // Lazy import as in 8.4.6. No disk read before the resource policy succeeds.
  try {
    const { verifyCommunityStorageCandidate } = await import("./media-storage.service.js");
    await verifyCommunityStorageCandidate(candidate);
  } catch (error) {
    if (error instanceof CommunityError && error.code === "RATE_LIMIT_EXCEEDED") throw error;
    return concealed();
  }
}

// B03 only permits owner metadata. No public/guest projection until reviewed.
export async function verifyScopedCommunityMediaCandidate(actor: CommunityActor, mediaId: bigint,
  requested: MediaMetadataScope): Promise<MediaRepositoryCandidate> {
  if (actor.kind !== "AUTHENTICATED") return concealed();
  requireCommunityActionIdentity(actor);
  // Scope is an internal selection, not trusted resource facts. Copy the request
  // before awaits so caller mutation cannot change scope mid-flight.
  const scope: MediaMetadataScope = requested.kind === "PROFILE" ?
    { kind: "PROFILE", profileUserId: requested.profileUserId, purpose: requested.purpose } :
    requested.kind === "POST" ? { kind: "POST", postId: requested.postId } : concealed();
  const first = await withMediaAuthorizedRead(actor, (repo, freshActor) => loadScopedAccess(repo, freshActor, mediaId, scope));
  await verifyStorage(first.candidate);
  return withMediaAuthorizedRead(actor, async (repo, freshActor) => {
    const fresh = await loadScopedAccess(repo, freshActor, mediaId, scope);
    if (!sameMediaAccessSnapshot(first.candidate, fresh.candidate)) return concealed();
    return fresh.candidate;
  });
}

// Public-safe DTO only after the internal verification flow. No binary delivery.
export async function readScopedCommunityMediaMetadata(actor: CommunityActor, mediaId: bigint,
  requested: MediaMetadataScope): Promise<CommunityOwnMediaDto> {
  const candidate = await verifyScopedCommunityMediaCandidate(actor, mediaId, requested);
  return toCommunityOwnMediaDto(candidate.metadata);
}

// Preflight for 8.4.8 only. No attachment, response DTO or write authorization.
// 8.4.8 must recheck current profile, candidate, permissions and exact verified
// storage snapshot inside its own Serializable write transaction before linking.
export async function verifyOwnUnattachedProfileMedia(actor: CommunityActor, mediaId: bigint,
  purpose: "AVATAR" | "COVER"): Promise<MediaRepositoryCandidate> {
  if (actor.kind !== "AUTHENTICATED" || (purpose !== "AVATAR" && purpose !== "COVER")) return concealed();
  requireCommunityActionIdentity(actor);
  const load = async (repo: MediaReadRepository, freshActor: CommunityActor): Promise<MediaRepositoryCandidate> => {
    const ownerId = await authorizeMediaUpload(repo, freshActor, purpose);
    const profile = await repo.findProfileFacts(ownerId);
    if (profile === null) return concealed();
    const context = await loadContext(repo, freshActor, ownerId);
    if (!canUpdateCommunityProfile(context, profile) || !canReadCommunityProfile(context, profile)) return concealed();
    const candidate = await repo.findOwnedUnattachedCandidate(mediaId, ownerId, purpose);
    if (candidate === null || candidate.facts.id !== mediaId || candidate.facts.uploader.id !== ownerId ||
        candidate.purpose !== purpose || candidate.facts.status !== "PENDING" ||
        candidate.facts.visibility !== "PRIVATE") return concealed();
    return candidate;
  };
  const first = await withMediaAuthorizedRead(actor, load);
  await verifyStorage(first);
  const fresh = await withMediaAuthorizedRead(actor, load);
  if (!sameMediaAccessSnapshot(first, fresh)) return concealed();
  return fresh; // internal snapshot only, never serialize or treat as durable grant
}
