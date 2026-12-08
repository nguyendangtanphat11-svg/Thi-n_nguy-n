import { insertNotification } from "../notifications/notification.repository.js";
// COMMUNITY CONNECT V1.2 — B03.9 (updated B03.7 repository)
// Internal persistence only. Never expose snapshots, storage keys or hashes
// as public DTOs. D04/D05 authorization and service integration are pending.
import { createHash } from "node:crypto";
import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { requireModerationServiceAuthorization, requireModerationTransactionAuthorization } from "./moderation.authorization.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import { COMMUNITY_VALIDATION_LIMITS } from "../community/community.validator.js";
import type { MediaRepositoryCandidate } from "../media/media-repository.types.js";
import { createMediaReadRepository } from "../media/media.repository.js";
import { getCommunityStoragePurpose } from "../media/media-storage-key.js";
import { getModeratorNextStatus, isModerationTargetKind, isModerationStatus } from "./moderation-transition.policy.js";
import type { ModerationDecision, ModerationStateFacts, ModerationStatus, ModerationTargetKind } from "./moderation.types.js";

export interface ModerationRepositorySnapshot extends ModerationStateFacts {
  readonly id: bigint;
  readonly ownerId: bigint;
  // Internal exact content/scope fingerprint. Not a credential or authorization.
  readonly revision: string;
  // Set only by server review after verified storage read.
  readonly mediaSha256?: string;
  readonly postMediaHashes?: readonly { id: string; sha256: string }[];
}
export type ModerationReviewContent =
  | Readonly<{ kind: "POST"; title: string; content: string; mediaCount: number; mediaIds: readonly string[]; mediaReady: boolean }>
  | Readonly<{ kind: "COMMENT"; content: string; postId: string; postTitle: string;
      ancestors: readonly { id: string; content: string }[] }>;
