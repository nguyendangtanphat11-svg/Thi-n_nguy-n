// COMMUNITY CONNECT V1.2 — TASK 8.4.8
// Internal integration. Do not mount a route or return these facts as HTTP DTOs.
import { CommunityError } from "../../errors/community.error.js";
import { canReadCommunityProfile, canUpdateCommunityProfile } from "../community/community-access.policy.js";
import type { CommunityProfileFacts } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { authorizeMediaUpload } from "./media-upload.authorization.js";
import { requireMediaUploadEnabled } from "./media-write.config.js";
import { verifyOwnUnattachedProfileMedia } from "./media-access.service.js";
import { sameMediaStorageSnapshot } from "./media-access.policy.js";
import { withMediaAuthorizedRead, withMediaWrite } from "./media.repository.js";
import type { MediaReadRepository } from "./media.repository.js";
import type { MediaRepositoryCandidate } from "./media-repository.types.js";
import type { PreparedProfileMediaPatch, ProfileMediaPatch, ProfileMediaPurpose } from "./profile-media.types.js";
import { parseProfileMediaPatch } from "./profile-media.validator.js";

function unavailable(): never { throw new CommunityError("MEDIA_UNAVAILABLE"); }

async function authorizedProfile(repo: MediaReadRepository, actor: CommunityActor): Promise<CommunityProfileFacts> {
  // Both profile purposes use the same reviewed profile read/update permissions.
  const ownerId = await authorizeMediaUpload(repo, actor, "AVATAR");
  const profile = await repo.findProfileFacts(ownerId);
  const viewerAccount = await repo.findAccount(ownerId);
  const context = { actor, viewerAccount, blockChecks: [] };
  if (profile === null || profile.account.id !== ownerId ||
      !canReadCommunityProfile(context, profile) || !canUpdateCommunityProfile(context, profile)) {
    throw new CommunityError("FORBIDDEN");
  }
  return profile;
}

function checkSlots(profile: CommunityProfileFacts, patch: ProfileMediaPatch): void {
  const avatar = patch.avatarMediaId === undefined ? profile.avatarMediaId : patch.avatarMediaId;
  const cover = patch.coverMediaId === undefined ? profile.coverMediaId : patch.coverMediaId;
  if (avatar !== null && avatar === cover) unavailable();
}

async function preflightSlot(actor: CommunityActor, id: bigint | null | undefined,
  purpose: ProfileMediaPurpose): Promise<MediaRepositoryCandidate | null> {
  if (id === undefined || id === null) return null;
  try { return await verifyOwnUnattachedProfileMedia(actor, id, purpose); }
  catch (error) {
    // Conceal whether a supplied media ID exists, belongs to somebody else,
    // or fails the scope/storage check. Preserve authorization and availability errors.
    if (error instanceof CommunityError && error.code === "NOT_FOUND") unavailable();
    throw error;
  }
}

// Call BEFORE opening the write transaction; includes local filesystem reads.
// A prepared object is server-only, not a token or durable authorization grant.
export async function prepareProfileMediaPatch(actor: CommunityActor, input: unknown): Promise<PreparedProfileMediaPatch> {
  requireMediaUploadEnabled(); // B01: all new write integration disabled by default.
  const patch = parseProfileMediaPatch(input);
  const original = await withMediaAuthorizedRead(actor, (repo, freshActor) => authorizedProfile(repo, freshActor));
  checkSlots(original, patch);
  const avatar = await preflightSlot(actor, patch.avatarMediaId, "AVATAR");
  const cover = await preflightSlot(actor, patch.coverMediaId, "COVER");
  return Object.freeze({ ownerId: original.account.id, original, patch, avatar, cover });
}

async function recheckSlot(repo: MediaReadRepository, ownerId: bigint,
  id: bigint | null | undefined, purpose: ProfileMediaPurpose,
  verified: MediaRepositoryCandidate | null): Promise<void> {
  if (id === undefined || id === null) {
    if (verified !== null) unavailable();
    return;
  }
  if (verified === null || verified.facts.id !== id || verified.purpose !== purpose ||
      verified.facts.uploader.id !== ownerId) unavailable();
  const fresh = await repo.findOwnedUnattachedCandidate(id, ownerId, purpose);
  if (fresh === null || !sameMediaStorageSnapshot(verified, fresh)) unavailable();
}

// Call INSIDE the SAME Serializable transaction as the eventual Profile UPDATE.
// Do not split a mixed profile patch into two transactions.
export async function recheckPreparedProfileMediaPatch(repo: MediaReadRepository, actor: CommunityActor,
  prepared: PreparedProfileMediaPatch): Promise<CommunityProfileFacts> {
  requireMediaUploadEnabled();
  const current = await authorizedProfile(repo, actor);
  if (current.account.id !== prepared.ownerId) throw new CommunityError("FORBIDDEN");
  if (current.avatarMediaId !== prepared.original.avatarMediaId ||
      current.coverMediaId !== prepared.original.coverMediaId ||
      current.visibility !== prepared.original.visibility) throw new CommunityError("CONFLICT");
  checkSlots(current, prepared.patch);
  await recheckSlot(repo, prepared.ownerId, prepared.patch.avatarMediaId, "AVATAR", prepared.avatar);
  await recheckSlot(repo, prepared.ownerId, prepared.patch.coverMediaId, "COVER", prepared.cover);
  return current;
}

export async function assertPreparedProfileMediaLinks(repo: MediaReadRepository,
  prepared: PreparedProfileMediaPatch, updated: CommunityProfileFacts): Promise<void> {
  if (updated.account.id !== prepared.ownerId) throw new CommunityError("CONFLICT");
  for (const [id, purpose, verified] of [
    [prepared.patch.avatarMediaId, "AVATAR", prepared.avatar],
    [prepared.patch.coverMediaId, "COVER", prepared.cover],
  ] as const) {
    if (id === undefined) continue;
    if ((purpose === "AVATAR" ? updated.avatarMediaId : updated.coverMediaId) !== id) {
      throw new CommunityError("CONFLICT");
    }
    if (id === null) continue;
    const linked = await repo.findProfileLinkedCandidate(id, prepared.ownerId, purpose);
    if (linked === null || verified === null || linked.media.facts.status !== "PENDING" ||
        linked.media.facts.visibility !== "PRIVATE" || !sameMediaStorageSnapshot(verified, linked.media)) unavailable();
  }
}

// Standalone INTERNAL media-only workflow. Never use this from a mixed PATCH:
// that route must use the prepare/recheck/assert helpers in its existing tx.
// No route calls this function yet; no storage or metadata is deleted.
export async function updateOwnProfileMediaLinks(actor: CommunityActor, input: unknown): Promise<CommunityProfileFacts> {
  const prepared = await prepareProfileMediaPatch(actor, input);
  return withMediaWrite(actor, async (repo, freshActor) => {
    const current = await recheckPreparedProfileMediaPatch(repo, freshActor, prepared);
    const updated = await repo.updateProfileMediaLinks(prepared.ownerId, current, prepared.patch);
    await assertPreparedProfileMediaLinks(repo, prepared, updated);
    return updated;
  });
}
