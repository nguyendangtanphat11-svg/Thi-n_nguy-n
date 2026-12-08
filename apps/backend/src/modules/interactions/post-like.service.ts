// COMMUNITY CONNECT V1.2 — D08.3
// Internal service. Not mounted; no public response DTO yet.
import type { CommunityActor } from "../community/community.types.js";
import { INTERACTION_ACTION as A } from "./interaction.constants.js";
import { executeInteractionWrite } from "./interaction.repository.js";
import { mapInteractionDatabaseError } from "./interaction-error.policy.js";
import { parseInteractionPostId } from "./interaction.validator.js";

export async function likeCommunityPost(actor: CommunityActor, params: unknown): Promise<void> {
  const postId = parseInteractionPostId(params);
  try { await executeInteractionWrite(actor, A.LIKE, postId); }
  catch (error: unknown) { throw mapInteractionDatabaseError(error); }
}
export async function unlikeCommunityPost(actor: CommunityActor, params: unknown): Promise<void> {
  const postId = parseInteractionPostId(params);
  try { await executeInteractionWrite(actor, A.UNLIKE, postId); }
  catch (error: unknown) { throw mapInteractionDatabaseError(error); }
}
