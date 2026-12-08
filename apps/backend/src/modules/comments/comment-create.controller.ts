// COMMUNITY CONNECT V1.2 — TASK 8.6.4
import type { RequestHandler } from "express";
import { getAuthenticatedPrincipal } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { parseCommentPostIdParams } from "./comment.validator.js";
import { createRootComment } from "./comment-create.service.js";

export const createRootCommentController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor = { kind: "AUTHENTICATED" as const, principal: getAuthenticatedPrincipal(request) };
    communityEmptyBodySchema.parse(request.query);
    const postId = parseCommentPostIdParams(request.params);
    const result = await createRootComment(actor, postId, request.body);
    response.status(201).json(result);
  } catch (error: unknown) { next(error); }
};
