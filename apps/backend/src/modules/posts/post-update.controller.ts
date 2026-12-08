// COMMUNITY CONNECT V1.2 — TASK 8.5.7
import type { RequestHandler } from "express";
import { getAuthenticatedPrincipal } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import type { CommunityActor } from "../community/community.types.js";
import { parsePostIdParams } from "./post.validator.js";
import { updateOwnCommunityPost } from "./post-update.service.js";

export const updateOwnPostController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor: CommunityActor = { kind: "AUTHENTICATED", principal: getAuthenticatedPrincipal(request) };
    communityEmptyBodySchema.parse(request.query);
    const id = parsePostIdParams(request.params);
    response.status(200).json(await updateOwnCommunityPost(actor, id, request.body));
  } catch (error: unknown) { next(error); }
};
