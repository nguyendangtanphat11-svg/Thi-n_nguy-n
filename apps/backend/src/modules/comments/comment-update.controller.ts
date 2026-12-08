// COMMUNITY CONNECT V1.2 — TASK 8.6.7
import type { RequestHandler } from "express";
import { getAuthenticatedPrincipal } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { parsePostCommentParams } from "./comment.validator.js";
import { updateOwnComment } from "./comment-update.service.js";

export const updateOwnCommentController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor = { kind: "AUTHENTICATED" as const, principal: getAuthenticatedPrincipal(request) };
    communityEmptyBodySchema.parse(request.query);
    const { postId, commentId } = parsePostCommentParams(request.params);
    const result = await updateOwnComment(actor, postId, commentId, request.body);
    response.status(200).json(result);
  } catch (error: unknown) { next(error); }
};
