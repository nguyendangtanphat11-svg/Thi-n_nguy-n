// B03.9 — strict HTTP inputs; no caller-supplied actor, owner or new status.
import { z } from "zod";
import { communityIdSchema, COMMUNITY_VALIDATION_LIMITS } from "../community/community.validator.js";
export const moderationReviewSchema = z.strictObject({ kind: z.enum(["POST", "COMMENT", "MEDIA"]), id: communityIdSchema });
export const moderationDecisionSchema = moderationReviewSchema.extend({
  decision: z.enum(["APPROVE", "REJECT", "HIDE"]),
  reason: z.string().trim().min(1).max(COMMUNITY_VALIDATION_LIMITS.REPORT_REASON_MAX).refine(value => {
    for (const char of value) {
      const cp = char.codePointAt(0)!;
      if (cp === 0 || (cp >= 0xd800 && cp <= 0xdfff)) return false;
    }
    return Buffer.byteLength(value, "utf8") <= COMMUNITY_VALIDATION_LIMITS.MYSQL_TEXT_MAX_BYTES;
  }),
  snapshotToken: z.string().length(64).regex(/^[0-9a-f]{64}$/),
});
