// COMMUNITY CONNECT V1.2 — D08.7 / D08.8
// No generic mutation or client-controlled reporter/status. No public report DTO.
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireCommunityActionIdentity, requireCommunityActionSession } from "../community/community-action-session.repository.js";
import type { CommunityActor } from "../community/community.types.js";
import { loadInteractionContext } from "../interactions/interaction-target.repository.js";
import { authorizeCommunityReport } from "./report.authorization.js";
import { loadReportTarget } from "./report-target.repository.js";
import { parseCommunityReport } from "./report.validator.js";
import { requireReportWriteEnabled } from "./report-write.config.js";
export async function executeCommunityReport(actor: CommunityActor, input: unknown): Promise<void> {
  const { userId } = requireCommunityActionIdentity(actor);
  const { target, reason } = parseCommunityReport(input);
  requireReportWriteEnabled();
  await getPrismaClient().$transaction(async tx => {
    const fresh = await requireCommunityActionSession(tx, actor);
    if (requireCommunityActionIdentity(fresh).userId !== userId) throw new CommunityError("FORBIDDEN");
    const { post, comment, ancestors } = await loadReportTarget(tx, target);
    const context = await loadInteractionContext(tx, fresh, [post.author.id,
      ...(comment === null ? [] : [comment.author.id]), ...ancestors.map(a => a.author.id)]);
    if (authorizeCommunityReport(context, target, post, comment, ancestors) !== userId) throw new CommunityError("FORBIDDEN");
    requireReportWriteEnabled();
    const where = { reporter_id: userId,
      post_id: target.kind === "POST" ? target.id : null,
      comment_id: target.kind === "COMMENT" ? target.id : null,
      support_request_id: null, resource_id: null, campaign_id: null };
    const select = { id: true, reporter_id: true, post_id: true, comment_id: true,
      support_request_id: true, resource_id: true, campaign_id: true, status: true } as const;
    // One report per reporter/target across all statuses. First reason wins.
    // No UPDATE, no deletion, no overwrite of reviewed reports.
    const rows = await tx.reports.findMany({ where, take: 2, select });
    if (rows.length > 1) throw new CommunityError("CONFLICT");
    const existing = rows[0];
    const row = existing ?? await tx.reports.create({ data: {
      reporter_id: userId,
      ...(target.kind === "POST" ? { post_id: target.id } : { comment_id: target.id }),
      reason, status: "PENDING",
    }, select });
    if (row.reporter_id !== userId || row.post_id !== where.post_id || row.comment_id !== where.comment_id ||
        row.support_request_id !== null || row.resource_id !== null || row.campaign_id !== null ||
        (existing === undefined && row.status !== "PENDING")) throw new CommunityError("CONFLICT");
    // Re-read the exact report identity; never repair or merge historical duplicates.
    const confirmed = await tx.reports.findMany({ where, take: 2, select });
    if (confirmed.length !== 1 || confirmed[0]?.id !== row.id ||
        confirmed[0]?.reporter_id !== userId || confirmed[0]?.status !== row.status) {
      throw new CommunityError("CONFLICT");
    }
    const final = await requireCommunityActionSession(tx, fresh);
    if (requireCommunityActionIdentity(final).userId !== userId) throw new CommunityError("FORBIDDEN");
    const latest = await loadReportTarget(tx, target);
    const finalContext = await loadInteractionContext(tx, final, [latest.post.author.id,
      ...(latest.comment === null ? [] : [latest.comment.author.id]), ...latest.ancestors.map(a => a.author.id)]);
    if (authorizeCommunityReport(finalContext, target, latest.post, latest.comment, latest.ancestors) !== userId) {
      throw new CommunityError("FORBIDDEN");
    }
    requireReportWriteEnabled();
    requireCommunityActionIdentity(final);
  }, { isolationLevel: "Serializable" });
}
