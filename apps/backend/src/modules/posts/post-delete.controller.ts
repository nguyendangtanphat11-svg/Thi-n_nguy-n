// COMMUNITY CONNECT V1.2 — TASK 8.5.8
import type { RequestHandler } from "express";
import { getAuthenticatedPrincipal } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { communityAbsentBodySchema } from "../community/community-router.js";
import type { CommunityActor } from "../community/community.types.js";
import { parsePostIdParams } from "./post.validator.js";
import { deleteOwnCommunityPost } from "./post-delete.service.js";

export const deleteOwnPostController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor: CommunityActor = { kind: "AUTHENTICATED", principal: getAuthenticatedPrincipal(request) };
    communityEmptyBodySchema.parse(request.query);
    communityAbsentBodySchema.parse(request.body);
    const postId = parsePostIdParams(request.params);
    // Send 204 only after the transaction has committed successfully.
    await deleteOwnCommunityPost(actor, postId);
    response.status(204).end();
  } catch (error: unknown) { next(error); }
};
