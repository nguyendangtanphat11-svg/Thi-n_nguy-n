// COMMUNITY CONNECT V1.2 — D08.6
import { CommunityError } from "../../errors/community.error.js";
export function requireReportWriteEnabled(): void {
  if (process.env.REPORT_WRITE_ENABLED !== "true" ||
      (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
