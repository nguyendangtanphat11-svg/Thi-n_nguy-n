// COMMUNITY CONNECT V1.2 — D08.2
import { CommunityError } from "../../errors/community.error.js";
// Independent development/test-only flag, disabled by default.
export function requireInteractionWriteEnabled(): void {
  if (process.env.INTERACTION_WRITE_ENABLED !== "true" ||
      (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
