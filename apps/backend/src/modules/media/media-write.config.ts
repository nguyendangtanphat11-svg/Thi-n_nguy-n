// COMMUNITY CONNECT V1.2 — D07.2
import { CommunityError } from "../../errors/community.error.js";

// Development/test only. Keep disabled until integrated acceptance.
export function requireMediaUploadEnabled(): void {
  // PROD-02.5.3B
  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_R2_READ_ENABLED !== "true" ||
      process.env.PROD_R2_WRITE_ENABLED !== "true" ||
      process.env.PROD_MEDIA_UPLOAD_ENABLED !== "true" ||
      !process.env.R2_WRITE_ACCESS_KEY_ID ||
      !process.env.R2_WRITE_SECRET_ACCESS_KEY
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }

    return;
  }

  if (process.env.MEDIA_UPLOAD_ENABLED !== "true" || process.env.STORAGE_PROVIDER !== "LOCAL" ||
      (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
