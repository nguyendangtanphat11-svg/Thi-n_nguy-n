import { createHash } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { CommunityError } from "../../errors/community.error.js";
import { createMediaReadRepository } from "../media/media.repository.js";
import { sameMediaAccessSnapshot, sameMediaStorageSnapshot } from "../media/media-access.policy.js";
import { readVerifiedCommunityBytes } from "../media/media-storage.service.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { withGroupMediaAccess, type GroupMediaContext } from "./group-media.policy.js";
import { getGroupMediaPurpose, type GroupMediaSlot } from "./group-media.validator.js";

type Tx = Prisma.TransactionClient;
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const unavailable = (): never => { throw new CommunityError("MEDIA_UNAVAILABLE"); };
const concealed = (): never => { throw new CommunityError("NOT_FOUND"); };
function slotId(context: GroupMediaContext, slot: GroupMediaSlot): bigint | null {
  return slot === "avatar" ? context.access.group.avatar_id : context.access.group.cover_id;
}
function attachAction(slot: GroupMediaSlot) {
  return slot === "avatar" ? "GROUP_AVATAR_ATTACH" : "GROUP_COVER_ATTACH";
}
function removeAction(slot: GroupMediaSlot) {
  return slot === "avatar" ? "GROUP_AVATAR_REMOVE" : "GROUP_COVER_REMOVE";
}
function requireBrandingWrite(): void {
  requirePostWriteEnabled();
  // Explicit opt-in to manager approval of verified images in development/test.
  if (process.env.POST_DIRECT_PUBLISH_ENABLED !== "true") {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
async function evidence(tx: Tx, groupId: bigint, slot: GroupMediaSlot, mediaId: bigint): Promise<string | null> {
  const log = await tx.group_moderation_logs.findFirst({
    where: { group_id: groupId, target_type: "GROUP", target_id: groupId,
      action: attachAction(slot), details: { path: "$.mediaId", equals: String(mediaId) } },
    orderBy: { id: "desc" }, select: { details: true },
  });
  const d = log?.details;
  return d && typeof d === "object" && !Array.isArray(d) &&
    typeof d.mediaSha256 === "string" && /^[0-9a-f]{64}$/.test(d.mediaSha256) ? d.mediaSha256 : null;
}

export async function updateGroupMedia(actor: CommunityActor, groupId: bigint,
  slot: GroupMediaSlot, mediaId: bigint | null) {
  requireBrandingWrite();
  const purpose = getGroupMediaPurpose(slot);
  const before = await withGroupMediaAccess(actor, groupId, "WRITE", async (tx, context) => {
    const g = context.access.group;
    const old = slotId(context, slot);
    if (mediaId !== null && mediaId === old) throw new CommunityError("CONFLICT");
    const candidate = mediaId === null ? null : await createMediaReadRepository(tx).findOwnedUnattachedCandidate(mediaId, context.userId, purpose);
    if (mediaId !== null && !candidate) return unavailable();
    return { userId: context.userId, avatar: g.avatar_id, cover: g.cover_id, visibility: g.visibility, candidate };
  });
  const digest = before.candidate ? hash(await readVerifiedCommunityBytes(before.candidate)) : null;
  return withGroupMediaAccess(actor, groupId, "WRITE", async (tx, context) => {
    requireBrandingWrite();
    const g = context.access.group;
    if (context.userId !== before.userId || g.avatar_id !== before.avatar || g.cover_id !== before.cover || g.visibility !== before.visibility) {
      throw new CommunityError("CONFLICT");
    }
    if (mediaId === null && slotId(context, slot) === null) {
      return { avatarMediaId: g.avatar_id?.toString() ?? null, coverMediaId: g.cover_id?.toString() ?? null };
    }
    const repo = createMediaReadRepository(tx);
    if (mediaId !== null) {
      const fresh = await repo.findOwnedUnattachedCandidate(mediaId, context.userId, purpose);
      if (!fresh || !before.candidate || !digest || !sameMediaAccessSnapshot(before.candidate, fresh)) return unavailable();
      const approved = await tx.media_files.updateMany({
        where: { id: mediaId, uploaded_by: context.userId, status: "PENDING", visibility: "PRIVATE", deleted_at: null, storage_key: fresh.storage.key },
        data: { status: "APPROVED" },
      });
      if (approved.count !== 1) return unavailable();
    }
    const changed = await tx.community_groups.updateMany({
      where: { id: groupId, status: "ACTIVE", deleted_at: null, avatar_id: before.avatar, cover_id: before.cover, visibility: before.visibility },
      data: { ...(slot === "avatar" ? { avatar_id: mediaId } : { cover_id: mediaId }), updated_at: new Date() },
    });
    if (changed.count !== 1) throw new CommunityError("CONFLICT");
    if (mediaId !== null) {
      const linked = await repo.findGroupBrandingCandidate(mediaId, groupId, purpose);
      if (!linked || !before.candidate || !sameMediaStorageSnapshot(before.candidate, linked)) return unavailable();
    }
    await tx.group_moderation_logs.create({ data: {
      group_id: groupId, actor_id: context.userId, target_type: "GROUP", target_id: groupId,
      action: mediaId === null ? removeAction(slot) : attachAction(slot),
      details: { slot, previousMediaId: slotId(context, slot)?.toString() ?? null, mediaId: mediaId?.toString() ?? null, mediaSha256: digest },
    }, select: { id: true } });
    requireBrandingWrite();
    return {
      avatarMediaId: (slot === "avatar" ? mediaId : g.avatar_id)?.toString() ?? null,
      coverMediaId: (slot === "cover" ? mediaId : g.cover_id)?.toString() ?? null,
    };
  });
}

async function loadImage(actor: CommunityActor, groupId: bigint, slot: GroupMediaSlot, mediaId: bigint) {
  return withGroupMediaAccess(actor, groupId, "READ", async (tx, context) => {
    if (slotId(context, slot) !== mediaId) return concealed();
    const candidate = await createMediaReadRepository(tx).findGroupBrandingCandidate(mediaId, groupId, getGroupMediaPurpose(slot));
    if (!candidate) return concealed();
    const digest = await evidence(tx, groupId, slot, mediaId);
    if (!digest) return concealed();
    return { candidate, digest };
  });
}

export async function readGroupMedia(actor: CommunityActor, groupId: bigint, slot: GroupMediaSlot, mediaId: bigint) {
  const before = await loadImage(actor, groupId, slot, mediaId);
  const bytes = await readVerifiedCommunityBytes(before.candidate);
  if (hash(bytes) !== before.digest) return concealed();
  const current = await loadImage(actor, groupId, slot, mediaId);
  if (current.digest !== before.digest || !sameMediaAccessSnapshot(before.candidate, current.candidate)) return concealed();
  return { mimeType: current.candidate.metadata.mime_type, imageBase64: bytes.toString("base64") };
}
