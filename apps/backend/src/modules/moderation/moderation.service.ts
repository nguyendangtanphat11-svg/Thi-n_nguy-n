// COMMUNITY CONNECT V1.2 — B03.8/B03.9 moderator-only review.
import { createHash } from "node:crypto";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import type { CommunityModerationReviewResponseDto, CommunityModerationReviewContentDto, CommunityModerationDecisionResponseDto } from "@community-connect/api-contracts";
import { toCommunityIdDto } from "../community/community.dto.js";
import { getModeratorNextStatus, isModerationStatus } from "./moderation-transition.policy.js";
import { requireModerationServiceAuthorization } from "./moderation.authorization.js";
import { withModerationRead, withModerationWrite } from "./moderation.repository.js";
import type { ModerationRepositorySnapshot, ModerationMutation, ModerationReviewCandidate } from "./moderation.repository.js";
import type { ModerationDecision, ModerationTargetKind } from "./moderation.types.js";
import { moderationReviewSchema, moderationDecisionSchema } from "./moderation.validator.js";
import { issueModerationSnapshotToken, consumeModerationSnapshotToken } from "./moderation-snapshot-token.js";
import { toModerationReviewContentDto, toModerationDecisionDto } from "./moderation.dto.js";

export type ModerationServiceResult = CommunityModerationDecisionResponseDto;
const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
function requireReviewEnabled(): void {
  if (process.env.MODERATION_REVIEW_ENABLED !== "true" ||
      (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
async function load(actor: CommunityActor, kind: ModerationTargetKind, id: bigint): Promise<ModerationReviewCandidate> {
  const moderatorId = requireModerationServiceAuthorization(actor);
  return withModerationRead(actor, async repo => {
    const candidate = await repo.findReviewCandidate(kind, id);
    if (!candidate) throw new CommunityError("NOT_FOUND");
    if (candidate.snapshot.ownerId === moderatorId) throw new CommunityError("FORBIDDEN");
    return candidate;
  });
}
function requireSameReview(a: ModerationRepositorySnapshot, b: ModerationRepositorySnapshot): void {
  if (a.id !== b.id || a.kind !== b.kind || a.ownerId !== b.ownerId || a.status !== b.status ||
      a.deletedAt !== null || b.deletedAt !== null || a.revision !== b.revision) throw new CommunityError("CONFLICT");
}
// No filesystem I/O within DB transactions. The existing storage provider
// validates canonical bytes, manifest, size, MIME and private path.
type PostMediaHash = { id: string; sha256: string };
async function hashPostAttachments(candidate: ModerationReviewCandidate): Promise<PostMediaHash[]> {
  if (candidate.content?.kind !== "POST" || candidate.approveEligible !== true ||
      candidate.postAttachments?.length !== candidate.content.mediaCount) throw new CommunityError("CONFLICT");
  const { readVerifiedCommunityBytes } = await import("../media/media-storage.service.js");
  const hashes: PostMediaHash[] = [];
  for (const media of candidate.postAttachments) {
    hashes.push({ id: String(media.facts.id), sha256: digest(await readVerifiedCommunityBytes(media)) });
  }
  return hashes;
}
export async function loadModerationCandidateSnapshot(actor: CommunityActor, rawTarget: unknown): Promise<CommunityModerationReviewResponseDto & { postMediaHashes?: readonly PostMediaHash[] }> {
  requireModerationServiceAuthorization(actor);
  requireReviewEnabled();
  const parsed = moderationReviewSchema.safeParse(rawTarget);
  if (!parsed.success) throw new CommunityError("INVALID_REQUEST_BODY");
  const { kind, id } = parsed.data;
  const first = await load(actor, kind, BigInt(id));
  let reviewed = first.snapshot;
  let content: CommunityModerationReviewContentDto;
  if (first.media) {
    const { readVerifiedCommunityBytes } = await import("../media/media-storage.service.js");
    const bytes = await readVerifiedCommunityBytes(first.media);
    const mimeType = first.media.metadata.mime_type;
    if (mimeType !== "image/jpeg" && mimeType !== "image/png") throw new CommunityError("MEDIA_UNAVAILABLE");
    const fresh = await load(actor, kind, BigInt(id));
    requireSameReview(first.snapshot, fresh.snapshot);
    reviewed = Object.freeze({ ...first.snapshot, mediaSha256: digest(bytes) });
    content = { kind: "MEDIA", purpose: first.media.purpose, mimeType, imageBase64: bytes.toString("base64") };
  } else if (first.content) {
    content = toModerationReviewContentDto(first.content);
    if (first.content.kind === "POST" && first.snapshot.status === "PENDING" && first.approveEligible === true) {
      const hashes = await hashPostAttachments(first);
      const fresh = await load(actor, kind, BigInt(id));
      requireSameReview(first.snapshot, fresh.snapshot);
      reviewed = Object.freeze({ ...first.snapshot, postMediaHashes: Object.freeze(hashes.map(h => Object.freeze(h))) });
    }
  } else throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  if (!isModerationStatus(reviewed.status)) throw new CommunityError("CONFLICT");
  const decisions: ModerationDecision[] = ["APPROVE", "REJECT", "HIDE"];
  const allowed = decisions.filter(decision => getModeratorNextStatus(reviewed, decision) !== null &&
    (decision !== "APPROVE" || first.approveEligible === true));
  if (allowed.length === 0) throw new CommunityError("CONFLICT");
  requireReviewEnabled();
  const token = issueModerationSnapshotToken(actor, reviewed, allowed);
  return { kind, id: toCommunityIdDto(reviewed.id), status: reviewed.status, content, allowedDecisions: allowed, ...token, ...(reviewed.postMediaHashes ? { postMediaHashes: reviewed.postMediaHashes } : {}) };
}
export async function applyModerationDecision(actor: CommunityActor, rawDecision: unknown): Promise<ModerationServiceResult> {
  const moderatorId = requireModerationServiceAuthorization(actor);
  requireReviewEnabled();
  if (process.env.MODERATION_WRITE_ENABLED !== "true") throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  const parsed = moderationDecisionSchema.safeParse(rawDecision);
  if (!parsed.success) throw new CommunityError("INVALID_REQUEST_BODY");
  const input = parsed.data;
  const reviewed = consumeModerationSnapshotToken(actor, input.snapshotToken, input.kind, BigInt(input.id), input.decision);
  if (moderatorId === reviewed.ownerId || getModeratorNextStatus(reviewed, input.decision) === null) throw new CommunityError("FORBIDDEN");
  const fresh = await load(actor, input.kind, BigInt(input.id));
  requireSameReview(reviewed, fresh.snapshot);
  if (fresh.media) {
    const { readVerifiedCommunityBytes } = await import("../media/media-storage.service.js");
    if (digest(await readVerifiedCommunityBytes(fresh.media)) !== reviewed.mediaSha256) throw new CommunityError("CONFLICT");
  }
  if (input.decision === "APPROVE" && input.kind === "POST") {
    const hashes = await hashPostAttachments(fresh);
    if (!reviewed.postMediaHashes || JSON.stringify(hashes) !== JSON.stringify(reviewed.postMediaHashes)) throw new CommunityError("CONFLICT");
  }
  const mutation: ModerationMutation = Object.freeze({ moderatorId, expected: reviewed, decision: input.decision, reason: input.reason });
  return withModerationWrite(actor, async repo => {
    requireReviewEnabled();
    if (requireModerationServiceAuthorization(actor) !== moderatorId) throw new CommunityError("FORBIDDEN");
    return toModerationDecisionDto(await repo.applyDecision(mutation));
  });
}

// Video review uses the same session-bound, one-use decision capability as images.
// The UI must verify the separately delivered authenticated video against this digest.
let activeVideoReviews=0;
export async function loadVideoModerationSnapshot(actor:CommunityActor,rawId:unknown){
  requireModerationServiceAuthorization(actor);requireReviewEnabled();
  const parsed=moderationReviewSchema.safeParse({kind:'MEDIA',id:rawId});
  if(!parsed.success)throw new CommunityError('INVALID_REQUEST_BODY');
  if(activeVideoReviews>=2)throw new CommunityError('RATE_LIMIT_EXCEEDED');
  activeVideoReviews++;
  try{
    const first=await load(actor,'MEDIA',BigInt(parsed.data.id));
    if(first.media?.purpose!=='POST'||first.media.metadata.mime_type!=='video/mp4'||first.snapshot.status!=='PENDING')throw new CommunityError('CONFLICT');
    const {readVerifiedCommunityBytes}=await import('../media/media-storage.service.js');
    const sha256=digest(await readVerifiedCommunityBytes(first.media));
    const fresh=await load(actor,'MEDIA',BigInt(parsed.data.id));requireSameReview(first.snapshot,fresh.snapshot);
    const allowed:ModerationDecision[]=first.approveEligible===true?['APPROVE','REJECT']:['REJECT'];
    requireReviewEnabled();
    const token=issueModerationSnapshotToken(actor,Object.freeze({...first.snapshot,mediaSha256:sha256}),allowed);
    return {id:parsed.data.id,status:first.snapshot.status,sha256,allowedDecisions:allowed,...token};
  }finally{activeVideoReviews--;}
}
