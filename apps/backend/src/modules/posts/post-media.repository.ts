// COMMUNITY CONNECT V1.2 — TASK 8.5.5
// Internal only. No I/O beyond the caller's database transaction.
import { requirePostWriteEnabled } from "./post-write.config.js";
import { requireMediaUploadEnabled } from "../media/media-write.config.js";
import { requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import type { AuthenticatedCommunityActor } from "../community/community-action-session.repository.js";
import { isModerationStatus } from "../moderation/moderation-transition.policy.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import { COMMUNITY_VALIDATION_LIMITS } from "../community/community.validator.js";
import { createMediaReadRepository } from "../media/media.repository.js";
import { sameMediaStorageSnapshot } from "../media/media-access.policy.js";
import type { MediaRepositoryCandidate, MediaPostLinkCandidate } from "../media/media-repository.types.js";
import type { PostMediaLinkRow, PreparedPostMedia, PreparedPostMediaUpdate, VerifiedPostMediaLinks } from "./post-media.types.js";

type PostMediaDb = Pick<Prisma.TransactionClient,
  "post_media" | "media_files" | "users" | "user_profiles" | "posts" | "user_blocks">;
const max = COMMUNITY_VALIDATION_LIMITS.POST_MEDIA_MAX;
function unavailable(): never { throw new CommunityError("MEDIA_UNAVAILABLE"); }
function validId(id: bigint): boolean {
  return typeof id === "bigint" && id >= COMMUNITY_ID_LIMITS.MIN && id <= COMMUNITY_ID_LIMITS.MAX;
}
export function assertPostMediaIds(ids: readonly bigint[]): void {
  if (!Array.isArray(ids) || ids.length > max || !ids.every(validId) || new Set(ids).size !== ids.length) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
}
export function samePostMediaLinks(a: readonly PostMediaLinkRow[], b: readonly PostMediaLinkRow[]): boolean {
  return a.length === b.length && a.every((row, i) =>
    row.media_id === b[i]?.media_id && row.sort_order === b[i]?.sort_order);
}
function isLinkedCandidate(candidate: MediaRepositoryCandidate, ownerId: bigint, mediaId: bigint): boolean {
  return candidate.purpose === "POST" && candidate.facts.id === mediaId && candidate.metadata.id === mediaId &&
    candidate.facts.uploader.id === ownerId && candidate.facts.uploader.status === "ACTIVE" &&
    candidate.facts.uploader.deletedAt === null && candidate.facts.deletedAt === null &&
    (candidate.facts.visibility === "PRIVATE" || candidate.facts.visibility === "PUBLIC") &&
    candidate.metadata.visibility === candidate.facts.visibility && isModerationStatus(candidate.facts.status) &&
    candidate.metadata.status === candidate.facts.status;
}
function isPendingCandidate(candidate: MediaRepositoryCandidate, ownerId: bigint, mediaId: bigint): boolean {
  return isLinkedCandidate(candidate, ownerId, mediaId) && candidate.facts.visibility === "PRIVATE" &&
    candidate.facts.status === "PENDING";
}
export function createPostMediaReadRepository(db: PostMediaDb) {
  const media = createMediaReadRepository(db);
  async function assertOwnModeratedPost(ownerId: bigint, postId: bigint): Promise<void> {
    if (!validId(ownerId) || !validId(postId)) unavailable();
    const post = await media.findPersonalPostFacts(postId);
    if (post === null || post.id !== postId || post.author.id !== ownerId || post.author.status !== "ACTIVE" ||
        post.author.deletedAt !== null || post.organizationId !== null || post.deletedAt !== null ||
        !isModerationStatus(post.status)) unavailable();
  }
  async function listOwnPostMediaLinks(ownerId: bigint, postId: bigint): Promise<readonly PostMediaLinkRow[]> {
    await assertOwnModeratedPost(ownerId, postId);
    const rows = await db.post_media.findMany({ where: { post_id: postId },
      select: { media_id: true, sort_order: true }, orderBy: [{ sort_order: "asc" }, { id: "asc" }], take: max + 1 });
    // Malformed/historical links are not projected as if authorized. No truncation.
    if (rows.length > max || rows.some((row, index) => !validId(row.media_id) || row.sort_order !== index) ||
        new Set(rows.map(row => row.media_id)).size !== rows.length) unavailable();
    return rows;
  }
  async function findUnattachedPostMedia(ownerId: bigint, mediaId: bigint): Promise<MediaRepositoryCandidate> {
    if (!validId(ownerId) || !validId(mediaId)) unavailable();
    const candidate = await media.findOwnedUnattachedCandidate(mediaId, ownerId, "POST");
    if (candidate === null || !isPendingCandidate(candidate, ownerId, mediaId)) return unavailable();
    return candidate;
  }
  async function findRetainedPostMedia(ownerId: bigint, postId: bigint,
    row: PostMediaLinkRow): Promise<MediaRepositoryCandidate> {
    await assertOwnModeratedPost(ownerId, postId);
    const link = await media.findPostLinkedCandidate(row.media_id, postId, ownerId);
    if (link === null || link.postId !== postId || link.sortOrder !== row.sort_order ||
        !isLinkedCandidate(link.media, ownerId, row.media_id)) return unavailable();
    return link.media;
  }
  async function recheckLinkedPostMedia(ownerId: bigint, postId: bigint,
    prepared: PreparedPostMedia): Promise<VerifiedPostMediaLinks> {
    if (prepared.ownerId !== ownerId) unavailable();
    const rows = await listOwnPostMediaLinks(ownerId, postId);
    if (rows.length !== prepared.candidates.length) unavailable();
    const verified: MediaPostLinkCandidate[] = [];
    for (const [index, row] of rows.entries()) {
      const before = prepared.candidates[index];
      if (before === undefined || !isLinkedCandidate(before, ownerId, row.media_id)) return unavailable();
      const link = await media.findPostLinkedCandidate(row.media_id, postId, ownerId);
      if (link === null || link.postId !== postId || link.sortOrder !== index ||
          !isLinkedCandidate(link.media, ownerId, row.media_id) || !sameMediaStorageSnapshot(before, link.media) ||
          before.facts.status !== link.media.facts.status || before.facts.visibility !== link.media.facts.visibility) {
        return unavailable();
      }
      verified.push(link);
    }
    return verified;
  }
  return Object.freeze({ listOwnPostMediaLinks, findUnattachedPostMedia, findRetainedPostMedia, recheckLinkedPostMedia });
}
export function createPostMediaWriteRepository(db: PostMediaDb, actor: AuthenticatedCommunityActor) {
  const reads = createPostMediaReadRepository(db);
  function requireWriter(ownerId: bigint): void {
    requirePostWriteEnabled();
    requireMediaUploadEnabled();
    if (requireCommunityActionIdentity(actor).userId !== ownerId) throw new CommunityError("FORBIDDEN");
  }
  return Object.freeze({
    ...reads,
    // Creation only, on a new post in the SAME Serializable transaction.
    // Caller must establish action authorization and storage provenance first.
    async attachPreparedPostMedia(ownerId: bigint, postId: bigint, ids: readonly bigint[],
      prepared: PreparedPostMedia): Promise<void> {
      requireWriter(ownerId);
      assertPostMediaIds(ids);
      if (prepared.ownerId !== ownerId || prepared.candidates.length !== ids.length) unavailable();
      const previous = await reads.listOwnPostMediaLinks(ownerId, postId);
      if (previous.length !== 0) unavailable();
      for (const [index, id] of ids.entries()) {
        const before = prepared.candidates[index];
        if (before === undefined || !isPendingCandidate(before, ownerId, id)) unavailable();
        const fresh = await reads.findUnattachedPostMedia(ownerId, id);
        if (!sameMediaStorageSnapshot(before, fresh)) unavailable();
      }
      if (ids.length === 0) return;
      const result = await db.post_media.createMany({ data: ids.map((mediaId, index) => ({
        post_id: postId, media_id: mediaId, sort_order: index,
      })) });
      if (result.count !== ids.length) throw new CommunityError("CONFLICT");
      await reads.recheckLinkedPostMedia(ownerId, postId, prepared);
    },
    // Preserve existing link rows for retained media. Remove only omitted links;
    // never delete media_files or physical files. Caller owns Serializable tx.
    async replacePreparedPostMedia(ownerId: bigint, postId: bigint, ids: readonly bigint[],
      prepared: PreparedPostMediaUpdate): Promise<VerifiedPostMediaLinks> {
      requireWriter(ownerId);
      assertPostMediaIds(ids);
      const final = prepared.finalMedia;
      if (final.ownerId !== ownerId || final.candidates.length !== ids.length) unavailable();
      const previous = await reads.listOwnPostMediaLinks(ownerId, postId);
      if (!samePostMediaLinks(previous, prepared.previousLinks)) throw new CommunityError("CONFLICT");
      const oldById = new Map(previous.map(row => [row.media_id, row] as const));
      const desired = new Set(ids);
      for (const [index, id] of ids.entries()) {
        const before = final.candidates[index];
        const old = oldById.get(id);
        if (before === undefined || !(old === undefined ? isPendingCandidate(before, ownerId, id) :
          isLinkedCandidate(before, ownerId, id))) unavailable();
        const fresh = old === undefined ? await reads.findUnattachedPostMedia(ownerId, id) :
          await reads.findRetainedPostMedia(ownerId, postId, old);
        if (!sameMediaStorageSnapshot(before, fresh) || before.facts.status !== fresh.facts.status ||
          before.facts.visibility !== fresh.facts.visibility) unavailable();
      }
      for (const row of previous) {
        if (!desired.has(row.media_id)) {
          const removed = await db.post_media.deleteMany({ where: {
            post_id: postId, media_id: row.media_id, sort_order: row.sort_order,
          } });
          if (removed.count !== 1) throw new CommunityError("CONFLICT");
        }
      }
      for (const [index, id] of ids.entries()) {
        const old = oldById.get(id);
        if (old === undefined) {
          await db.post_media.create({ data: { post_id: postId, media_id: id, sort_order: index } });
        } else if (old.sort_order !== index) {
          const changed = await db.post_media.updateMany({ where: {
            post_id: postId, media_id: id, sort_order: old.sort_order,
          }, data: { sort_order: index } });
          if (changed.count !== 1) throw new CommunityError("CONFLICT");
        }
      }
      return reads.recheckLinkedPostMedia(ownerId, postId, final);
    },
  });
}
