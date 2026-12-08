// COMMUNITY CONNECT V1.2 — TASK 8.5.1 / 8.5.11
import type { RequestHandler } from "express";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { communityAbsentBodySchema } from "../community/community-router.js";
import { listPostCategories } from "./post-category.service.js";

export const listPostCategoriesController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");
    const actor = getCommunityActor(request);
    communityEmptyBodySchema.parse(request.params);
    communityAbsentBodySchema.parse(request.body);
    // The service validates the raw query exactly once, including unknown keys.
    const result = await listPostCategories(actor, request.query);
    response.status(200).json(result);
  } catch (error: unknown) {
    next(error);
  }
};
