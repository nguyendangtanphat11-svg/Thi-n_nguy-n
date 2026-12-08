// COMMUNITY CONNECT V1.2 — TASK 8.3.7
// HTTP controllers only. Mount with the existing community HTTP boundary
// and communityErrorHandler in Task 8.3.8. Do not authorize resources here.
import type { RequestHandler } from "express";
import type {
  CommunityOwnProfileDto,
  CommunityPublicProfileDto,
} from "@community-connect/api-contracts";
import {
  getAuthenticatedPrincipal,
  getCommunityActor,
} from "../../middlewares/authentication.middleware.js";
import {
  communityEmptyBodySchema,
  communityUserParamsSchema,
  communityUpdateProfileSchema,
} from "../community/community.validator.js";
import type { CommunityActor } from "../community/community.types.js";
import {
  getOwnUserProfile,
  getPublicUserProfile,
} from "./user-profile.service.js";
import { updateOwnUserProfile } from "./user-profile-update.service.js";

// GET /api/v1/users/:userId
// Only a guest explicitly established by optionalAuthentication is allowed.
// The service enforces visibility, permissions and block relations.
export const getPublicUserProfileController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");

    const actor = getCommunityActor(request);
    communityEmptyBodySchema.parse(request.query);
    const params = communityUserParamsSchema.parse(request.params);
    const result: CommunityPublicProfileDto = await getPublicUserProfile(
      actor,
      BigInt(params.userId),
    );

    response.status(200).json(result);
  } catch (error: unknown) {
    next(error);
  }
};

// GET /api/v1/me/profile
// Never accept an owner identifier from params, query or body.
export const getOwnUserProfileController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");

    const actor: CommunityActor = {
      kind: "AUTHENTICATED",
      principal: getAuthenticatedPrincipal(request),
    };
    communityEmptyBodySchema.parse(request.params);
    communityEmptyBodySchema.parse(request.query);
    const result: CommunityOwnProfileDto = await getOwnUserProfile(actor);

    response.status(200).json(result);
  } catch (error: unknown) {
    next(error);
  }
};

// PATCH /api/v1/me/profile
// The route supplies the authenticated, rate-limited JSON body boundary.
// The service also validates input and enforces owner access in its transaction.
export const updateOwnUserProfileController: RequestHandler = async (request, response, next): Promise<void> => {
  try {
    response.setHeader("Cache-Control", "no-store");
    response.vary("Authorization");

    const actor: CommunityActor = {
      kind: "AUTHENTICATED",
      principal: getAuthenticatedPrincipal(request),
    };
    communityEmptyBodySchema.parse(request.params);
    communityEmptyBodySchema.parse(request.query);
    const body = communityUpdateProfileSchema.parse(request.body);
    const result: CommunityOwnProfileDto = await updateOwnUserProfile(actor, body);

    response.status(200).json(result);
  } catch (error: unknown) {
    next(error);
  }
};
