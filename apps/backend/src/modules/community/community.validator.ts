// COMMUNITY CONNECT V1.2 — TASK 8.2.4
// HTTP boundary validation. Authorization and DB checks belong to services.
import { z } from "zod";
import {
  COMMUNITY_ID_LIMITS,
  COMMUNITY_FIELD_LIMITS,
  COMMUNITY_PAGINATION,
  COMMUNITY_VISIBILITY,
} from "./community.constants.js";

// Application limits (not new database constraints). Review at domain tasks.
export const COMMUNITY_VALIDATION_LIMITS = Object.freeze({
  POST_CONTENT_MAX: 10_000,
  COMMENT_CONTENT_MAX: 2_000,
  PROFILE_BIO_MAX: 1_000,
  SHARE_CAPTION_MAX: 1_000,
  REPORT_REASON_MAX: 2_000,
  SEARCH_QUERY_MAX: 200,
  POST_MEDIA_MAX: 10,
  MYSQL_TEXT_MAX_BYTES: 65_535,
} as const);

// Reject coercion, arrays, zero, signs, leading zeros and overflow.
export const communityIdSchema = z.string().superRefine((value, ctx) => {
  if (value.length > COMMUNITY_ID_LIMITS.MAX_DIGITS ||
      !/^[1-9][0-9]*(?![\s\S])/.test(value) ||
      BigInt(value) > COMMUNITY_ID_LIMITS.MAX) {
    ctx.addIssue({ code: "custom", message: "ID không hợp lệ." });
  }
});

export const communityPostParamsSchema = z.strictObject({ postId: communityIdSchema });
export const communityCommentParamsSchema = z.strictObject({ commentId: communityIdSchema });
export const communityUserParamsSchema = z.strictObject({ userId: communityIdSchema });
export const communityMediaParamsSchema = z.strictObject({ mediaId: communityIdSchema });
export const communityEmptyBodySchema = z.strictObject({});

// HTTP query parameters must be individual canonical decimal strings.
const limitSchema = z.string().regex(/^[1-9][0-9]{0,2}(?![\s\S])/, "Limit không hợp lệ.")
  .transform(Number)
  .pipe(z.number().int().min(COMMUNITY_PAGINATION.MIN_LIMIT).max(COMMUNITY_PAGINATION.MAX_LIMIT));

// Cursor is the last visible row's ID, not an authorization credential.
export const communityCursorSchema = communityIdSchema;
const pageShape = {
  limit: limitSchema.optional().transform(value => value ?? COMMUNITY_PAGINATION.DEFAULT_LIMIT),
  cursor: communityCursorSchema.optional().transform(value => value ?? null),
};
export const communityPageQuerySchema = z.strictObject(pageShape);
export const communityPostListQuerySchema = z.strictObject({
  ...pageShape,
  categoryId: communityIdSchema.optional(),
  areaId: communityIdSchema.optional(),
});
export const communityCommentListQuerySchema = z.strictObject({
  ...pageShape,
  parentId: communityIdSchema.optional(),
});
export const communitySearchQuerySchema = z.strictObject({
  ...pageShape,
  q: boundedText(COMMUNITY_VALIDATION_LIMITS.SEARCH_QUERY_MAX),
  kind: z.enum(["POST", "USER"]),
});

// Count Unicode code points, reject unpaired surrogates and NUL.
// Trim only surrounding whitespace; preserve internal spaces/newlines.
function boundedText(max: number) {
  return z.string().trim().superRefine((value, ctx) => {
    // UTF-16 code units provide a cheap early bound before allocating arrays.
    if (value.length === 0 || value.length > max * 2) {
      ctx.addIssue({ code: "custom", message: `Nội dung phải có từ 1 đến ${max} ký tự.` });
      return;
    }
    let count = 0;
    for (const character of value) {
      const cp = character.codePointAt(0)!;
      if (cp === 0 || (cp >= 0xd800 && cp <= 0xdfff)) {
        ctx.addIssue({ code: "custom", message: "Nội dung chứa ký tự không hợp lệ." });
        return;
      }
      count++;
    }
    if (count > max || Buffer.byteLength(value, "utf8") > COMMUNITY_VALIDATION_LIMITS.MYSQL_TEXT_MAX_BYTES) {
      ctx.addIssue({ code: "custom", message: `Nội dung vượt quá giới hạn ${max} ký tự hoặc dung lượng.` });
    }
  });
}

