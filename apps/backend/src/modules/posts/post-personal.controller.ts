// COMMUNITY CONNECT V1.2 — TASK 8.5.10
import type { RequestHandler } from "express";
import { getAuthenticatedPrincipal } from "../../middlewares/authentication.middleware.js";
import { communityAbsentBodySchema } from "../community/community-router.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { listOwnCommunityPosts } from "./post-personal.service.js";

export const listOwnPostsController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor: CommunityActor = { kind: "AUTHENTICATED", principal: getAuthenticatedPrincipal(request) };
    communityEmptyBodySchema.parse(request.params);
    communityAbsentBodySchema.parse(request.body);
    // The strict query validator rejects ownerId, status and unknown fields.
    const result = await listOwnCommunityPosts(actor, request.query);
    response.status(200).json(result);
  } catch (error: unknown) {
    next(error);
  }
};
