// COMMUNITY CONNECT V1.2 — TASK 8.2.5
// Mount AFTER handlers on each Phase 08 router (Task 8.2.9 and later).
// Authentication, HttpError, and unexpected errors continue to the existing
// global error handler. Never translate raw DB errors into public responses.
import type { ErrorRequestHandler } from "express";
import type { ApiErrorResponseDto, ApiValidationErrorDetail } from "@community-connect/api-contracts";
import { ZodError } from "zod";
import { CommunityError, COMMUNITY_ERROR_DEFINITIONS } from "../errors/community.error.js";
import type { CommunityErrorCode } from "../errors/community.error.js";

// Allow only known DTO fields in error paths; never echo arbitrary keys.
const publicFields = new Set([
  "postId", "commentId", "userId", "mediaId", "categoryId", "areaId",
  "parentId", "limit", "cursor", "q", "kind", "fullName", "displayName",
  "bio", "avatarMediaId", "coverMediaId", "visibility", "profileVisibility",
  "title", "content", "mediaIds", "caption", "reason", "target",
  "targetId", "targetType", "blockedUserId",
]);

function safeField(path: readonly PropertyKey[]): string {
  const parts: string[] = [];
  for (const segment of path.slice(0, 8)) {
    if (typeof segment === "string" && publicFields.has(segment)) {
      parts.push(segment);
    } else if (typeof segment === "number" && Number.isSafeInteger(segment) && segment >= 0 && segment <= 100) {
      parts.push(String(segment));
    } else {
      return parts.join(".") || "request";
    }
  }
  return parts.join(".") || "request";
}

function validationDetails(error: ZodError): ApiValidationErrorDetail[] {
  // Do not return raw issue.message, issue.input or unrecognized_keys.keys.
  // They may include arbitrary values supplied by an untrusted client.
  return error.issues.slice(0, 50).map(issue => ({
    field: safeField(issue.path),
    message: issue.code === "unrecognized_keys" ? "Có trường dữ liệu không được hỗ trợ."
      : issue.code === "invalid_type" ? "Kiểu dữ liệu không hợp lệ."
      : issue.code === "too_big" ? "Dữ liệu vượt quá giới hạn."
      : issue.code === "too_small" ? "Dữ liệu chưa đạt yêu cầu tối thiểu."
      : "Giá trị không hợp lệ.",
  }));
}

function bodyParserCode(error: unknown): CommunityErrorCode | undefined {
  if (typeof error !== "object" || error === null || !("type" in error)) return undefined;
  const status = "status" in error ? error.status : undefined;
  // Match documented parser error types and their expected status only.
  switch (error.type) {
    case "entity.parse.failed": return status === 400 ? "INVALID_JSON" : undefined;
    case "request.aborted":
    case "request.size.invalid": return status === 400 ? "INVALID_REQUEST_BODY" : undefined;
    case "entity.too.large": return status === 413 ? "PAYLOAD_TOO_LARGE" : undefined;
    case "encoding.unsupported":
    case "charset.unsupported": return status === 415 ? "UNSUPPORTED_MEDIA_TYPE" : undefined;
    default: return undefined;
  }
}

export const communityErrorHandler: ErrorRequestHandler = (error: unknown, _request, response, next): void => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ZodError) {
    const body: ApiErrorResponseDto = {
      error: {
        code: "VALIDATION_ERROR",
        message: "Dữ liệu đầu vào không hợp lệ.",
        details: validationDetails(error),
      },
    };
    response.setHeader("Cache-Control", "no-store");
    response.status(400).json(body);
    return;
  }

  const code = error instanceof CommunityError ? error.code : bodyParserCode(error);
  if (code !== undefined) {
    const definition = COMMUNITY_ERROR_DEFINITIONS[code];
    const body: ApiErrorResponseDto = { error: { code, message: definition.message } };
    response.setHeader("Cache-Control", "no-store");
    response.status(definition.statusCode).json(body);
    return;
  }

  // Preserve existing AuthError, HttpError, AccountRateLimitError and 500 handling.
  next(error);
};
