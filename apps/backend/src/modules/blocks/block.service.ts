// COMMUNITY CONNECT V1.2 — D07.7
// Internal service only. HTTP contract and mounting remain for 8.8 / D11.
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityBlockSchema } from "../community/community.validator.js";
import { requireBlockAction } from "./block.authorization.js";
import { withBlockWrite } from "./block.repository.js";
import { mapBlockDatabaseError } from "./block-error.policy.js";

function parseTarget(input: unknown): bigint {
  const parsed = communityBlockSchema.safeParse(input);
  if (!parsed.success) throw new CommunityError("INVALID_REQUEST_BODY");
  return BigInt(parsed.data.userId);
}

export async function blockCommunityUser(actor: CommunityActor, input: unknown): Promise<void> {
  const targetId = parseTarget(input);
  requireBlockAction(actor, targetId);
  try {
    await withBlockWrite(actor, targetId, repo => repo.block(targetId));
  } catch (error: unknown) { throw mapBlockDatabaseError(error); }
}

export async function unblockCommunityUser(actor: CommunityActor, input: unknown): Promise<void> {
  const targetId = parseTarget(input);
  requireBlockAction(actor, targetId);
  try {
    await withBlockWrite(actor, targetId, repo => repo.unblock(targetId));
  } catch (error: unknown) { throw mapBlockDatabaseError(error); }
}
