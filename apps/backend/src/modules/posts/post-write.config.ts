// COMMUNITY CONNECT V1.2 — TASK 8.5.4
import { CommunityError } from "../../errors/community.error.js";

// Explicit development/test opt-in. Missing, malformed and production values
// deny writes. This is an operational gate, NOT an authorization grant.
export function requirePostWriteEnabled(): void {
  if (process.env.POST_WRITE_ENABLED !== "true" ||
      (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
