// FIX-ORG-016-DIRECT
// COMMUNITY CONNECT V1.2 — TASK 8.4.4
// Internal repository. A candidate is never an authorization decision.
// No public route, binary I/O, moderation or permission changes here.
import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import { requireCommunityActionSession } from "../community/community-action-session.repository.js";
import type { AuthenticatedCommunityActor } from "../community/community-action-session.repository.js";
import type { CommunityActor } from "../community/community.types.js";
import { authorizeMediaUpload } from "./media-upload.authorization.js";
import { requireMediaUploadEnabled } from "./media-write.config.js";
import type { CommunityBlockFacts, CommunityProfileFacts, CommunityPostFacts } from "../community/community-access.policy.js";
import type { ProfileMediaPatch } from "./profile-media.types.js";
import type { CommunityMediaPurpose } from "./media.types.js";
import { mediaOriginalNameSchema } from "./media.validator.js";
import { getMediaFileLimits, isStoredMediaMime } from "./media-file.limits.js";
import { COMMUNITY_LOCAL_STORAGE_PROVIDER, getCommunityStoragePurpose } from "./media-storage-key.js";
import type {
  CommunityStorageReference, MediaRepositoryCandidate, MediaProfileLinkCandidate,
  MediaPostLinkCandidate, PersistedCommunityUpload,
} from "./media-repository.types.js";

type MediaDb = Pick<Prisma.TransactionClient, "media_files" | "users" | "user_profiles" | "posts" | "user_blocks">;
const accountSelect = { id: true, status: true, deleted_at: true } as const;
const mediaSelect = {
  id: true, uploaded_by: true, original_name: true, storage_key: true,
  storage_provider: true, mime_type: true, file_size: true, visibility: true,
  status: true, deleted_at: true, created_at: true,
  users: { select: accountSelect },
} as const satisfies Prisma.media_filesSelect;
type MediaRow = Prisma.media_filesGetPayload<{ select: typeof mediaSelect }>;

// All 15 non-Community reverse usage relations from the exported Prisma model.
// Deliberately exclude even historical/soft-deleted referencing records.
// Review this exhaustive list when the schema changes; a prefix is insufficient.
const noOutsideUsage = {
  // ORG-UI.06.1-FIX
  campaign_media: { is: null },
  community_groups_community_groups_avatar_idTomedia_files: { none: {} },
  community_groups_community_groups_cover_idTomedia_files: { none: {} },
  campaign_reports: { none: {} },
  campaign_updates: { none: {} },
  handover_media: { none: {} },
  incident_media: { none: {} },
  incident_updates: { none: {} },
  locations: { none: {} },
  message_attachments: { none: {} },
  organizations_organizations_logo_idTomedia_files: { none: {} },
  organizations_organizations_cover_idTomedia_files: { none: {} },
  resource_images: { none: {} },
  support_request_media: { none: {} },
  support_requests: { none: {} },
  support_updates: { none: {} },
  verification_documents: { none: {} },
  volunteer_task_updates: { none: {} },
} as const satisfies Prisma.media_filesWhereInput;
const noLinks = {
  ...noOutsideUsage,
  post_media: { none: {} },
  user_profiles_user_profiles_avatar_idTomedia_files: { none: {} },
  user_profiles_user_profiles_cover_idTomedia_files: { none: {} },
} as const satisfies Prisma.media_filesWhereInput;

