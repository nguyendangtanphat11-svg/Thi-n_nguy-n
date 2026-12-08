// COMMUNITY CONNECT V1.2 — TASK 8.6.6
import type { RequestHandler } from "express";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityAbsentBodySchema } from "../community/community-router.js";
import { listPublicCommentReplies, listPublicPostComments } from "./comment-list.service.js";
import { parseCommentPostIdParams, parsePostCommentParams } from "./comment.validator.js";

export const listPostCommentsController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor = getCommunityActor(request);
    communityAbsentBodySchema.parse(request.body);
    const postId = parseCommentPostIdParams(request.params);
    const result = await listPublicPostComments(actor, postId, request.query);
    response.status(200).json(result);
  } catch (error: unknown) { next(error); }
};

export const listCommentRepliesController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor = getCommunityActor(request);
    communityAbsentBodySchema.parse(request.body);
    const { postId, commentId } = parsePostCommentParams(request.params);
    const result = await listPublicCommentReplies(actor, postId, commentId, request.query);
    response.status(200).json(result);
  } catch (error: unknown) { next(error); }
};
