// COMMUNITY CONNECT V1.2 — TASK 8.4.2
// Explicit serialization only. Never call these mappers on an unauthorized row.
import type {
  CommunityMediaDto,
  CommunityOwnMediaDto,
  CommunityPostMediaDto,
  CommunityMediaUploadResponseDto,
} from "@community-connect/api-contracts";
import {
  toCommunityIdDto,
  toCommunityUnsignedBigIntDto,
  toCommunityDateTimeDto,
} from "../community/community.dto.js";
import { COMMUNITY_VISIBILITY } from "../community/community.constants.js";
import type { MediaProjection, OwnMediaProjection } from "./media.types.js";
import { MEDIA_METADATA_LIMITS, mediaMimeTypeSchema, mediaOriginalNameSchema } from "./media.validator.js";

export function toCommunityMediaDto(row: MediaProjection): CommunityMediaDto {
  return {
    id: toCommunityIdDto(row.id),
    mimeType: mediaMimeTypeSchema.parse(row.mime_type),
    fileSize: toCommunityUnsignedBigIntDto(row.file_size),
  };
}

export function toCommunityOwnMediaDto(row: OwnMediaProjection): CommunityOwnMediaDto {
  if (row.visibility !== COMMUNITY_VISIBILITY.PRIVATE &&
      row.visibility !== COMMUNITY_VISIBILITY.PUBLIC) {
    throw new RangeError("Invalid internal media visibility.");
  }
  if (typeof row.status !== "string" || row.status.trim() !== row.status ||
      row.status.length === 0 || row.status.length > MEDIA_METADATA_LIMITS.STATUS_MAX ||
      /[\x00-\x1f\x7f-\x9f]/u.test(row.status)) {
    throw new RangeError("Invalid internal media status.");
  }
  return {
    ...toCommunityMediaDto(row),
    originalName: mediaOriginalNameSchema.parse(row.original_name),
    visibility: row.visibility,
    status: row.status,
    createdAt: toCommunityDateTimeDto(row.created_at),
  };
}

// Only after an authorized post-media link was established by a service.
export function toCommunityPostMediaDto(row: MediaProjection, sortOrder: number): CommunityPostMediaDto {
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0) {
    throw new RangeError("Invalid internal media sort order.");
  }
  return { media: toCommunityMediaDto(row), sortOrder };
}

// Only for the caller's successfully persisted upload. No generic lookup.
export function toCommunityMediaUploadResponseDto(id: bigint): CommunityMediaUploadResponseDto {
  return { mediaId: toCommunityIdDto(id) };
}