function assertId(id: bigint): void {
  if (typeof id !== "bigint" || id < COMMUNITY_ID_LIMITS.MIN || id > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
}

function baseWhere(id: bigint, ownerId: bigint): Prisma.media_filesWhereInput {
  assertId(id);
  assertId(ownerId);
  return {
    id, uploaded_by: ownerId, deleted_at: null,
    storage_provider: COMMUNITY_LOCAL_STORAGE_PROVIDER,
    users: { is: { status: "ACTIVE", deleted_at: null } },
    ...noOutsideUsage,
  };
}

function validMetadata(purpose: CommunityMediaPurpose, name: string, mime: string, size: bigint): boolean {
  return mediaOriginalNameSchema.safeParse(name).success &&
    isStoredMediaMime(purpose,mime) &&
    typeof size === "bigint" && size > 0n && size <= BigInt(getMediaFileLimits(purpose,mime).maxBytes);
}

function toCandidate(row: MediaRow | null, purpose: CommunityMediaPurpose, ownerId: bigint): MediaRepositoryCandidate | null {
  // Exact JS comparisons also guard against case-insensitive DB collation.
  if (row === null || row.uploaded_by !== ownerId || row.users.id !== ownerId ||
      row.users.status !== "ACTIVE" || row.users.deleted_at !== null || row.deleted_at !== null ||
      row.storage_provider !== COMMUNITY_LOCAL_STORAGE_PROVIDER ||
      getCommunityStoragePurpose(row.storage_key) !== purpose ||
      (row.visibility !== "PRIVATE" && row.visibility !== "PUBLIC") ||
      !validMetadata(purpose, row.original_name, row.mime_type, row.file_size)) return null;
  return {
    metadata: { id: row.id, mime_type: row.mime_type, file_size: row.file_size,
      original_name: row.original_name, visibility: row.visibility,
      status: row.status, created_at: row.created_at },
    facts: { id: row.id, uploader: { id: row.users.id, status: row.users.status,
      deletedAt: row.users.deleted_at }, visibility: row.visibility,
      status: row.status, deletedAt: row.deleted_at },
    storage: { provider: COMMUNITY_LOCAL_STORAGE_PROVIDER, key: row.storage_key },
    purpose,
  };
}

export function createMediaReadRepository(db: MediaDb) {
  return Object.freeze({

    // ORG-UI.06.2
    // Internal candidate lookup only.
    // Caller must establish organization authorization.

    async findCampaignMediaCandidate(

      mediaId:bigint,

      campaignId:bigint,

      ownerId:bigint,

      sortOrder:number

    ):Promise<MediaRepositoryCandidate|null>{

      assertId(mediaId);
      assertId(campaignId);
      assertId(ownerId);

      if(
        !Number.isInteger(sortOrder)||
        sortOrder<0||
        sortOrder>8
      ){

        return null;

      }

      const row=await db.media_files.findFirst({

        where:{

          ...baseWhere(mediaId,ownerId),

          ...noLinks,

          visibility:"PRIVATE",

          status:"PENDING",

          mime_type:{
            in:["image/jpeg","image/png"]
          },

          // Replace only the campaign-specific
          // exclusion with the exact expected link.

          campaign_media:{

            is:{

              campaign_id:campaignId,

              sort_order:sortOrder

            }

          }

        },

        select:mediaSelect

      });

      const candidate=toCandidate(
        row,
        "COVER",
        ownerId
      );

      return (

        candidate?.facts.status==="PENDING"&&

        candidate.facts.visibility==="PRIVATE"

      )

        ?candidate

        :null;

    },

    async findAccount(ownerId: bigint) {
      assertId(ownerId);
      const row = await db.users.findUnique({ where: { id: ownerId }, select: accountSelect });
      return row === null ? null : { id: row.id, status: row.status, deletedAt: row.deleted_at };
    },
    // Resource facts for 8.4.7. Read in the SAME transaction as media links.
    async findBlockFacts(viewerId: bigint, targetId: bigint): Promise<CommunityBlockFacts> {
      assertId(viewerId); assertId(targetId);
      if (viewerId === targetId) return { viewerId, targetId, blockedInEitherDirection: false };
      const edge = await db.user_blocks.findFirst({ where: { OR: [
        { blocker_id: viewerId, blocked_id: targetId },
        { blocker_id: targetId, blocked_id: viewerId },
      ] }, select: { id: true } });
      return { viewerId, targetId, blockedInEitherDirection: edge !== null };
    },
    async findProfileFacts(userId: bigint): Promise<CommunityProfileFacts | null> {
      assertId(userId);
      const row = await db.user_profiles.findUnique({ where: { user_id: userId }, select: {
        user_id: true, avatar_id: true, cover_id: true, profile_visibility: true,
        users: { select: accountSelect },
      } });
      if (row === null || row.user_id !== userId || row.users.id !== userId) return null;
      return { account: { id: row.users.id, status: row.users.status, deletedAt: row.users.deleted_at },
        visibility: row.profile_visibility, avatarMediaId: row.avatar_id, coverMediaId: row.cover_id };
    },
    async findPersonalPostFacts(postId: bigint): Promise<CommunityPostFacts | null> {
      assertId(postId);
      const row = await db.posts.findUnique({ where: { id: postId, group_id: null }, select: {
        id: true, author_id: true, organization_id: true, status: true, deleted_at: true,
        users: { select: accountSelect },
      } });
      if (row === null || row.id !== postId || row.organization_id !== null || row.deleted_at !== null ||
          row.author_id !== row.users.id) return null;
      return { id: row.id, author: { id: row.users.id, status: row.users.status, deletedAt: row.users.deleted_at },
        organizationId: row.organization_id, status: row.status, deletedAt: row.deleted_at };
    },
    // For internal upload/attachment workflow ONLY. No generic owner-by-ID API.
    async findOwnedUnattachedCandidate(mediaId: bigint, ownerId: bigint, purpose: CommunityMediaPurpose): Promise<MediaRepositoryCandidate | null> {
      const row = await db.media_files.findFirst({
        where: { ...baseWhere(mediaId, ownerId), ...noLinks, visibility: "PRIVATE", status: "PENDING" },
        select: mediaSelect,
      });
      const candidate = toCandidate(row, purpose, ownerId);
      return candidate?.facts.status === "PENDING" && candidate.facts.visibility === "PRIVATE" ? candidate : null;
    },
    // The actual link must point to the uploader's own profile, in the right
    // slot. Reject any other links, including opposite slot on same profile.
    async findProfileLinkedCandidate(mediaId: bigint, profileUserId: bigint, purpose: "AVATAR" | "COVER"): Promise<MediaProfileLinkCandidate | null> {
      if (purpose !== "AVATAR" && purpose !== "COVER") throw new CommunityError("INVALID_REQUEST_BODY");
      const ownProfile = { some: { user_id: profileUserId }, every: { user_id: profileUserId } };
      const where: Prisma.media_filesWhereInput = {
        ...baseWhere(mediaId, profileUserId), post_media: { none: {} },
        user_profiles_user_profiles_avatar_idTomedia_files: purpose === "AVATAR" ? ownProfile : { none: {} },
        user_profiles_user_profiles_cover_idTomedia_files: purpose === "COVER" ? ownProfile : { none: {} },
      };
      const candidate = toCandidate(await db.media_files.findFirst({ where, select: mediaSelect }), purpose, profileUserId);
      return candidate === null ? null : { media: candidate, profileUserId, purpose };
    },
    // Conservative V1.2: only a single personal post link, belonging to the
    // uploader. No organization posts, deleted posts or cross-post reuse.
    async findPostLinkedCandidate(mediaId: bigint, postId: bigint, ownerId: bigint): Promise<MediaPostLinkCandidate | null> {
      assertId(postId);
      const edgeWhere = { post_id: postId, posts: { is: { author_id: ownerId, organization_id: null, group_id: null, deleted_at: null } } };
      const row = await db.media_files.findFirst({
        where: { ...baseWhere(mediaId, ownerId),
          user_profiles_user_profiles_avatar_idTomedia_files: { none: {} },
          user_profiles_user_profiles_cover_idTomedia_files: { none: {} },
          post_media: { some: edgeWhere, every: edgeWhere },
        },
        select: { ...mediaSelect, post_media: { select: { post_id: true, sort_order: true }, take: 2 } },
      });
      const candidate = toCandidate(row, "POST", ownerId);
      const edge = row?.post_media[0];
      if (candidate === null || row?.post_media.length !== 1 || !edge || edge.post_id !== postId ||
          !Number.isInteger(edge.sort_order) || edge.sort_order < 0 || edge.sort_order > 4_294_967_295) return null;
      return { media: candidate, postId, sortOrder: edge.sort_order };
    },
    // Group branding is scoped to exactly one slot of one group. Do not
    // relax the existing profile/post/unattached candidate filters.

    // ORG-SIMPLE.04.2.2A


    async findManagedCampaignImageCandidate(
      mediaId:bigint,
      campaignId:bigint,
      ownerId:bigint,
      slot:number
    ):Promise<MediaRepositoryCandidate|null>{

      assertId(mediaId);
      assertId(campaignId);
      assertId(ownerId);

      if(!Number.isInteger(slot)||slot<0||slot>8){
        return null;
      }

      const row=await db.media_files.findFirst({
        where:{
          ...baseWhere(mediaId,ownerId),
          ...noLinks,
          OR:[
            {status:"PENDING",visibility:"PRIVATE"},
            {status:"APPROVED",visibility:"PUBLIC"}
          ],
          mime_type:{in:["image/jpeg","image/png"]},
          campaign_media:{
            is:{
              campaign_id:campaignId,
              sort_order:slot
            }
          }
        },
        select:mediaSelect
      });

      const candidate=toCandidate(
        row,"COVER",ownerId
      );

      return candidate&&(
        (
          candidate.facts.status==="PENDING"&&
          candidate.facts.visibility==="PRIVATE"
        )||
        (
          candidate.facts.status==="APPROVED"&&
          candidate.facts.visibility==="PUBLIC"
        )
      )?candidate:null;
    },
    async findPublicCampaignImageCandidate(
      mediaId:bigint,
      campaignId:bigint,
      sortOrder:number
    ):Promise<MediaRepositoryCandidate|null>{

      assertId(mediaId);
      assertId(campaignId);

      if(
        !Number.isInteger(sortOrder)||
        sortOrder<0||
        sortOrder>8
      ){
        return null;
      }

      const row=await db.media_files.findFirst({

        where:{

          ...noLinks,

          id:mediaId,

          deleted_at:null,

          storage_provider:
            COMMUNITY_LOCAL_STORAGE_PROVIDER,

          status:"APPROVED",

          visibility:"PUBLIC",

          mime_type:{
            in:["image/jpeg","image/png"]
          },

          users:{
            is:{
              status:"ACTIVE",
              deleted_at:null
            }
          },

          campaign_media:{
            is:{
              campaign_id:campaignId,
              sort_order:sortOrder
            }
          }

        },

        select:mediaSelect

      });

      if(!row)return null;

      const candidate=toCandidate(
        row,
        "COVER",
        row.uploaded_by
      );

      if(
        !candidate||
        candidate.facts.status!=="APPROVED"||
        candidate.facts.visibility!=="PUBLIC"
      ){
        return null;
      }

      return candidate;

    },

    async findOrganizationBrandingCandidate(
      mediaId: bigint,
      organizationId: bigint,
      purpose: "AVATAR" | "COVER", mode: "private" | "public" = "private"
    ): Promise<MediaRepositoryCandidate | null> {

      assertId(mediaId);
      assertId(organizationId);

      const ownOrganization = {
        some: { id: organizationId },
        every: { id: organizationId },
      };

      const row = await db.media_files.findFirst({
        where: {
          ...noLinks,
          id: mediaId,
          deleted_at: null,
          storage_provider: COMMUNITY_LOCAL_STORAGE_PROVIDER,
          visibility: mode === "public" ? "PUBLIC" : "PRIVATE",
          status: mode === "public" ? "APPROVED" : "PENDING",
          users: {
            is: { status: "ACTIVE", deleted_at: null },
          },
          organizations_organizations_logo_idTomedia_files:
            purpose === "AVATAR"
              ? ownOrganization
              : { none: {} },
          organizations_organizations_cover_idTomedia_files:
            purpose === "COVER"
              ? ownOrganization
              : { none: {} },
        },
        select: mediaSelect,
      });

      const candidate = row &&
        toCandidate(row, purpose, row.uploaded_by);

      return candidate?.facts.status === (mode === "public" ? "APPROVED" : "PENDING") &&
        candidate.facts.visibility === (mode === "public" ? "PUBLIC" : "PRIVATE")
          ? candidate
          : null;
    },

    async findGroupBrandingCandidate(mediaId: bigint, groupId: bigint,
      purpose: "AVATAR" | "COVER"): Promise<MediaRepositoryCandidate | null> {
      assertId(mediaId);
      assertId(groupId);
      const ownGroup = { some: { id: groupId }, every: { id: groupId } };
      const row = await db.media_files.findFirst({
        where: {
          id: mediaId, deleted_at: null, storage_provider: COMMUNITY_LOCAL_STORAGE_PROVIDER,
          status: "APPROVED", visibility: "PRIVATE",
          users: { is: { status: "ACTIVE", deleted_at: null } },
          ...noLinks,
          community_groups_community_groups_avatar_idTomedia_files: purpose === "AVATAR" ? ownGroup : { none: {} },
          community_groups_community_groups_cover_idTomedia_files: purpose === "COVER" ? ownGroup : { none: {} },
        },
        select: mediaSelect,
      });
      const candidate = row && toCandidate(row, purpose, row.uploaded_by);
      return candidate?.facts.status === "APPROVED" && candidate.facts.visibility === "PRIVATE" ? candidate : null;
    },
    async findGroupPostLinkedCandidate(mediaId: bigint, postId: bigint, ownerId: bigint, groupId: bigint): Promise<MediaPostLinkCandidate | null> {
      assertId(postId);
      assertId(groupId);
      const edgeWhere = { post_id: postId, posts: { is: { author_id: ownerId, organization_id: null, group_id: groupId, deleted_at: null } } };
      const row = await db.media_files.findFirst({
        where: { ...baseWhere(mediaId, ownerId),
          user_profiles_user_profiles_avatar_idTomedia_files: { none: {} },
          user_profiles_user_profiles_cover_idTomedia_files: { none: {} },
          post_media: { some: edgeWhere, every: edgeWhere },
        },
        select: { ...mediaSelect, post_media: { select: { post_id: true, sort_order: true }, take: 2 } },
      });
      const candidate = toCandidate(row, "POST", ownerId);
      const edge = row?.post_media[0];
      if (candidate === null || row?.post_media.length !== 1 || !edge || edge.post_id !== postId ||
          !Number.isInteger(edge.sort_order) || edge.sort_order < 0 || edge.sort_order > 4_294_967_295) return null;
      return { media: candidate, postId, sortOrder: edge.sort_order };
    },
  });
}

export type MediaReadRepository = ReturnType<typeof createMediaReadRepository>;

function createWriteRepository(db: MediaDb, actor: AuthenticatedCommunityActor) {
  const reads = createMediaReadRepository(db);
  async function requireOwner(ownerId: bigint, purpose: CommunityMediaPurpose): Promise<void> {
    requireMediaUploadEnabled();
    if (await authorizeMediaUpload(reads, actor, purpose) !== ownerId) {
      throw new CommunityError("FORBIDDEN");
    }
  }
  return Object.freeze({
    ...reads,
    // Internal primitive for 8.4.8. Call only after rechecking a prepared
    // media patch in THIS Serializable transaction. No file I/O here.
    async updateProfileMediaLinks(ownerId: bigint, expected: CommunityProfileFacts,
      patch: ProfileMediaPatch): Promise<CommunityProfileFacts> {
      assertId(ownerId);
      await requireOwner(ownerId, "AVATAR");
      if (expected.account.id !== ownerId) throw new CommunityError("FORBIDDEN");
      if (patch.avatarMediaId === undefined && patch.coverMediaId === undefined) {
        throw new CommunityError("INVALID_REQUEST_BODY");
      }
      if (patch.avatarMediaId !== undefined && patch.avatarMediaId !== null) assertId(patch.avatarMediaId);
      if (patch.coverMediaId !== undefined && patch.coverMediaId !== null) assertId(patch.coverMediaId);
      const avatar = patch.avatarMediaId === undefined ? expected.avatarMediaId : patch.avatarMediaId;
      const cover = patch.coverMediaId === undefined ? expected.coverMediaId : patch.coverMediaId;
      if (avatar !== null && avatar === cover) throw new CommunityError("MEDIA_UNAVAILABLE");
      for (const [id, purpose] of [[patch.avatarMediaId, "AVATAR"], [patch.coverMediaId, "COVER"]] as const) {
        if (id !== undefined && id !== null && await reads.findOwnedUnattachedCandidate(id, ownerId, purpose) === null) {
          throw new CommunityError("MEDIA_UNAVAILABLE");
        }
      }
      const data: Prisma.user_profilesUncheckedUpdateManyInput = {
        ...(patch.avatarMediaId === undefined ? {} : { avatar_id: patch.avatarMediaId }),
        ...(patch.coverMediaId === undefined ? {} : { cover_id: patch.coverMediaId }),
      };
      const result = await db.user_profiles.updateMany({
        where: { user_id: ownerId, avatar_id: expected.avatarMediaId, cover_id: expected.coverMediaId,
          users: { is: { status: "ACTIVE", deleted_at: null } } }, data,
      });
      if (result.count !== 1) throw new CommunityError("CONFLICT");
      const updated = await reads.findProfileFacts(ownerId);
      if (updated === null || updated.avatarMediaId !== avatar || updated.coverMediaId !== cover) {
        throw new CommunityError("CONFLICT");
      }
      return updated;
    },
    // Caller must authorize the fresh principal/action and establish that the
    // canonical bytes were exclusively stored under this server-generated key.
    // Not callable from HTTP before 8.4.6; B01 still blocks write acceptance.
    async createPendingUpload(ownerId: bigint, upload: PersistedCommunityUpload): Promise<bigint> {
      assertId(ownerId);
      await requireOwner(ownerId, upload.purpose);
      if (upload.provider !== COMMUNITY_LOCAL_STORAGE_PROVIDER || getCommunityStoragePurpose(upload.key) !== upload.purpose ||
          !validMetadata(upload.purpose, upload.originalName, upload.mimeType, upload.fileSize)) {
        throw new CommunityError("INVALID_REQUEST_BODY");
      }
      const account = await db.users.findUnique({ where: { id: ownerId }, select: accountSelect });
      if (account === null || account.id !== ownerId || account.status !== "ACTIVE" || account.deleted_at !== null) {
        throw new CommunityError("FORBIDDEN");
      }
      // Explicit column allowlist. No upsert, no client status/visibility.
      const data: Prisma.media_filesUncheckedCreateInput = {
        uploaded_by: ownerId, original_name: upload.originalName,
        storage_key: upload.key, storage_provider: COMMUNITY_LOCAL_STORAGE_PROVIDER,
        mime_type: upload.mimeType, file_size: upload.fileSize,
        visibility: "PRIVATE", status: "PENDING",
      };
      const row = await db.media_files.create({ data, select: { id: true } });
      assertId(row.id);
      return row.id;
    },
    // Candidate-only soft-delete primitive. Future service must prove origin
    // independently and authorize action in THIS transaction. No filesystem I/O.
    async softDeletePendingUnattachedUpload(mediaId: bigint, ownerId: bigint, purpose: CommunityMediaPurpose,
      expectedStorage: CommunityStorageReference): Promise<void> {
      await requireOwner(ownerId, purpose);
      const candidate = await reads.findOwnedUnattachedCandidate(mediaId, ownerId, purpose);
      if (candidate === null || expectedStorage.provider !== COMMUNITY_LOCAL_STORAGE_PROVIDER ||
          candidate.storage.key !== expectedStorage.key) throw new CommunityError("MEDIA_UNAVAILABLE");
      const result = await db.media_files.updateMany({
        where: { ...baseWhere(mediaId, ownerId), ...noLinks, visibility: "PRIVATE", status: "PENDING",
          storage_key: candidate.storage.key },
        data: { deleted_at: new Date() },
      });
      if (result.count !== 1) throw new CommunityError("CONFLICT");
    },
  });
}

export type MediaWriteRepository = ReturnType<typeof createWriteRepository>;

// Keep authorization and database checks in the same transaction. Do not run
// filesystem operations, network calls, or HTTP responses inside callbacks.
export function withMediaRead<T>(work: (repo: MediaReadRepository) => Promise<T>): Promise<T> {
  return getPrismaClient().$transaction(tx => work(createMediaReadRepository(tx)), { isolationLevel: "RepeatableRead" });
}

// D07.6: short authenticated DB-only read. Keep filesystem I/O outside.
// No write feature flag required for owner metadata. Uses the existing lock
// order and verifies the current principal, not just the middleware snapshot.
export function withMediaAuthorizedRead<T>(actor: CommunityActor,
  work: (repo: MediaReadRepository, freshActor: AuthenticatedCommunityActor) => Promise<T>): Promise<T> {
  return getPrismaClient().$transaction(async tx => {
    const freshActor = await requireCommunityActionSession(tx, actor);
    const result = await work(createMediaReadRepository(tx), freshActor);
    await requireCommunityActionSession(tx, freshActor);
    return result;
  }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "RepeatableRead"
        : "Serializable" });
}

export function withMediaWrite<T>(actor: CommunityActor,
  work: (repo: MediaWriteRepository, freshActor: AuthenticatedCommunityActor) => Promise<T>): Promise<T> {
  requireMediaUploadEnabled();
  return getPrismaClient().$transaction(async tx => {
    const freshActor = await requireCommunityActionSession(tx, actor);
    const result = await work(createWriteRepository(tx, freshActor), freshActor);
    requireMediaUploadEnabled();
    await requireCommunityActionSession(tx, freshActor);
    return result;
  }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable" });
}
