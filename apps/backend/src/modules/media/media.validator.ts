// COMMUNITY CONNECT V1.2 — TASK 8.4.2
// Metadata shape only. The later file validator must inspect bytes, dimensions,
// MIME and limits. Never use any metadata field as a filesystem path.
import { z } from "zod";
import type { CommunityMediaUploadParamsDto } from "@community-connect/api-contracts";
import {
  communityMediaParamsSchema,
  communityEmptyBodySchema,
} from "../community/community.validator.js";

// Reuse the shared strict BIGINT ID and empty object validators.
export const mediaParamsSchema = communityMediaParamsSchema;
export const mediaEmptyFieldsSchema = communityEmptyBodySchema;

export const MEDIA_METADATA_LIMITS = Object.freeze({
  ORIGINAL_NAME_MAX: 255,
  MIME_TYPE_MAX: 100,
  STATUS_MAX: 30,
} as const);

export const mediaPurposeSchema = z.enum(["AVATAR", "COVER", "POST"]);
export const mediaUploadParamsSchema = z.strictObject({
  purpose: mediaPurposeSchema,
});

// Name is display metadata only. Reject controls, path separators, unsafe
// directional overrides and unpaired UTF-16 surrogates. Never normalize to a path.
export const mediaOriginalNameSchema = z.string().superRefine((value, ctx) => {
  const max = MEDIA_METADATA_LIMITS.ORIGINAL_NAME_MAX;
  if (value.length === 0 || value.length > max * 2 ||
      value.trim() !== value || value === "." || value === ".." ||
      /[\x00-\x1f\x7f-\x9f/\\\u202a-\u202e\u2066-\u2069]/u.test(value)) {
    ctx.addIssue({ code: "custom", message: "Tên tệp không hợp lệ." });
    return;
  }
  let count = 0;
  for (const char of value) {
    const cp = char.codePointAt(0)!;
    if (cp >= 0xd800 && cp <= 0xdfff) {
      ctx.addIssue({ code: "custom", message: "Tên tệp không hợp lệ." });
      return;
    }
    if (++count > max) {
      ctx.addIssue({ code: "custom", message: "Tên tệp vượt quá giới hạn." });
      return;
    }
  }
});

// Canonical MIME syntax, not a content allowlist. A client-declared type is
// untrusted. No parameters or whitespace. File validation decides actual MIME.
export const mediaMimeTypeSchema = z.string()
  .min(1).max(MEDIA_METADATA_LIMITS.MIME_TYPE_MAX)
  .regex(/^[a-z0-9][a-z0-9!#$&^_.+\-]*\/[a-z0-9][a-z0-9!#$&^_.+\-]*(?![\s\S])/u, "MIME type không hợp lệ.");

// Construct only from a future multipart parser's file metadata. Reject all
// additional fields, including size/status/owner/storage key/visibility.
export const mediaDeclaredFileMetadataSchema = z.strictObject({
  originalName: mediaOriginalNameSchema,
  declaredMimeType: mediaMimeTypeSchema,
});

export type MediaDeclaredFileMetadata = z.infer<typeof mediaDeclaredFileMetadataSchema>;
export function parseMediaUploadParams(input: unknown): CommunityMediaUploadParamsDto {
  return mediaUploadParamsSchema.parse(input);
}
