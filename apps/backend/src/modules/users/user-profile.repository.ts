// COMMUNITY CONNECT V1.2 — TASK 8.3.3
// Internal repository only. Services must authorize all reads and writes.
import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import { requireCommunityActionIdentity, requireCommunityActionSession } from "../community/community-action-session.repository.js";
import type { AuthenticatedCommunityActor } from "../community/community-action-session.repository.js";
import { PERMISSIONS } from "../../constants/permissions.js";
import type {
  CommunityAccountFacts,
  CommunityBlockFacts,
  CommunityMediaFacts,
} from "../community/community-access.policy.js";
import type { UserProfilePatch, UserProfileSnapshot } from "./user-profile.types.js";
import { createMediaReadRepository } from "../media/media.repository.js";
import { recheckPreparedProfileMediaPatch, assertPreparedProfileMediaLinks } from "../media/profile-media.service.js";
import type { PreparedProfileMediaPatch } from "../media/profile-media.types.js";
import type { CommunityActor } from "../community/community.types.js";
import { toUserProfileFacts } from "./user-profile.dto.js";
import type { VerifiedOwnerProfileMedia } from "../media/profile-media-projection.js";
import { sameMediaAccessSnapshot, sameMediaStorageSnapshot } from "../media/media-access.policy.js";
import { requireMediaUploadEnabled } from "../media/media-write.config.js";
import { needsProfileImagePublication, isPublishedProfileImage } from "./profile-image-publication.policy.js";


type PreparedMediaWrite = Readonly<{ actor: CommunityActor; prepared: PreparedProfileMediaPatch }>;

type ProfileDb = Pick<Prisma.TransactionClient,
  "users" | "user_profiles" | "user_blocks" | "media_files" | "administrative_areas" | "posts">;

const accountSelect = { id: true, status: true, deleted_at: true } as const;
const profileSelect = {
  user_id: true, full_name: true, display_name: true, bio: true,
  avatar_id: true, cover_id: true, area_id: true,
  profile_visibility: true, created_at: true, updated_at: true,
  users: { select: accountSelect },
} as const;

