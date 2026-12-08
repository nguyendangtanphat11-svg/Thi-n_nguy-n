// COMMUNITY CONNECT V1.2 — TASK 8.5.4
import type { RequestHandler } from "express";
import type { CommunityOwnPostDto } from "@community-connect/api-contracts";
import { getAuthenticatedPrincipal } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import type { CommunityActor } from "../community/community.types.js";
import { createOwnCommunityPost } from "./post-create.service.js";

export const createPostController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor: CommunityActor = { kind: "AUTHENTICATED", principal: getAuthenticatedPrincipal(request) };
    communityEmptyBodySchema.parse(request.params);
    communityEmptyBodySchema.parse(request.query);
    // Service validates the raw body itself. No client-supplied owner or state.
    const result: CommunityOwnPostDto = await createOwnCommunityPost(actor, request.body);
    response.status(201).json(result);
  } catch (error: unknown) {
    next(error);
  }
};
