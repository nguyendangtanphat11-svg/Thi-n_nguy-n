// COMMUNITY CONNECT V1.2 — D08.6
import type { CommunityActor } from "../community/community.types.js";
import { executeCommunityReport } from "./report.repository.js";
import { mapReportDatabaseError } from "./report-error.policy.js";
export async function reportCommunityContent(actor: CommunityActor, body: unknown): Promise<void> {
  try { await executeCommunityReport(actor, body); }
  catch (error: unknown) { throw mapReportDatabaseError(error); }
}
