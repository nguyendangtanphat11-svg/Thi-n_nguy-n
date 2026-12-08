// COMMUNITY CONNECT V1.2 — TASK 8.6.7
import type { RequestHandler } from "express";
import { getAuthenticatedPrincipal } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { communityAbsentBodySchema } from "../community/community-router.js";
import { parsePostCommentParams } from "./comment.validator.js";
import { deleteOwnComment } from "./comment-delete.service.js";

export const deleteOwnCommentController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor = { kind: "AUTHENTICATED" as const, principal: getAuthenticatedPrincipal(request) };
    communityEmptyBodySchema.parse(request.query);
    communityAbsentBodySchema.parse(request.body);
    const { postId, commentId } = parsePostCommentParams(request.params);
    await deleteOwnComment(actor, postId, commentId);
    // No success until transaction commit.
    response.status(204).end();
  } catch (error: unknown) { next(error); }
};
