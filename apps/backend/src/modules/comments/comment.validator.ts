// COMMUNITY CONNECT V1.2 — TASK 8.6.1
import { z } from "zod";
import {
  communityCreateCommentSchema,
  communityCommentListQuerySchema,
  communityCommentParamsSchema,
  communityPostParamsSchema,
  communityIdSchema,
} from "../community/community.validator.js";
import type { CommentCreateInput, CommentUpdateInput, CommentListQuery } from "./comment.types.js";

// Preserve the foundation content validator; reject all other update fields.
export const commentUpdateSchema = communityCreateCommentSchema.pick({ content: true });
export const postCommentParamsSchema = z.strictObject({
  postId: communityIdSchema,
  commentId: communityIdSchema,
});

export function parseCreateComment(input: unknown): CommentCreateInput {
  const data = communityCreateCommentSchema.parse(input);
  return {
    content: data.content,
    parentId: data.parentId == null ? null : BigInt(data.parentId),
  };
}

export function parseUpdateComment(input: unknown): CommentUpdateInput {
  return commentUpdateSchema.parse(input);
}

export function parseCommentListQuery(input: unknown): CommentListQuery {
  const data = communityCommentListQuerySchema.parse(input);
  return {
    limit: data.limit,
    cursor: data.cursor,
    parentId: data.parentId === undefined ? null : BigInt(data.parentId),
  };
}

export function parseCommentIdParams(input: unknown): bigint {
  return BigInt(communityCommentParamsSchema.parse(input).commentId);
}

export function parseCommentPostIdParams(input: unknown): bigint {
  return BigInt(communityPostParamsSchema.parse(input).postId);
}

export function parsePostCommentParams(input: unknown): Readonly<{ postId: bigint; commentId: bigint }> {
  const data = postCommentParamsSchema.parse(input);
  return { postId: BigInt(data.postId), commentId: BigInt(data.commentId) };
}
