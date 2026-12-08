// QA-FEED-001

const directPublish = isPostDirectPublishEnabled;

import { insertNotification } from "../notifications/notification.repository.js";
// COMMUNITY CONNECT V1.2 — TASK 8.5.3
// Internal data primitives only. Services must authorize the verified actor and
// each action in the SAME transaction. No public post query or write route yet.
import { followingAuthorFilter } from "./post-following-filter.js";
import { getPrismaClient } from "../../config/prisma.js";
import { requireCommunityActionIdentity, requireCommunityActionSession } from "../community/community-action-session.repository.js";
import {
  requirePostWriteEnabled,
  isPostDirectPublishEnabled,
} from "./post-write.config.js";
import type { AuthenticatedCommunityActor } from "../community/community-action-session.repository.js";
import type { CommunityActor } from "../community/community.types.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import type { CommunityAccountFacts, CommunityBlockFacts } from "../community/community-access.policy.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import type { CommunityPage } from "../community/community.types.js";
import { MODERATION_STATUS, MODERATION_TARGET } from "../moderation/moderation.constants.js";
import { isModerationStatus, getOwnerContentEditNextStatus } from "../moderation/moderation-transition.policy.js";
import { requireActivePostCategory } from "./post-category.repository.js";
import { createMediaReadRepository } from "../media/media.repository.js";
import { createPostMediaReadRepository, createPostMediaWriteRepository, samePostMediaLinks } from "./post-media.repository.js";
import type { PreparedPostMedia, PreparedPostMediaUpdate } from "./post-media.types.js";
import { requireMediaUploadEnabled } from "../media/media-write.config.js";
import { parseCreatePost, parseUpdatePost } from "./post.validator.js";
import type { PostCreateInput, PostUpdateInput, PostListQuery, PostSnapshot, PostRow } from "./post.types.js";

// No raw SQL, new client, schema changes, or filesystem operations.
type PostDb = Pick<Prisma.TransactionClient,
  "posts" | "post_categories" | "users" | "user_blocks" | "administrative_areas" |
  "post_media" | "media_files" | "user_profiles" | "audit_logs" |
  "notifications" | "notification_settings">;
const accountSelect = { id: true, status: true, deleted_at: true } as const;
const postSelect = {
  id: true, author_id: true, organization_id: true, category_id: true, shared_post_id: true,
  title: true, content: true, area_id: true, status: true,
  deleted_at: true, created_at: true, updated_at: true,
  users: { select: {
    ...accountSelect,
    user_profiles: { select: {
      user_id: true, display_name: true, profile_visibility: true,
      avatar_id: true, cover_id: true,
    } },
  } },
  post_categories: { select: { id: true, name: true, description: true, is_active: true } },
} as const;
type SelectedPost = Prisma.postsGetPayload<{ select: typeof postSelect }>;

