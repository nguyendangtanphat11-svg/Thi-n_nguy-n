// COMMUNITY CONNECT V1.2 — D08.5
// Internal only, not mounted. No public caption or response DTO.
import type { CommunityActor } from "../community/community.types.js";
import { INTERACTION_ACTION as A } from "./interaction.constants.js";
import { executeInteractionWrite } from "./interaction.repository.js";
import { mapInteractionDatabaseError } from "./interaction-error.policy.js";
import { parseInteractionPostId, validateShareBody } from "./interaction.validator.js";
export async function shareCommunityPost(actor: CommunityActor, params: unknown, body: unknown): Promise<void> {
  const postId = parseInteractionPostId(params);
  validateShareBody(body);
  try { await executeInteractionWrite(actor, A.SHARE, postId); }
  catch (error: unknown) { throw mapInteractionDatabaseError(error); }
}
