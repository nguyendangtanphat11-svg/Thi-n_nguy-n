// COMMUNITY CONNECT V1.2 — D07.2
import { CommunityError } from "../../errors/community.error.js";

export function mediaUploadEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV === "production") {
    return env.PROD_R2_READ_ENABLED === "true" &&
      env.PROD_R2_WRITE_ENABLED === "true" &&
      env.PROD_MEDIA_UPLOAD_ENABLED === "true" &&
      Boolean(env.R2_WRITE_ACCESS_KEY_ID && env.R2_WRITE_SECRET_ACCESS_KEY);
  }

  return env.MEDIA_UPLOAD_ENABLED === "true" && env.STORAGE_PROVIDER === "LOCAL" &&
    (env.NODE_ENV === "development" || env.NODE_ENV === "test");
}

export function requireMediaUploadEnabled(): void {
  if (!mediaUploadEnabled()) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
