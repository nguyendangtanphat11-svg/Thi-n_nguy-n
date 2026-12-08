// COMMUNITY CONNECT V1.2 — D08.4
// Internal service. Not mounted; no public response DTO yet.
import type { CommunityActor } from "../community/community.types.js";
import { INTERACTION_ACTION as A } from "./interaction.constants.js";
import { executeInteractionWrite } from "./interaction.repository.js";
import { mapInteractionDatabaseError } from "./interaction-error.policy.js";
import { parseInteractionPostId } from "./interaction.validator.js";

export async function saveCommunityPost(actor: CommunityActor, params: unknown): Promise<void> {
  const postId = parseInteractionPostId(params);
  try { await executeInteractionWrite(actor, A.SAVE, postId); }
  catch (error: unknown) { throw mapInteractionDatabaseError(error); }
}
export async function unsaveCommunityPost(actor: CommunityActor, params: unknown): Promise<void> {
  const postId = parseInteractionPostId(params);
  try { await executeInteractionWrite(actor, A.UNSAVE, postId); }
  catch (error: unknown) { throw mapInteractionDatabaseError(error); }
}
