// COMMUNITY CONNECT V1.2 — TASK 8.4.3
// Application limits, not database constraints. No HTTP parser mounted here.
import type { CommunityMediaPurpose } from "./media.types.js";

const MIB = 1024 * 1024;

export const MEDIA_IMAGE_MIME_TYPES = ["image/jpeg", "image/png"] as const;
export type MediaImageMimeType = (typeof MEDIA_IMAGE_MIME_TYPES)[number];

export type MediaStoredMimeType = MediaImageMimeType | "video/mp4";
export const VIDEO_MAX_BYTES = 100 * MIB;
export const VIDEO_MAX_SECONDS = 300;
// PROD-02.5.4A
export function videoUploadEnabled(): boolean {
  if (process.env.NODE_ENV === "production") {
    return (
      process.env.PROD_VIDEO_UPLOAD_ENABLED === "true" &&
      process.env.PROD_R2_READ_ENABLED === "true" &&
      process.env.PROD_R2_WRITE_ENABLED === "true" &&
      process.env.PROD_MEDIA_UPLOAD_ENABLED === "true" &&
      process.env.PROD_POST_WRITE_ENABLED === "true" &&
      process.env.PROD_POST_DIRECT_PUBLISH_ENABLED === "true"
    );
  }

  return (
    process.env.VIDEO_UPLOAD_ENABLED === "true" &&
    process.env.POST_DIRECT_PUBLISH_ENABLED === "true" &&
    ["development", "test"].includes(
      process.env.NODE_ENV ?? ""
    )
  );
}

// Upload limits only. Preserve legacy video read limits.
export function getVideoUploadMaxBytes(): number {
  return process.env.NODE_ENV === "production"
    ? 16 * MIB
    : VIDEO_MAX_BYTES;
}

export function getVideoUploadMaxSeconds(): number {
  return process.env.NODE_ENV === "production"
    ? 60
    : VIDEO_MAX_SECONDS;
}
export function isStoredMediaMime(purpose:CommunityMediaPurpose,mime:string):boolean{return mime === "image/jpeg" || mime === "image/png" || (purpose === "POST" && mime === "video/mp4");}

export interface MediaFileLimits {
  readonly maxBytes: number;
  readonly maxWidth: number;
  readonly maxHeight: number;
  readonly maxPixels: number;
}

export const MEDIA_FILE_LIMITS = Object.freeze({
  AVATAR: Object.freeze({ maxBytes: 2 * MIB, maxWidth: 2048, maxHeight: 2048, maxPixels: 4 * MIB }),
  COVER: Object.freeze({ maxBytes: 5 * MIB, maxWidth: 4096, maxHeight: 4096, maxPixels: 8 * MIB }),
  POST: Object.freeze({ maxBytes: 8 * MIB, maxWidth: 4096, maxHeight: 4096, maxPixels: 12 * MIB }),
} satisfies Record<CommunityMediaPurpose, MediaFileLimits>);

export const MEDIA_UPLOAD_LIMITS = Object.freeze({
  FILE_FIELD: "file",
  MAX_FILES: 1,
  MAX_FIELDS: 0,
  MAX_PARTS: 1,
  MULTIPART_OVERHEAD_BYTES: 64 * 1024,
  MAX_PART_HEADER_BYTES: 16 * 1024,
  MAX_PART_HEADER_PAIRS: 32,
  MAX_BODY_DURATION_MS: 30_000,
  MAX_ACTIVE_UPLOADS: 2,
  MAX_ACTIVE_DECODES: 2,
  DECODE_TIMEOUT_SECONDS: 10,
  MAX_PNG_CHUNKS: 4096,
} as const);

export function getMediaFileLimits(purpose: CommunityMediaPurpose, mime?:string): MediaFileLimits {
  if(purpose === "POST" && (mime === "video/mp4" || mime === "video/webm")) return {maxBytes:VIDEO_MAX_BYTES,maxWidth:3840,maxHeight:3840,maxPixels:3840*2160};
  switch (purpose) {
    case "AVATAR": return MEDIA_FILE_LIMITS.AVATAR;
    case "COVER": return MEDIA_FILE_LIMITS.COVER;
    case "POST": return MEDIA_FILE_LIMITS.POST;
    default: throw new RangeError("Invalid internal media purpose.");
  }
}

export function getMediaUploadMaxBytes(purpose:CommunityMediaPurpose):number{return purpose === "POST" && videoUploadEnabled() ? getVideoUploadMaxBytes() : getMediaFileLimits(purpose).maxBytes;}

export function getMediaMaxRequestBytes(purpose: CommunityMediaPurpose): number {
  return getMediaUploadMaxBytes(purpose) + MEDIA_UPLOAD_LIMITS.MULTIPART_OVERHEAD_BYTES;
}