const visibilitySchema = z.enum([
  COMMUNITY_VISIBILITY.PUBLIC,
  COMMUNITY_VISIBILITY.PRIVATE,
]);
const mediaIdsSchema = z.array(communityIdSchema)
  .max(COMMUNITY_VALIDATION_LIMITS.POST_MEDIA_MAX)
  .refine(ids => new Set(ids).size === ids.length, "Không được đính kèm media trùng lặp.");
const hasUpdate = (value: object): boolean => Object.values(value).some(field => field !== undefined);

export const communityUpdateProfileSchema = z.strictObject({
  fullName: boundedText(COMMUNITY_FIELD_LIMITS.PROFILE_FULL_NAME_MAX_LENGTH).optional(),
  displayName: boundedText(COMMUNITY_FIELD_LIMITS.PROFILE_DISPLAY_NAME_MAX_LENGTH).nullable().optional(),
  bio: boundedText(COMMUNITY_VALIDATION_LIMITS.PROFILE_BIO_MAX).nullable().optional(),
  avatarMediaId: communityIdSchema.nullable().optional(),
  coverMediaId: communityIdSchema.nullable().optional(),
  areaId: communityIdSchema.nullable().optional(),
  profileVisibility: visibilitySchema.optional(),
}).refine(hasUpdate, "Cần ít nhất một trường cập nhật.");

const postShape = {
  categoryId: communityIdSchema,
  title: boundedText(COMMUNITY_FIELD_LIMITS.POST_TITLE_MAX_LENGTH),
  content: boundedText(COMMUNITY_VALIDATION_LIMITS.POST_CONTENT_MAX),
  areaId: communityIdSchema.nullable().optional(),
  mediaIds: mediaIdsSchema.optional(),
};
export const communityCreatePostSchema = z.strictObject(postShape);
export const communityUpdatePostSchema = z.strictObject(postShape).partial()
  .refine(hasUpdate, "Cần ít nhất một trường cập nhật.");

export const communityCreateCommentSchema = z.strictObject({
  content: boundedText(COMMUNITY_VALIDATION_LIMITS.COMMENT_CONTENT_MAX),
  parentId: communityIdSchema.nullable().optional(),
});
export const communityCreateShareSchema = z.strictObject({
  caption: boundedText(COMMUNITY_VALIDATION_LIMITS.SHARE_CAPTION_MAX).nullable().optional(),
});
export const communityBlockSchema = z.strictObject({ userId: communityIdSchema });

export const communityReportTargetSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("POST"), postId: communityIdSchema }),
  z.strictObject({ kind: z.literal("COMMENT"), commentId: communityIdSchema }),
]);
export const communityCreateReportSchema = z.strictObject({
  target: communityReportTargetSchema,
  reason: boundedText(COMMUNITY_VALIDATION_LIMITS.REPORT_REASON_MAX),
});

// Parse once at the HTTP boundary. Convert IDs only after validation.
export function parseCommunityId(value: unknown): bigint {
  return BigInt(communityIdSchema.parse(value));
}

export type CommunityValidatedPageQuery = z.output<typeof communityPageQuerySchema>;
export type CommunityValidatedPostListQuery = z.output<typeof communityPostListQuerySchema>;
export type CommunityValidatedCommentListQuery = z.output<typeof communityCommentListQuerySchema>;
export type CommunityValidatedSearchQuery = z.output<typeof communitySearchQuerySchema>;
export type CommunityValidatedUpdateProfile = z.output<typeof communityUpdateProfileSchema>;
export type CommunityValidatedCreatePost = z.output<typeof communityCreatePostSchema>;
export type CommunityValidatedUpdatePost = z.output<typeof communityUpdatePostSchema>;
export type CommunityValidatedCreateComment = z.output<typeof communityCreateCommentSchema>;
export type CommunityValidatedCreateShare = z.output<typeof communityCreateShareSchema>;
export type CommunityValidatedBlock = z.output<typeof communityBlockSchema>;
export type CommunityValidatedCreateReport = z.output<typeof communityCreateReportSchema>;
