// SHARE.05 — Independent repost input. The legacy /shares contract is unchanged.
import { CommunityError } from "../../errors/community.error.js";
import { communityCreateShareSchema } from "../community/community.validator.js";
import { parseInteractionPostId } from "./interaction.validator.js";

export function parsePostRepostInput(params: unknown, body: unknown) {
  const sourceId = parseInteractionPostId(params);
  const parsed = communityCreateShareSchema.safeParse(body);
  if (!parsed.success) throw new CommunityError("INVALID_REQUEST_BODY");
  return { sourceId, caption: parsed.data.caption ?? "" };
}
