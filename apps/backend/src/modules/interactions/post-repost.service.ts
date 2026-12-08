// SHARE.06 — HTTP integration behind existing write gates and explicit repost opt-in.
// Do not enable until read projection, deletion and counts are complete.
import type { CommunityRepostResponseDto } from "@community-connect/api-contracts";
import { toCommunityIdDto, toCommunityDateTimeDto } from "../community/community.dto.js";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireCommunityActionIdentity, requireCommunityActionSession } from "../community/community-action-session.repository.js";
import type { CommunityActor } from "../community/community.types.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { requireInteractionAction } from "./interaction.authorization.js";
import { INTERACTION_ACTION } from "./interaction.constants.js";
import { mapInteractionDatabaseError } from "./interaction-error.policy.js";
import { requireInteractionWriteEnabled } from "./interaction-write.config.js";
import { createOrReuseRepost, resolveRepostSource } from "./post-repost.repository.js";
import { COMMUNITY_ACTION } from "../community/community-action.constants.js";
import { requireCommunityActionEligibility } from "../community/community-action.policy.js";
import { canManageCommunityPost } from "../community/community-access.policy.js";
import { loadInteractionContext, loadInteractionPost } from "./interaction-target.repository.js";
import { parsePostRepostInput } from "./post-repost.validator.js";

function requireRepostEnabled(): void {

  if (
    process.env.NODE_ENV === "production" &&
    process.env.PROD_POST_REPOST_ENABLED !== "true"
  ) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
  requirePostWriteEnabled();
  requireInteractionWriteEnabled();
  if (process.env.POST_SHARING_ENABLED !== "true") throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
}

export async function createCommunityRepost(actor: CommunityActor, params: unknown, body: unknown): Promise<CommunityRepostResponseDto> {
  const { sourceId, caption } = parsePostRepostInput(params, body);
  const ownerId = requireInteractionAction(actor, INTERACTION_ACTION.SHARE, sourceId);
  requireRepostEnabled();
  try {
    return await getPrismaClient().$transaction(async tx => {
      const fresh = await requireCommunityActionSession(tx, actor);
      if (requireCommunityActionIdentity(fresh).userId !== ownerId) throw new CommunityError("FORBIDDEN");
      const root = await resolveRepostSource(tx, fresh, sourceId, ownerId);
      requireRepostEnabled();
      const row = await createOrReuseRepost(tx, ownerId, root, caption);
      const finalActor = await requireCommunityActionSession(tx, fresh);
      const finalRoot = await resolveRepostSource(tx, finalActor, sourceId, ownerId);
      if (finalRoot.id !== root.id || finalRoot.category_id !== root.category_id || row.shared_post_id !== root.id ||
          row.author_id !== ownerId || row.status !== "APPROVED" || row.deleted_at !== null || row.content !== caption) {
        throw new CommunityError("CONFLICT");
      }
      requireRepostEnabled();
      if (requireCommunityActionIdentity(finalActor).userId !== ownerId) throw new CommunityError("FORBIDDEN");
      return { id: toCommunityIdDto(row.id), sharedPostId: toCommunityIdDto(root.id),
        status: "APPROVED" as const, createdAt: toCommunityDateTimeDto(row.created_at) };
    }, { isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable" });
  } catch (error: unknown) { throw mapInteractionDatabaseError(error); }
}

// SHARE.09A — owner-only caption edit. Hidden/rejected/pending reposts cannot be
// republished by editing. Ordinary posts never enter this path.
export async function updateCommunityRepost(actor: CommunityActor, params: unknown, body: unknown): Promise<void> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new CommunityError("INVALID_REQUEST_BODY");
  const data = body as Record<string, unknown>;
  if (Object.keys(data).some(k => !["caption", "expectedUpdatedAt", "expectedCaption"].includes(k)) ||
      typeof data.caption !== "string" || data.caption.length > 2000 || typeof data.expectedUpdatedAt !== "string" ||
      typeof data.expectedCaption !== "string" || data.expectedCaption.length > 2000) throw new CommunityError("INVALID_REQUEST_BODY");
  const stamp = new Date(data.expectedUpdatedAt);
  if (!Number.isFinite(stamp.getTime()) || stamp.toISOString() !== data.expectedUpdatedAt) throw new CommunityError("INVALID_REQUEST_BODY");
  const { sourceId: postId, caption } = parsePostRepostInput(params, data.caption.trim() === "" ? {} : { caption: data.caption });
  const expectedCaption = data.expectedCaption;
  const ownerId = requireCommunityActionIdentity(actor).userId;
  requireRepostEnabled();
  try {
    await getPrismaClient().$transaction(async tx => {
      const fresh = await requireCommunityActionSession(tx, actor);
      const context = await loadInteractionContext(tx, fresh);
      if (requireCommunityActionEligibility(context, COMMUNITY_ACTION.UPDATE_POST) !== ownerId) throw new CommunityError("FORBIDDEN");
      const facts = await loadInteractionPost(tx, postId);
      if (!facts || !canManageCommunityPost(context, facts)) throw new CommunityError("NOT_FOUND");
      const current = await tx.posts.findFirst({where: {id: postId, author_id: ownerId, organization_id: null, group_id: null,
        deleted_at: null, shared_post_id: {not: null}}, select: {id:true, status:true, content:true, updated_at:true, shared_post_id:true}});
      if (!current || current.shared_post_id === null) throw new CommunityError("NOT_FOUND");
      if (current.status !== "APPROVED" || current.updated_at.getTime() !== stamp.getTime() || current.content !== expectedCaption) throw new CommunityError("CONFLICT");
      requireRepostEnabled();
      if (current.content !== caption) {
        const result = await tx.posts.updateMany({where: {id:postId, author_id:ownerId, group_id:null, organization_id:null,
          shared_post_id:current.shared_post_id, deleted_at:null, status:"APPROVED", updated_at:current.updated_at},
          data:{content:caption, updated_at:new Date()}});
        if(result.count !== 1) throw new CommunityError("CONFLICT");
        await tx.audit_logs.create({data:{actor_id:ownerId,entity_type:"POST",entity_id:postId,
          action:"COMMUNITY_POST_RESHARE_EDIT",details:{changed:true}}});
      }
      requireRepostEnabled();
      await requireCommunityActionSession(tx, fresh);
    }, {isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"});
  } catch (error: unknown) { throw mapInteractionDatabaseError(error); }
}
