// B03.9 — explicit projections; never serialize repository evidence.
import type { CommunityModerationReviewContentDto, CommunityModerationDecisionResponseDto } from "@community-connect/api-contracts";
import { toCommunityIdDto } from "../community/community.dto.js";
import type { ModerationReviewContent, ModerationMutationResult } from "./moderation.repository.js";
export function toModerationReviewContentDto(content: ModerationReviewContent): CommunityModerationReviewContentDto {
  if (content.kind === "POST") return { kind: "POST", title: content.title, content: content.content, mediaCount: content.mediaCount, mediaIds: [...content.mediaIds], mediaReady: content.mediaReady };
  return { kind: "COMMENT", content: content.content, postId: content.postId, postTitle: content.postTitle,
    ancestors: content.ancestors.map(parent => ({ id: parent.id, content: parent.content })) };
}
export function toModerationDecisionDto(result: ModerationMutationResult): CommunityModerationDecisionResponseDto {
  return { kind: result.kind, id: toCommunityIdDto(result.id), previousStatus: result.previousStatus, status: result.status };
}
