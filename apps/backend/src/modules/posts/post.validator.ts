// COMMUNITY CONNECT V1.2 — TASK 8.5.2
// Reuse the authoritative HTTP validators; convert IDs only after parsing.
import {
  communityCreatePostSchema,
  communityUpdatePostSchema,
  communityPostListQuerySchema,
  communityPostParamsSchema,
} from "../community/community.validator.js";
import type { PostCreateInput, PostUpdateInput, PostListQuery } from "./post.types.js";

export function parseCreatePost(input: unknown): PostCreateInput {
  const data = communityCreatePostSchema.parse(input);
  return {
    categoryId: BigInt(data.categoryId),
    title: data.title,
    content: data.content,
    ...(data.areaId === undefined ? {} : {
      areaId: data.areaId === null ? null : BigInt(data.areaId),
    }),
    ...(data.mediaIds === undefined ? {} : {
      mediaIds: Object.freeze(data.mediaIds.map(id => BigInt(id))),
    }),
  };
}

export function parseUpdatePost(input: unknown): PostUpdateInput {
  const data = communityUpdatePostSchema.parse(input);
  return {
    ...(data.categoryId === undefined ? {} : { categoryId: BigInt(data.categoryId) }),
    ...(data.title === undefined ? {} : { title: data.title }),
    ...(data.content === undefined ? {} : { content: data.content }),
    ...(data.areaId === undefined ? {} : {
      areaId: data.areaId === null ? null : BigInt(data.areaId),
    }),
    ...(data.mediaIds === undefined ? {} : {
      mediaIds: Object.freeze(data.mediaIds.map(id => BigInt(id))),
    }),
  };
}

export function parsePostListQuery(input: unknown): PostListQuery {
  const data = communityPostListQuerySchema.parse(input);
  return {
    limit: data.limit,
    cursor: data.cursor,
    ...(data.categoryId === undefined ? {} : { categoryId: BigInt(data.categoryId) }),
    ...(data.areaId === undefined ? {} : { areaId: BigInt(data.areaId) }),
  };
}

export function parsePostIdParams(input: unknown): bigint {
  return BigInt(communityPostParamsSchema.parse(input).postId);
}
