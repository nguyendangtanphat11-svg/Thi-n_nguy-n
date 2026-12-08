// COMMUNITY CONNECT V1.2 — TASK 8.5.4
import { CommunityError } from "../../errors/community.error.js";

// Explicit development/test opt-in. Missing, malformed and production values
// deny writes. This is an operational gate, NOT an authorization grant.
export function requirePostWriteEnabled(): void {
  // PROD-02.5.3B
  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_POST_WRITE_ENABLED !== "true"
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }

    return;
  }

  if (process.env.POST_WRITE_ENABLED !== "true" ||
      (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}


// PROD-02.5.3B.1
// Operational publication policy; not an authorization grant.
export function isPostDirectPublishEnabled(): boolean {
  if (process.env.NODE_ENV === "production") {
    return (
      process.env.PROD_POST_WRITE_ENABLED === "true" &&
      process.env.PROD_POST_DIRECT_PUBLISH_ENABLED === "true"
    );
  }

  return (
    process.env.POST_DIRECT_PUBLISH_ENABLED === "true" &&
    ["development", "test"].includes(
      process.env.NODE_ENV ?? ""
    )
  );
}
