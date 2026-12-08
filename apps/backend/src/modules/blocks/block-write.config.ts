// COMMUNITY CONNECT V1.2 — D07.7
import { CommunityError } from "../../errors/community.error.js";

// Proposed independent opt-in; absent or malformed values fail closed.
// No HTTP route is mounted by D07.7.
export function requireBlockWriteEnabled(): void {

  // PROD-02.6
  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_BLOCK_WRITE_ENABLED !== "true"
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }

    return;
  }
  if (process.env.BLOCK_WRITE_ENABLED !== "true" ||
      (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
