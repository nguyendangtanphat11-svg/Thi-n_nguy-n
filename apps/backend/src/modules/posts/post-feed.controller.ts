// COMMUNITY CONNECT V1.2 — TASK 8.5.9
import type { RequestHandler } from "express";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityAbsentBodySchema } from "../community/community-router.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { getCommunityNewsFeed } from "./post-feed.service.js";

export const getCommunityNewsFeedController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor = getCommunityActor(request);
    communityEmptyBodySchema.parse(request.params);
    communityAbsentBodySchema.parse(request.body);
    // Pass raw query; parsePostListQuery validates it once at the service boundary.
    const result = await getCommunityNewsFeed(actor, request.query);
    response.status(200).json(result);
  } catch (error: unknown) {
    next(error);
  }
};