export interface ModerationReviewCandidate {
  readonly snapshot: ModerationRepositorySnapshot;
  // Null means bytes must be reviewed using a separate, secure media review flow.
  readonly content: ModerationReviewContent | null;
  readonly media?: MediaRepositoryCandidate;
  readonly postAttachments?: readonly MediaRepositoryCandidate[];
  readonly approveEligible?: boolean;
}
export interface ModerationMutation {
  readonly moderatorId: bigint;
  readonly expected: ModerationRepositorySnapshot;
  readonly decision: ModerationDecision;
  readonly reason: string;
}
export interface ModerationMutationResult {
  readonly kind: ModerationTargetKind;
  readonly id: bigint;
  readonly previousStatus: ModerationStatus;
  readonly status: ModerationStatus;
  readonly auditLogId: bigint;
  readonly moderationLogId: bigint | null;
}
const accountSelect = { id: true, status: true, deleted_at: true } as const;
const postSelect = {
  id: true, author_id: true, organization_id: true, category_id: true,
  title: true, content: true, area_id: true, status: true, deleted_at: true,
  created_at: true, updated_at: true, users: { select: accountSelect },
  post_categories: { select: { id: true, is_active: true } },
} as const;
const commentSelect = {
  id: true, post_id: true, author_id: true, parent_id: true, content: true,
  status: true, deleted_at: true, created_at: true, users: { select: accountSelect },
} as const;
const mediaSelect = {
  id: true, uploaded_by: true, original_name: true, storage_key: true,
  storage_provider: true, mime_type: true, file_size: true, visibility: true,
  status: true, deleted_at: true, created_at: true, users: { select: accountSelect },
  post_media: { select: { post_id: true, sort_order: true }, orderBy: { id: "asc" as const }, take: 2 },
  user_profiles_user_profiles_avatar_idTomedia_files: { select: { user_id: true }, orderBy: { user_id: "asc" as const }, take: 2 },
  user_profiles_user_profiles_cover_idTomedia_files: { select: { user_id: true }, orderBy: { user_id: "asc" as const }, take: 2 },
} as const;
function assertId(id: bigint): void {
  if (typeof id !== "bigint" || id < COMMUNITY_ID_LIMITS.MIN || id > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
}
function active(owner: { id: bigint; status: string; deleted_at: Date | null }, id: bigint): boolean {
  return owner.id === id && owner.status === "ACTIVE" && owner.deleted_at === null;
}
// Exact strings are compared in JS rather than relying on a case-insensitive
// MySQL collation. Dates are serialized as ISO strings by Date.toJSON.
function fingerprint(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value, (_key, val: unknown) =>
    typeof val === "bigint" ? val.toString() : val)).digest("hex");
}
function snapshot(kind: ModerationTargetKind, row: { id: bigint; status: string; deleted_at: Date | null }, ownerId: bigint, evidence: unknown): ModerationRepositorySnapshot | null {
  if (row.deleted_at !== null || !isModerationStatus(row.status)) return null;
  return Object.freeze({ kind, id: row.id, ownerId, status: row.status, deletedAt: null, revision: fingerprint(evidence) });
}
function sameSnapshot(a: ModerationRepositorySnapshot, b: ModerationRepositorySnapshot): boolean {
  return a.kind === b.kind && a.id === b.id && a.ownerId === b.ownerId &&
    a.status === b.status && a.deletedAt === null && b.deletedAt === null && a.revision === b.revision;
}
function createReadRepository(db: Prisma.TransactionClient) {
  const media = createMediaReadRepository(db);
  async function findPost(id: bigint) {
    const row = await db.posts.findUnique({ where: { id, group_id: null }, select: postSelect });
    if (row === null || row.id !== id || row.organization_id !== null || row.deleted_at !== null ||
        !active(row.users, row.author_id) || row.post_categories.id !== row.category_id) return null;
    return row;
  }
  async function findReviewCandidate(kind: ModerationTargetKind, id: bigint): Promise<ModerationReviewCandidate | null> {
    assertId(id);
    if (!isModerationTargetKind(kind)) throw new CommunityError("INVALID_REQUEST_BODY");
    switch (kind) {
      case "POST": {
        const row = await findPost(id);
        if (row === null) return null;
        const links = await db.post_media.findMany({ where: { post_id: id },
          select: { media_id: true, sort_order: true, media_files: { select: {
            id: true, uploaded_by: true, storage_key: true, storage_provider: true,
            mime_type: true, file_size: true, status: true, visibility: true, deleted_at: true,
          } } }, orderBy: [{ sort_order: "asc" }, { id: "asc" }],
          take: COMMUNITY_VALIDATION_LIMITS.POST_MEDIA_MAX + 1 });
        if (links.length > COMMUNITY_VALIDATION_LIMITS.POST_MEDIA_MAX ||
            links.some((link, index) => link.sort_order !== index || link.media_id !== link.media_files.id ||
              link.media_files.uploaded_by !== row.author_id) ||
            new Set(links.map(link => link.media_id)).size !== links.length) return null;
        const postAttachments: MediaRepositoryCandidate[] = [];
        for (const link of links) {
          const candidate = await media.findPostLinkedCandidate(link.media_id, id, row.author_id);
          if (!candidate || candidate.sortOrder !== link.sort_order ||
              !["PENDING", "APPROVED", "REJECTED", "HIDDEN"].includes(candidate.media.facts.status)) continue;
          postAttachments.push(candidate.media);
        }
        const complete = postAttachments.length === links.length;
        const mediaReady = complete && postAttachments.every(m =>
          (m.facts.status === "PENDING" || m.facts.status === "APPROVED") &&
          ["image/jpeg", "image/png", "video/mp4"].includes(m.metadata.mime_type));
        const current = snapshot(kind, row, row.author_id, { row, links, postAttachments });
        return current === null ? null : { snapshot: current, content: {
          kind: "POST", title: row.title, content: row.content, mediaCount: links.length,
          mediaIds: links.map(link => link.media_id.toString()), mediaReady,
        }, postAttachments, approveEligible: row.post_categories.is_active === true && mediaReady };
      }
      case "COMMENT": {
        const row = await db.comments.findUnique({ where: { id }, select: commentSelect });
        if (row === null || row.id !== id || row.deleted_at !== null || !active(row.users, row.author_id)) return null;
        const post = await findPost(row.post_id);
        if (post === null) return null;
        const ancestors: (typeof row)[] = [];
        const seen = new Set<bigint>([id]);
        let parentId = row.parent_id;
        // Same conservative depth budget as the existing comment repository.
        while (parentId !== null) {
          if (seen.has(parentId) || ancestors.length >= 64) return null;
          seen.add(parentId);
          const parent = await db.comments.findUnique({ where: { id: parentId }, select: commentSelect });
          if (parent === null || parent.id !== parentId || parent.post_id !== row.post_id ||
              parent.deleted_at !== null || !active(parent.users, parent.author_id) || !isModerationStatus(parent.status)) return null;
          ancestors.push(parent);
          parentId = parent.parent_id;
        }
        const current = snapshot(kind, row, row.author_id, { row, post, ancestors });
        return current === null ? null : { snapshot: current, content: {
          kind: "COMMENT", content: row.content, postId: row.post_id.toString(),
          postTitle: post.title, ancestors: ancestors.map(parent => ({ id: parent.id.toString(), content: parent.content })),
        }, approveEligible: post.status === "APPROVED" && post.post_categories.is_active && ancestors.every(parent => parent.status === "APPROVED") };
      }
      case "MEDIA": {
        const row = await db.media_files.findUnique({ where: { id }, select: mediaSelect });
        if (row === null || row.id !== id || row.deleted_at !== null || !active(row.users, row.uploaded_by)) return null;
        const purpose = getCommunityStoragePurpose(row.storage_key);
        const avatars = row.user_profiles_user_profiles_avatar_idTomedia_files;
        const covers = row.user_profiles_user_profiles_cover_idTomedia_files;
        // Reuse existing strict scope checks, including all non-Community links,
        // provider, metadata, ownership and correct storage namespace.
        // V1 only reviews attached media; unattached upload remains PENDING.
        if (purpose === "POST" && row.post_media.length === 1 && avatars.length === 0 && covers.length === 0) {
          const edge = row.post_media[0];
          if (edge === undefined) return null;
          const link = await media.findPostLinkedCandidate(id, edge.post_id, row.uploaded_by);
          const post = await findPost(edge.post_id);
          if (link === null || post === null || link.sortOrder !== edge.sort_order) return null;
          const current = snapshot(kind, row, row.uploaded_by, { row, post, purpose });
          return current === null ? null : { snapshot: current, content: null, media: link.media, approveEligible: true };
        }
        if ((purpose === "AVATAR" || purpose === "COVER") && row.post_media.length === 0 &&
            (purpose === "AVATAR" ? avatars.length === 1 && covers.length === 0 : covers.length === 1 && avatars.length === 0)) {
          const link = await media.findProfileLinkedCandidate(id, row.uploaded_by, purpose);
          const profile = await media.findProfileFacts(row.uploaded_by);
          if (link === null || profile === null) return null;
          const current = snapshot(kind, row, row.uploaded_by, { row, profile, purpose });
          return current === null ? null : { snapshot: current, content: null, media: link.media, approveEligible: true };
        }
        return null;
      }
    }
    return null;
  }
  async function findCandidate(kind: ModerationTargetKind, id: bigint): Promise<ModerationRepositorySnapshot | null> {
    return (await findReviewCandidate(kind, id))?.snapshot ?? null;
  }
  async function listPendingPosts(moderatorId:bigint,before:bigint|null){
    assertId(moderatorId);
    const rows=await db.posts.findMany({where:{status:"PENDING",organization_id:null, group_id: null,deleted_at:null,author_id:{not:moderatorId},users:{is:{status:"ACTIVE",deleted_at:null}},...(before===null?{}:{id:{lt:before}})},select:{id:true,title:true,status:true,created_at:true,users:{select:accountSelect}},orderBy:{id:"desc"},take:21});
    if(rows.some(r=>r.status!=="PENDING"||r.users.status!=="ACTIVE"||r.users.deleted_at!==null)) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    const items=rows.slice(0,20).map(r=>({id:r.id.toString(),title:r.title,createdAt:r.created_at.toISOString()}));
    return {items,nextCursor:rows.length>20?items[items.length-1]!.id:null};
  }
  return Object.freeze({ findCandidate, findReviewCandidate, listPendingPosts });
}
export type ModerationReadRepository = ReturnType<typeof createReadRepository>;

