// COMMUNITY CONNECT V1.2 — TASK 8.5.6 / 8.5.11
import type { RequestHandler } from "express";
import { getAuthenticatedPrincipal, getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { communityAbsentBodySchema } from "../community/community-router.js";
import type { CommunityActor } from "../community/community.types.js";
import { parsePostIdParams } from "./post.validator.js";
import { getOwnCommunityPostDetail, getPublicCommunityPostDetail } from "./post-detail.service.js";

export const getPublicPostDetailController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor = getCommunityActor(request);
    communityEmptyBodySchema.parse(request.query);
    communityAbsentBodySchema.parse(request.body);
    const id = parsePostIdParams(request.params);
    response.status(200).json(await getPublicCommunityPostDetail(actor, id));
  } catch (error: unknown) { next(error); }
};

export const getOwnPostDetailController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor: CommunityActor = { kind: "AUTHENTICATED", principal: getAuthenticatedPrincipal(request) };
    communityEmptyBodySchema.parse(request.query);
    communityAbsentBodySchema.parse(request.body);
    const id = parsePostIdParams(request.params);
    response.status(200).json(await getOwnCommunityPostDetail(actor, id));
  } catch (error: unknown) { next(error); }
};