function assertId(id: bigint): void {
  if (typeof id !== "bigint" || id < COMMUNITY_ID_LIMITS.MIN || id > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
}
function accountFacts(row: { id: bigint; status: string; deleted_at: Date | null }): CommunityAccountFacts {
  return { id: row.id, status: row.status, deletedAt: row.deleted_at };
}

type SelectedProfile = Prisma.user_profilesGetPayload<{ select: typeof profileSelect }>;
function snapshot(row: SelectedProfile): UserProfileSnapshot {
  const { users, ...profile } = row;
  if (users.id !== profile.user_id) throw new Error("Inconsistent profile account projection.");
  return { account: accountFacts(users), profile };
}

function createReadRepository(db: ProfileDb) {
  return Object.freeze({
    // Call only after ownership authorization, with the server-derived viewer ID.
    async findOwnContact(userId: bigint) {
      assertId(userId);
      const row = await db.users.findUnique({
        where: { id: userId }, select: { email: true, phone: true },
      });
      if (!row) throw new CommunityError("NOT_FOUND");
      return row;
    },
    async searchPublicDisplayNames(term: string, viewerId: bigint | null, before: bigint | null, take: number) {
      // Match literal user text. SQL LIKE's wildcard/escape characters must not broaden a search.
      const literal = term.replace(/[\\%_]/g, character => "\\" + character);
      return db.user_profiles.findMany({
        where: {
          profile_visibility: "PUBLIC", display_name: { contains: literal },
          ...(before === null ? {} : { user_id: { lt: before } }),
          users: { status: "ACTIVE", deleted_at: null, ...(viewerId === null ? {} : {
            user_blocks_user_blocks_blocker_idTousers: { none: { blocked_id: viewerId } },
            user_blocks_user_blocks_blocked_idTousers: { none: { blocker_id: viewerId } },
          }) },
        },
        select: { user_id: true, display_name: true }, orderBy: { user_id: "desc" }, take,
      });
    },
    media: createMediaReadRepository(db),
    async findAccount(userId: bigint): Promise<CommunityAccountFacts | null> {
      assertId(userId);
      const row = await db.users.findUnique({ where: { id: userId }, select: accountSelect });
      return row === null ? null : accountFacts(row);
    },
    async findProfile(userId: bigint): Promise<UserProfileSnapshot | null> {
      assertId(userId);
      const row = await db.user_profiles.findUnique({ where: { user_id: userId }, select: profileSelect });
      return row === null ? null : snapshot(row);
    },
    async findBlockFacts(viewerId: bigint, targetId: bigint): Promise<CommunityBlockFacts> {
      assertId(viewerId);
      assertId(targetId);
      if (viewerId === targetId) return { viewerId, targetId, blockedInEitherDirection: false };
      const edge = await db.user_blocks.findFirst({
        where: { OR: [
          { blocker_id: viewerId, blocked_id: targetId },
          { blocker_id: targetId, blocked_id: viewerId },
        ] },
        select: { id: true },
      });
      return { viewerId, targetId, blockedInEitherDirection: edge !== null };
    },
    async findArea(areaId: bigint): Promise<Readonly<{ id: bigint; isActive: boolean }> | null> {
      assertId(areaId);
      const row = await db.administrative_areas.findUnique({
        where: { id: areaId }, select: { id: true, is_active: true },
      });
      return row === null ? null : { id: row.id, isActive: row.is_active };
    },
    // Metadata facts only; existence does not authorize attachment or delivery.
    async findMediaFacts(mediaId: bigint): Promise<(CommunityMediaFacts & { readonly mimeType: string }) | null> {
      assertId(mediaId);
      const row = await db.media_files.findUnique({
        where: { id: mediaId },
        select: {
          id: true, visibility: true, status: true, deleted_at: true,
          mime_type: true, users: { select: accountSelect },
        },
      });
      return row === null ? null : {
        id: row.id, uploader: accountFacts(row.users), visibility: row.visibility,
        status: row.status, deletedAt: row.deleted_at, mimeType: row.mime_type,
      };
    },
  });
}

export type UserProfileReadRepository = ReturnType<typeof createReadRepository>;

function createWriteRepository(db: ProfileDb, actor: AuthenticatedCommunityActor) {
  const reads = createReadRepository(db);
  return Object.freeze({
    ...reads,
    // Explicit PUBLIC save only. Called after the profile/link update, in the same
    // Serializable transaction, using preflight-verified storage snapshots.
    async publishLinkedProfileImages(userId: bigint, verified: VerifiedOwnerProfileMedia): Promise<void> {
      assertId(userId);
      const identity = requireCommunityActionIdentity(actor);
      if (identity.userId !== userId || !identity.principal.permissions.includes(PERMISSIONS.PROFILE_READ) ||
          !identity.principal.permissions.includes(PERMISSIONS.PROFILE_UPDATE)) throw new CommunityError("FORBIDDEN");
      const profile = await reads.media.findProfileFacts(userId);
      if (!profile || profile.visibility !== "PUBLIC" || profile.account.status !== "ACTIVE" || profile.account.deletedAt !== null) {
        throw new CommunityError("CONFLICT");
      }
      for (const [purpose, before] of [["AVATAR", verified.avatar], ["COVER", verified.cover]] as const) {
        const id = purpose === "AVATAR" ? profile.avatarMediaId : profile.coverMediaId;
        if (id === null || before === null || before.facts.id !== id) continue;
        const link = await reads.media.findProfileLinkedCandidate(id, userId, purpose);
        if (!link || link.profileUserId !== userId || link.purpose !== purpose ||
            !sameMediaAccessSnapshot(before, link.media)) continue;
        if (!needsProfileImagePublication(profile, link.media, purpose)) continue;
        requireMediaUploadEnabled();
        const result = await db.media_files.updateMany({
          where: { id, uploaded_by: userId, deleted_at: null, storage_key: link.media.storage.key,
            storage_provider: link.media.storage.provider, visibility: "PRIVATE",
            status: link.media.facts.status === "PENDING" ? "PENDING" : "APPROVED" },
          data: { status: "APPROVED", visibility: "PUBLIC" },
        });
        if (result.count !== 1) throw new CommunityError("CONFLICT");
        const fresh = await reads.media.findProfileLinkedCandidate(id, userId, purpose);
        if (!fresh || !sameMediaStorageSnapshot(link.media, fresh.media) || !isPublishedProfileImage(profile, fresh.media, purpose)) throw new CommunityError("CONFLICT");
      }
    },
    // Caller must validate the patch and authorize the owner in this SAME transaction.
    async updateProfile(userId: bigint, patch: UserProfilePatch, mediaWrite?: PreparedMediaWrite): Promise<UserProfileSnapshot> {
      assertId(userId);
      const identity = requireCommunityActionIdentity(actor);
      if (identity.userId !== userId || !identity.principal.permissions.includes(PERMISSIONS.PROFILE_READ) ||
          !identity.principal.permissions.includes(PERMISSIONS.PROFILE_UPDATE)) throw new CommunityError("FORBIDDEN");
      const attaches = typeof patch.avatarMediaId === "bigint" || typeof patch.coverMediaId === "bigint";
      // Preserve old explicit-null unlink semantics; non-null attachment needs a
      // verified preparation and reauthorization in THIS transaction.
      if (attaches || mediaWrite !== undefined) {
        if (!attaches || mediaWrite === undefined || mediaWrite.prepared.ownerId !== userId ||
            mediaWrite.prepared.patch.avatarMediaId !== patch.avatarMediaId ||
            mediaWrite.prepared.patch.coverMediaId !== patch.coverMediaId) {
          throw new CommunityError("MEDIA_UNAVAILABLE");
        }
        await recheckPreparedProfileMediaPatch(reads.media, actor, mediaWrite.prepared);
      }
      if (patch.areaId !== undefined && patch.areaId !== null) {
        const area = await reads.findArea(patch.areaId);
        if (area === null || !area.isActive) throw new CommunityError("CONFLICT");
      }
      // Explicit allowlist prevents mass assignment; null and omission differ.
      const data: Prisma.user_profilesUncheckedUpdateInput = {
        ...(patch.fullName === undefined ? {} : { full_name: patch.fullName }),
        ...(patch.displayName === undefined ? {} : { display_name: patch.displayName }),
        ...(patch.bio === undefined ? {} : { bio: patch.bio }),
        ...(patch.avatarMediaId === undefined ? {} : { avatar_id: patch.avatarMediaId }),
        ...(patch.coverMediaId === undefined ? {} : { cover_id: patch.coverMediaId }),
        ...(patch.areaId === undefined ? {} : { area_id: patch.areaId }),
        ...(patch.profileVisibility === undefined ? {} : { profile_visibility: patch.profileVisibility }),
      };
      if (Object.keys(data).length === 0) throw new CommunityError("INVALID_REQUEST_BODY");
      // Existing MySQL ON UPDATE manages updated_at. No insert/upsert or manual timestamp.
      // Account status is also checked by the service before this statement.
      const row = await db.user_profiles.update({
        where: { user_id: userId, users: { is: { status: "ACTIVE", deleted_at: null } } },
        data,
        select: profileSelect,
      });
      const updated = snapshot(row);
      if (mediaWrite !== undefined) {
        await assertPreparedProfileMediaLinks(reads.media, mediaWrite.prepared, toUserProfileFacts(updated));
      }
      return updated;
    },
  });
}

export type UserProfileWriteRepository = ReturnType<typeof createWriteRepository>;

// One consistent view for account, profile, block and media checks.
// Keep callbacks short and free of HTTP/network side effects.
export function withUserProfileRead<T>(work: (repo: UserProfileReadRepository) => Promise<T>): Promise<T> {
  return getPrismaClient().$transaction(
    tx => work(createReadRepository(tx)),
    { isolationLevel: "RepeatableRead" },
  );
}

// Authorization and update must happen inside this callback. Serializable is
// conservative for concurrent account, area and profile changes. Do not retry
// automatically: conflicts and database errors must be handled by the service.
export function withUserProfileWrite<T>(actor: CommunityActor,
  work: (repo: UserProfileWriteRepository, freshActor: AuthenticatedCommunityActor) => Promise<T>): Promise<T> {
  return getPrismaClient().$transaction(async tx => {
    const freshActor = await requireCommunityActionSession(tx, actor);
    const result = await work(createWriteRepository(tx, freshActor), freshActor);
    await requireCommunityActionSession(tx, freshActor);
    return result;
  }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable" });
}