function createWriteRepository(db: Prisma.TransactionClient, actor: CommunityActor, authorizedModeratorId: bigint) {
  const reads = createReadRepository(db);
  return Object.freeze({ ...reads,
    // Future service MUST revalidate session, actual MFA assurance, permission,
    // target business scope, content review and origin inside this transaction.
    // No raw HTTP inputs; no public route; no visibility changes here.
    async applyDecision(input: ModerationMutation): Promise<ModerationMutationResult> {
      const { expected, moderatorId, decision } = input;
      requireModerationWriteActivation();
      assertId(moderatorId); assertId(expected.id);
      if (moderatorId !== authorizedModeratorId ||
          await requireModerationTransactionAuthorization(db, actor) !== authorizedModeratorId) {
        throw new CommunityError("FORBIDDEN");
      }
      if (moderatorId === expected.ownerId) throw new CommunityError("FORBIDDEN");
      if (typeof input.reason !== "string" || input.reason.trim().length === 0 || input.reason.trim().length > COMMUNITY_VALIDATION_LIMITS.REPORT_REASON_MAX) {
        throw new CommunityError("INVALID_REQUEST_BODY");
      }
      const moderator = await db.users.findUnique({ where: { id: moderatorId },
        select: { ...accountSelect, email_verified_at: true } });
      if (moderator === null || !active(moderator, moderatorId) || moderator.email_verified_at === null) throw new CommunityError("FORBIDDEN");
      const candidate = await reads.findReviewCandidate(expected.kind, expected.id);
      if (candidate === null) throw new CommunityError("NOT_FOUND");
      if (decision === "APPROVE" && candidate.approveEligible !== true) throw new CommunityError("CONFLICT");
      if (candidate.content === null && (!candidate.media || typeof expected.mediaSha256 !== "string" ||
          !/^[0-9a-f]{64}$/.test(expected.mediaSha256))) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
      const current = candidate.snapshot;
      if (moderatorId === current.ownerId) throw new CommunityError("FORBIDDEN");
      if (!sameSnapshot(current, expected) || !isModerationStatus(current.status)) throw new CommunityError("CONFLICT");
      const next = getModeratorNextStatus(current, decision);
      if (next === null) throw new CommunityError("CONFLICT");
      const where = { id: current.id, status: current.status, deleted_at: null };
      // Exact revision reread and update occur under Serializable isolation.
      // Concurrent writers can abort the transaction; do not retry stale reviews.
      if (current.kind === "POST" && (decision === "APPROVE" || decision === "REJECT")) {
        const attachments = candidate.postAttachments;
        if (!attachments || candidate.content?.kind !== "POST" || attachments.length !== candidate.content.mediaCount) throw new CommunityError("CONFLICT");
        const hashes = expected.postMediaHashes;
        if (decision === "APPROVE" && (!hashes || hashes.length !== attachments.length)) throw new CommunityError("CONFLICT");
        for (const [index, m] of attachments.entries()) {
          const previousStatus = m.facts.status;
          // Hidden/rejected media must be explicitly requeued; never resurrect it by approving a post.
          if (previousStatus === "HIDDEN" || previousStatus === "REJECTED") {
            if (decision === "APPROVE") throw new CommunityError("CONFLICT");
            continue;
          }
          if (previousStatus !== "PENDING" && previousStatus !== "APPROVED") throw new CommunityError("CONFLICT");
          const hash = hashes?.[index];
          if (decision === "APPROVE" && (!hash || hash.id !== String(m.facts.id) || !/^[0-9a-f]{64}$/.test(hash.sha256))) throw new CommunityError("CONFLICT");
          const changed = await db.media_files.updateMany({ where: { id: m.facts.id, uploaded_by: current.ownerId,
            deleted_at: null, status: previousStatus }, data: { status: next } });
          if (changed.count !== 1) throw new CommunityError("CONFLICT");
          await db.audit_logs.create({ data: { actor_id: moderatorId, entity_type: "MEDIA_FILE", entity_id: m.facts.id,
            action: `COMMUNITY_MODERATION_${decision}`, details: { postId: String(current.id), previousStatus,
              status: next, reason: input.reason.trim(), ...(decision === "APPROVE" && hash ? { mediaSha256: hash.sha256 } : {}) } }, select: { id: true } });
        }
      }
      let result: { count: number };
      switch (current.kind) {
        case "POST": result = await db.posts.updateMany({ where: { ...where, author_id: current.ownerId, organization_id: null, group_id: null }, data: { status: next, updated_at: new Date() } }); break;
        case "COMMENT": result = await db.comments.updateMany({ where: { ...where, author_id: current.ownerId }, data: { status: next } }); break;
        case "MEDIA": result = await db.media_files.updateMany({ where: { ...where, uploaded_by: current.ownerId }, data: { status: next } }); break;
        default: throw new CommunityError("INVALID_REQUEST_BODY");
      }
      if (result.count !== 1) throw new CommunityError("CONFLICT");
      let moderationLogId: bigint | null = null;
      if (current.kind !== "MEDIA") {
        const log = await db.moderation_logs.create({ data: {
          moderator_id: moderatorId,
          ...(current.kind === "POST" ? { post_id: current.id } : { comment_id: current.id }),
          action: decision, reason: input.reason.trim(),
        }, select: { id: true } });
        moderationLogId = log.id;
      }
      const audit = await db.audit_logs.create({ data: {
        actor_id: moderatorId, action: `COMMUNITY_MODERATION_${decision}`,
        entity_type: current.kind === "MEDIA" ? "MEDIA_FILE" : current.kind,
        entity_id: current.id, details: { previousStatus: current.status, status: next,
          reason: input.reason.trim(), moderationLogId: moderationLogId?.toString() ?? null,
          ...(current.kind === "MEDIA" ? { mediaSha256: expected.mediaSha256 ?? null } : {}) },
      }, select: { id: true } });
      if (current.kind === "POST") {
        const notice = decision === "APPROVE" ? { type: "POST_APPROVED", title: "Bài viết đã được phê duyệt", body: "Bài viết của bạn đã được kiểm duyệt và phê duyệt." }
          : decision === "REJECT" ? { type: "POST_REJECTED", title: "Bài viết chưa được phê duyệt", body: "Bài viết của bạn chưa đáp ứng yêu cầu kiểm duyệt." }
          : decision === "HIDE" ? { type: "POST_HIDDEN", title: "Bài viết đã bị ẩn", body: "Bài viết của bạn đã bị ẩn sau khi kiểm duyệt." } : null;
        if (notice) await insertNotification(db, { userId: current.ownerId, ...notice, payload: { postId: String(current.id) } });
      }
      return { kind: current.kind, id: current.id, previousStatus: current.status, status: next,
        auditLogId: audit.id, moderationLogId };
    },
  });
}
export type ModerationWriteRepository = ReturnType<typeof createWriteRepository>;
export async function withModerationRead<T>(actor: CommunityActor, work: (repo: ModerationReadRepository) => Promise<T>): Promise<T> {
  const moderatorId = requireModerationServiceAuthorization(actor);
  return getPrismaClient().$transaction(async tx => {
    if (await requireModerationTransactionAuthorization(tx, actor) !== moderatorId) throw new CommunityError("FORBIDDEN");
    const result = await work(createReadRepository(tx));
    if (await requireModerationTransactionAuthorization(tx, actor) !== moderatorId) throw new CommunityError("FORBIDDEN");
    return result;
  }, { isolationLevel: "Serializable" });
}
export async function withModerationWrite<T>(actor: CommunityActor, work: (repo: ModerationWriteRepository) => Promise<T>): Promise<T> {
  const moderatorId = requireModerationServiceAuthorization(actor);
  // Independent write activation gate: no caller can enable writes in B03.7.
  requireModerationWriteActivation();
  return getPrismaClient().$transaction(async tx => {
    if (await requireModerationTransactionAuthorization(tx, actor) !== moderatorId) throw new CommunityError("FORBIDDEN");
    const result = await work(createWriteRepository(tx, actor, moderatorId));
    requireModerationWriteActivation();
    if (await requireModerationTransactionAuthorization(tx, actor) !== moderatorId) throw new CommunityError("FORBIDDEN");
    return result;
  }, { isolationLevel: "Serializable" });
}
function requireModerationWriteActivation(): void {
  // Development/test opt-in only. Public allowlists remain independently closed.
  if (process.env.MODERATION_WRITE_ENABLED !== "true" ||
      (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