function assertId(id: bigint): void {
  if (typeof id !== "bigint" || id < COMMUNITY_ID_LIMITS.MIN || id > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
}
function idText(id: bigint): string { assertId(id); return id.toString(); }
function accountFacts(row: { id: bigint; status: string; deleted_at: Date | null }): CommunityAccountFacts {
  return { id: row.id, status: row.status, deletedAt: row.deleted_at };
}
function toSnapshot(row: SelectedPost): PostSnapshot {
  const { users, post_categories, ...post } = row;
  if (users.id !== post.author_id || post_categories.id !== post.category_id) {
    throw new Error("Inconsistent post repository projection.");
  }
  const authorAccount = accountFacts(users);
  const profile = users.user_profiles;
  if (profile !== null && profile.user_id !== authorAccount.id) {
    throw new Error("Inconsistent post author profile projection.");
  }
  return {
    post, authorAccount, category: post_categories,
    authorProfile: profile === null ? null : {
      displayName: profile.display_name,
      profile: { account: authorAccount, visibility: profile.profile_visibility,
        avatarMediaId: profile.avatar_id, coverMediaId: profile.cover_id },
    },
  };
}

// Owner-only predicate. A DB predicate is not a permission grant.
// Exact runtime validation also rejects malformed case-insensitive matches.
function ownerWhere(ownerId: bigint): Prisma.postsWhereInput {
  assertId(ownerId);
  return { author_id: ownerId, organization_id: null, group_id: null, deleted_at: null,
    status: { in: Object.values(MODERATION_STATUS) }, users: { is: { status: "ACTIVE", deleted_at: null } } };
}
function assertOwnerSnapshot(snapshot: PostSnapshot, ownerId: bigint): void {
  const { post, authorAccount } = snapshot;
  // Exact checks protect against case-insensitive database collations.
  if (post.author_id !== ownerId || authorAccount.id !== ownerId ||
      post.organization_id !== null || post.deleted_at !== null || !isModerationStatus(post.status) ||
      authorAccount.status !== "ACTIVE" || authorAccount.deletedAt !== null) {
    throw new CommunityError("NOT_FOUND");
  }
}

function createReadRepository(db: PostDb) {
  return Object.freeze({
    postMedia: createPostMediaReadRepository(db),
    findProfileFacts: createMediaReadRepository(db).findProfileFacts,
    // Validate the real DB category, not an HTTP-supplied active flag.
    async requireActiveCategory(categoryId: bigint) {
      return requireActivePostCategory(db, categoryId);
    },
    async findAccount(userId: bigint): Promise<CommunityAccountFacts | null> {
      assertId(userId);
      const row = await db.users.findUnique({ where: { id: userId }, select: accountSelect });
      return row === null ? null : accountFacts(row);
    },
    async findBlockFacts(viewerId: bigint, targetId: bigint): Promise<CommunityBlockFacts> {
      assertId(viewerId); assertId(targetId);
      if (viewerId === targetId) return { viewerId, targetId, blockedInEitherDirection: false };
      const edge = await db.user_blocks.findFirst({ where: { OR: [
        { blocker_id: viewerId, blocked_id: targetId },
        { blocker_id: targetId, blocked_id: viewerId },
      ] }, select: { id: true } });
      return { viewerId, targetId, blockedInEitherDirection: edge !== null };
    },
    async findArea(areaId: bigint): Promise<Readonly<{ id: bigint; isActive: boolean }> | null> {
      assertId(areaId);
      const row = await db.administrative_areas.findUnique({ where: { id: areaId },
        select: { id: true, is_active: true } });
      return row === null ? null : { id: row.id, isActive: row.is_active };
    },
    // Dormant B03.8 query. Caller must authorize the viewer, apply exact
    // policy/DTO mapping in this transaction and keep PUBLIC gates closed.
    async listModeratedPostCandidates(viewerId: bigint | null, query: PostListQuery,
      searchText?: string, savedBy?: bigint, authorId?: bigint, followingBy?: bigint): Promise<CommunityPage<PostSnapshot>> {
      const window = buildCommunityPageWindow(query);
      if (viewerId !== null) assertId(viewerId);
      if (authorId !== undefined) assertId(authorId);
      if (savedBy !== undefined && savedBy !== viewerId) throw new CommunityError("FORBIDDEN");
      if (followingBy !== undefined && (followingBy !== viewerId || savedBy !== undefined || authorId !== undefined || searchText !== undefined)) throw new CommunityError("FORBIDDEN");
      if (query.categoryId !== undefined) assertId(query.categoryId);
      if (query.areaId !== undefined) assertId(query.areaId);
      if (searchText !== undefined && (typeof searchText !== "string" || searchText.trim() !== searchText ||
          searchText.length === 0 || Array.from(searchText).length > 200)) throw new CommunityError("INVALID_REQUEST_BODY");
      const literal = searchText?.replace(/[\\%_]/g, c => "\\" + c);
      const where: Prisma.postsWhereInput = {
        organization_id: null, group_id: null, deleted_at: null, status: MODERATION_STATUS.APPROVED,
        post_categories: { is: { is_active: true } },
        users: { is: { status: "ACTIVE", deleted_at: null,
          ...(followingBy === undefined ? {} : followingAuthorFilter(followingBy)),
          ...(viewerId === null ? {} : {
            user_blocks_user_blocks_blocker_idTousers: { none: { blocked_id: viewerId } },
            user_blocks_user_blocks_blocked_idTousers: { none: { blocker_id: viewerId } },
          }),
        } },
        ...(query.categoryId === undefined ? {} : { category_id: query.categoryId }),
        ...(query.areaId === undefined ? {} : { area_id: query.areaId }),
        ...(authorId === undefined ? {} : { author_id: authorId }),
        ...(window.beforeId === null ? {} : { id: { lt: window.beforeId } }),
        ...(savedBy === undefined ? {} : { post_saves: { some: { user_id: savedBy } } }),
        ...(literal === undefined ? {} : { OR: [{ title: { contains: literal } }, { content: { contains: literal } }] }),
      };
      const rows = await db.posts.findMany({ where, select: postSelect, orderBy: { id: "desc" }, take: window.take });
      const snapshots = rows.map(toSnapshot);
      // MySQL collation may match malformed status strings. Abort instead of
      // returning their data or a cursor. Exact query-level handling remains
      // a prerequisite for public release.
      if (snapshots.some(x => (followingBy !== undefined && (x.authorAccount.id === followingBy || x.authorProfile?.profile.visibility !== "PUBLIC")) || (authorId !== undefined && x.post.author_id !== authorId) || x.post.status !== MODERATION_STATUS.APPROVED || x.post.deleted_at !== null ||
        x.post.organization_id !== null || x.authorAccount.status !== "ACTIVE" || x.authorAccount.deletedAt !== null ||
        !x.category.is_active)) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
      return finishCommunityPage(snapshots, query, item => item.post.id);
    },
    async findPublicPost(postId: bigint): Promise<PostSnapshot | null> {
      assertId(postId);
      const row = await db.posts.findUnique({ where: { id: postId, group_id: null }, select: postSelect });
      if (!row || row.status !== "APPROVED" || row.deleted_at !== null || row.organization_id !== null ||
          row.users.status !== "ACTIVE" || row.users.deleted_at !== null || !row.post_categories.is_active) return null;
      return toSnapshot(row);
    },
    async listApprovedAttachments(postId: bigint, ownerId: bigint) {
      assertId(postId); assertId(ownerId);
      const scoped = await db.posts.findFirst({ where: { id: postId, author_id: ownerId, organization_id: null, group_id: null, deleted_at: null }, select: { id: true } });
      if (!scoped) throw new CommunityError("NOT_FOUND");
      const links = await db.post_media.findMany({where:{post_id:postId}, select:{media_id:true,sort_order:true}, orderBy:[{sort_order:"asc"},{id:"asc"}],take:11});
      if (links.length > 10 || links.some((l,i)=>l.sort_order !== i)) throw new CommunityError("MEDIA_UNAVAILABLE");
      const media = createMediaReadRepository(db);
      const results = [];
      for (const link of links) {
        const candidate = await media.findPostLinkedCandidate(link.media_id,postId,ownerId);
        if (!candidate || candidate.sortOrder !== link.sort_order || candidate.media.facts.status !== "APPROVED") continue;
        const audit = await db.audit_logs.findFirst({where:{entity_type:"MEDIA_FILE",entity_id:link.media_id,action:{in:["COMMUNITY_MODERATION_APPROVE","COMMUNITY_AUTO_PUBLISH_MEDIA"]}},orderBy:{id:"desc"},select:{details:true}});
        const details = audit?.details;
        if (!details || typeof details !== "object" || Array.isArray(details) || typeof details.mediaSha256 !== "string" || !/^[0-9a-f]{64}$/.test(details.mediaSha256)) continue;
        results.push({candidate,sha256:details.mediaSha256});
      }
      return results;
    },
    async findOwnPost(ownerId: bigint, postId: bigint): Promise<PostSnapshot | null> {
      assertId(postId);
      const row = await db.posts.findFirst({ where: { ...ownerWhere(ownerId), id: postId }, select: postSelect });
      if (row === null) return null;
      const result = toSnapshot(row);
      assertOwnerSnapshot(result, ownerId);
      return result;
    },
    async listOwnPosts(ownerId: bigint, query: PostListQuery): Promise<CommunityPage<PostSnapshot>> {
      const window = buildCommunityPageWindow(query);
      if (query.categoryId !== undefined) assertId(query.categoryId);
      if (query.areaId !== undefined) assertId(query.areaId);
      const rows = await db.posts.findMany({
        where: { ...ownerWhere(ownerId),
          ...(query.categoryId === undefined ? {} : { category_id: query.categoryId }),
          ...(query.areaId === undefined ? {} : { area_id: query.areaId }),
          ...(window.beforeId === null ? {} : { id: { lt: window.beforeId } }),
        }, select: postSelect, orderBy: { id: "desc" }, take: window.take,
      });
      const snapshots = rows.map(row => {
        const result = toSnapshot(row); assertOwnerSnapshot(result, ownerId); return result;
      });
      return finishCommunityPage(snapshots, query, item => item.post.id);
    },
  });
}
export type PostReadRepository = ReturnType<typeof createReadRepository>;

// Reuse the authoritative validators even for internal normalized inputs.
// Explicit field allowlist; no arbitrary ORM update payload is accepted.
function validateCreate(input: PostCreateInput): PostCreateInput {
  return parseCreatePost({ categoryId: idText(input.categoryId), title: input.title, content: input.content,
    ...(input.areaId === undefined ? {} : { areaId: input.areaId === null ? null : idText(input.areaId) }),
    ...(input.mediaIds === undefined ? {} : { mediaIds: input.mediaIds.map(idText) }),
  });
}
function validateUpdate(input: PostUpdateInput): PostUpdateInput {
  return parseUpdatePost({
    ...(input.categoryId === undefined ? {} : { categoryId: idText(input.categoryId) }),
    ...(input.title === undefined ? {} : { title: input.title }),
    ...(input.content === undefined ? {} : { content: input.content }),
    ...(input.areaId === undefined ? {} : { areaId: input.areaId === null ? null : idText(input.areaId) }),
    ...(input.mediaIds === undefined ? {} : { mediaIds: input.mediaIds.map(idText) }),
  });
}

// Compare all mutable post fields as well as timestamp; timestamp precision
// alone is not a sufficient revision token on the existing MySQL schema.
function samePostRevision(a: PostRow, b: PostRow): boolean {
  return a.id === b.id && a.author_id === b.author_id && a.organization_id === b.organization_id &&
    a.shared_post_id === b.shared_post_id && a.category_id === b.category_id && a.title === b.title && a.content === b.content &&
    a.area_id === b.area_id && a.status === b.status &&
    (a.deleted_at?.getTime() ?? null) === (b.deleted_at?.getTime() ?? null) &&
    a.created_at.getTime() === b.created_at.getTime() && a.updated_at.getTime() === b.updated_at.getTime();
}

// D06.7: private factory bound to the freshly verified transaction actor.
function createWriteRepository(db: PostDb, actor: AuthenticatedCommunityActor) {
  const reads = createReadRepository(db);
  const postMedia = createPostMediaWriteRepository(db, actor);
  async function requireActiveOwner(ownerId: bigint): Promise<void> {
    requirePostWriteEnabled();
    if (requireCommunityActionIdentity(actor).userId !== ownerId) throw new CommunityError("FORBIDDEN");
    const account = await reads.findAccount(ownerId);
    if (account === null || account.id !== ownerId || account.status !== "ACTIVE" || account.deletedAt !== null) {
      throw new CommunityError("FORBIDDEN");
    }
  }
  async function requireActiveArea(areaId: bigint | null | undefined): Promise<void> {
    if (areaId === null || areaId === undefined) return;
    const area = await reads.findArea(areaId);
    if (area === null || area.id !== areaId || !area.isActive) throw new CommunityError("CONFLICT");
  }
  async function requireOwnPost(ownerId: bigint, postId: bigint): Promise<PostSnapshot> {
    const current = await reads.findOwnPost(ownerId, postId);
    if (current === null) throw new CommunityError("NOT_FOUND");
    return current;
  }
  return Object.freeze({
    ...reads,
    // Internal primitive: service must establish action/resource authorization in the same transaction.
    async createPendingPost(ownerId: bigint, input: PostCreateInput, prepared?: PreparedPostMedia, verifiedHashes: ReadonlyMap<bigint,string> = new Map()): Promise<PostSnapshot> {
      await requireActiveOwner(ownerId);
      const dataIn = validateCreate(input);
      const ids = dataIn.mediaIds ?? [];
      if (ids.length !== 0) {
        requireMediaUploadEnabled();
        if (prepared === undefined || prepared.ownerId !== ownerId || prepared.candidates.length !== ids.length) {
          throw new CommunityError("MEDIA_UNAVAILABLE");
        }
      } else if (prepared !== undefined && (prepared.ownerId !== ownerId || prepared.candidates.length !== 0)) {
        throw new CommunityError("MEDIA_UNAVAILABLE");
      }
      await requireActivePostCategory(db, dataIn.categoryId);
      await requireActiveArea(dataIn.areaId);
      const data: Prisma.postsUncheckedCreateInput = {
        author_id: ownerId, organization_id: null, group_id: null, category_id: dataIn.categoryId,
        title: dataIn.title, content: dataIn.content, area_id: dataIn.areaId ?? null,
        status: directPublish() ? MODERATION_STATUS.APPROVED : MODERATION_STATUS.PENDING,
      };
      const result = toSnapshot(await db.posts.create({ data, select: postSelect }));
      assertOwnerSnapshot(result, ownerId);
      if (ids.length !== 0 && prepared !== undefined) {
        await postMedia.attachPreparedPostMedia(
          ownerId,result.post.id,ids,prepared
        );

        if(directPublish()){

          for(const id of ids){

            const hash=verifiedHashes.get(id);

            if(!hash||!/^[0-9a-f]{64}$/.test(hash)){
              throw new CommunityError(
                "MEDIA_UNAVAILABLE"
              );
            }

            const changed=await db.media_files.updateMany({

              where:{
                id,
                uploaded_by:ownerId,
                deleted_at:null,
                visibility:"PRIVATE",
                status:"PENDING"
              },

              data:{
                status:"APPROVED"
              }

            });

            if(changed.count!==1){
              throw new CommunityError("CONFLICT");
            }

            await db.audit_logs.create({

              data:{
                actor_id:ownerId,
                entity_type:"MEDIA_FILE",
                entity_id:id,
                action:"COMMUNITY_AUTO_PUBLISH_MEDIA",

                details:{
                  mediaSha256:hash,
                  postId:String(result.post.id)
                }
              },

              select:{id:true}

            });

          }

        }

      }
      if(!directPublish()){
        await insertNotification(db,{
          userId:ownerId,
          type:"POST_PENDING",
          title:"Bài viết đang chờ kiểm duyệt",
          body:"Bài viết mới của bạn đã được gửi để kiểm duyệt.",
          payload:{postId:String(result.post.id)}
        });
      }
      return result;
    },
    async listCreatedPostLinks(
      ownerId:bigint,
      postId:bigint,
      prepared:PreparedPostMedia
    ){

      if(!directPublish()){
        return reads.postMedia.recheckLinkedPostMedia(
          ownerId,postId,prepared
        );
      }

      if(prepared.ownerId!==ownerId){
        throw new CommunityError("FORBIDDEN");
      }

      const rows=await reads.postMedia.listOwnPostMediaLinks(
        ownerId,postId
      );

      if(rows.length!==prepared.candidates.length){
        throw new CommunityError("CONFLICT");
      }

      const links=[];

      for(const [index,row] of rows.entries()){

        const before=prepared.candidates[index];

        if(!before||
           before.facts.id!==row.media_id||
           row.sort_order!==index){
          throw new CommunityError("MEDIA_UNAVAILABLE");
        }

        const media=await reads.postMedia.findRetainedPostMedia(
          ownerId,postId,row
        );

        if(media.facts.status!=="APPROVED"||
           media.facts.visibility!==before.facts.visibility||
           media.storage.key!==before.storage.key||
           media.storage.provider!==before.storage.provider){
          throw new CommunityError("MEDIA_UNAVAILABLE");
        }

        links.push({
          media,
          postId,
          sortOrder:row.sort_order
        });

      }

      return links;

    },
    async updateOwnPendingPost(ownerId: bigint, postId: bigint, input: PostUpdateInput,
      expected: PostRow, prepared: PreparedPostMediaUpdate): Promise<PostSnapshot> {
      await requireActiveOwner(ownerId);
      const current = await requireOwnPost(ownerId, postId);
      // Reposts can only change caption through the dedicated owner route.
      if (current.post.shared_post_id !== null) throw new CommunityError("CONFLICT");
      if (!samePostRevision(current.post, expected)) throw new CommunityError("CONFLICT");
      const patch = validateUpdate(input);

      if(directPublish()&&patch.mediaIds!==undefined){
        throw new CommunityError("INVALID_REQUEST_BODY");
      }
      const previous = await reads.postMedia.listOwnPostMediaLinks(ownerId, postId);
      if (!samePostMediaLinks(previous, prepared.previousLinks)) throw new CommunityError("CONFLICT");
      const finalIds = patch.mediaIds ?? previous.map(row => row.media_id);
      if (prepared.finalMedia.ownerId !== ownerId || prepared.finalMedia.candidates.length !== finalIds.length ||
          finalIds.some((id, index) => prepared.finalMedia.candidates[index]?.facts.id !== id)) {
        throw new CommunityError("MEDIA_UNAVAILABLE");
      }
      // Any explicit attachment mutation requires both operational flags.
      // Text-only changes can preserve existing links while upload is disabled.
      if (patch.mediaIds !== undefined) requireMediaUploadEnabled();
      if (patch.categoryId !== undefined) await requireActivePostCategory(db, patch.categoryId);
      await requireActiveArea(patch.areaId);
      const contentChanged = (patch.categoryId !== undefined && patch.categoryId !== current.post.category_id) ||
        (patch.title !== undefined && patch.title !== current.post.title) ||
        (patch.content !== undefined && patch.content !== current.post.content) ||
        (patch.areaId !== undefined && patch.areaId !== current.post.area_id) ||
        finalIds.length !== previous.length || finalIds.some((id, index) => id !== previous[index]?.media_id);
      if (!contentChanged) {
        await reads.postMedia.recheckLinkedPostMedia(ownerId, postId, prepared.finalMedia);
        return current;
      }
      const nextStatus = getOwnerContentEditNextStatus({ kind: MODERATION_TARGET.POST,
        status: current.post.status, deletedAt: current.post.deleted_at });
      if (nextStatus === null) throw new CommunityError("CONFLICT");
      const data: Prisma.postsUncheckedUpdateManyInput = {
        status: directPublish() ? current.post.status : nextStatus,
        ...(patch.categoryId === undefined ? {} : { category_id: patch.categoryId }),
        ...(patch.title === undefined ? {} : { title: patch.title }),
        ...(patch.content === undefined ? {} : { content: patch.content }),
        ...(patch.areaId === undefined ? {} : { area_id: patch.areaId }),
        // Server-managed timestamp also for media-only PATCH. Never from client.
        updated_at: new Date(),
      };
      const result = await db.posts.updateMany({ where: { ...ownerWhere(ownerId), id: postId,
        status: current.post.status, updated_at: current.post.updated_at }, data });
      if (result.count !== 1) throw new CommunityError("CONFLICT");
      if (patch.mediaIds !== undefined) {
        await postMedia.replacePreparedPostMedia(ownerId, postId, finalIds, prepared);
      } else {
        await reads.postMedia.recheckLinkedPostMedia(ownerId, postId, prepared.finalMedia);
      }
      if (!directPublish() && nextStatus === "PENDING") await insertNotification(db, { userId: ownerId, type: "POST_PENDING", title: "Bài viết đang chờ kiểm duyệt lại", body: "Thay đổi bài viết của bạn đã được gửi để kiểm duyệt.", payload: { postId: String(postId) } });
      return requireOwnPost(ownerId, postId);
    },
    async softDeleteOwnPendingPost(ownerId: bigint, postId: bigint): Promise<void> {
      await requireActiveOwner(ownerId);
      const current = await requireOwnPost(ownerId, postId);
      const result = await db.posts.updateMany({ where: { ...ownerWhere(ownerId), id: postId,
        status: current.post.status, updated_at: current.post.updated_at }, data: { deleted_at: new Date() } });
      if (result.count !== 1) throw new CommunityError("CONFLICT");
      // No physical delete, unlink, status transition or cascade.
    },
  });
}
export type PostWriteRepository = ReturnType<typeof createWriteRepository>;

export function withPostRead<T>(work: (repo: PostReadRepository) => Promise<T>): Promise<T> {
  return getPrismaClient().$transaction(tx => work(createReadRepository(tx)), { isolationLevel: "RepeatableRead" });
}
// D07.8: authenticated preflight for storage-bound mutations; no disk I/O in tx.
export function withPostAuthorizedRead<T>(actor: CommunityActor,
  work: (repo: PostReadRepository, freshActor: AuthenticatedCommunityActor) => Promise<T>): Promise<T> {
  requirePostWriteEnabled();
  return getPrismaClient().$transaction(async tx => {
    const freshActor = await requireCommunityActionSession(tx, actor);
    const result = await work(createReadRepository(tx), freshActor);
    requirePostWriteEnabled();
    await requireCommunityActionSession(tx, freshActor);
    return result;
  }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "RepeatableRead"
        : "Serializable" });
}
export function withPostWrite<T>(actor: CommunityActor,
  work: (repo: PostWriteRepository, freshActor: AuthenticatedCommunityActor) => Promise<T>): Promise<T> {
  // User-first/session-second lock order from Authentication. Reuse the exact
  // server-loaded principal (including ADMIN MFA evidence), not a copied DTO.
  // No network, filesystem or automatic retry inside this transaction.
  requirePostWriteEnabled();
  return getPrismaClient().$transaction(async tx => {
    const freshActor = await requireCommunityActionSession(tx, actor);
    const result = await work(createWriteRepository(tx, freshActor), freshActor);
    requirePostWriteEnabled();
    // Fail closed if the session or authorization expired/changed before commit.
    await requireCommunityActionSession(tx, freshActor);
    return result;
  }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable" });
}
