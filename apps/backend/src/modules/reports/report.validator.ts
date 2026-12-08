// COMMUNITY CONNECT V1.2 — D08.6
import { CommunityError } from "../../errors/community.error.js";
import { communityCreateReportSchema } from "../community/community.validator.js";
import type { ReportInput } from "./report.types.js";
export function parseCommunityReport(input: unknown): ReportInput {
  const parsed = communityCreateReportSchema.safeParse(input);
  if (!parsed.success) throw new CommunityError("INVALID_REQUEST_BODY");
  const { target, reason } = parsed.data;
  return Object.freeze({ target: Object.freeze({ kind: target.kind,
    id: BigInt(target.kind === "POST" ? target.postId : target.commentId) }), reason });
}
