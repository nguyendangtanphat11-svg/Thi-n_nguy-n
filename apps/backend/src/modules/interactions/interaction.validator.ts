// COMMUNITY CONNECT V1.2 — D08.2
import { CommunityError } from "../../errors/community.error.js";
import { communityPostParamsSchema, communityCreateShareSchema } from "../community/community.validator.js";
export function parseInteractionPostId(input: unknown): bigint {
  const parsed = communityPostParamsSchema.safeParse(input);
  if (!parsed.success) throw new CommunityError("INVALID_REQUEST_BODY");
  return BigInt(parsed.data.postId);
}

// Caption is deliberately disabled until a moderation model is approved.
export function validateShareBody(input: unknown): void {
  const parsed = communityCreateShareSchema.safeParse(input);
  if (!parsed.success || (parsed.data.caption !== undefined && parsed.data.caption !== null)) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
}
