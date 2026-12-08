// COMMUNITY CONNECT V1.2 — D07.2
import { CommunityError } from "../../errors/community.error.js";

// Development/test only. Keep disabled until integrated acceptance.
export function requireMediaUploadEnabled(): void {
  if (process.env.MEDIA_UPLOAD_ENABLED !== "true" || process.env.STORAGE_PROVIDER !== "LOCAL" ||
      (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
