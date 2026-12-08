// COMMUNITY CONNECT V1.2 — TASK 8.2.9
// Create a domain router once at startup. No placeholder endpoints are exposed.
import { Router } from "express";
import type { Request } from "express";
import { z } from "zod";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import type { CommunityActor } from "./community.types.js";

// Register all business endpoints inside configure, before the error handler.
// Mount the completed router only at its designated API prefix in later tasks.
// Auth and unexpected errors are forwarded to the existing global handler.
export function createCommunityRouter(configure: (router: Router) => void): Router {
  const router = Router();
  configure(router);
  router.use(communityErrorHandler);
  return router;
}

export interface CommunityValidatedRequest<Params, Query, Body> {
  readonly actor: CommunityActor;
  readonly params: Params;
  readonly query: Query;
  readonly body: Body;
}

// Use for routes without params/query; unexpected fields are still rejected.
export const communityEmptyInputSchema = z.strictObject({});
// Use only with the bodyless HTTP middleware, which rejects request bodies.
export const communityAbsentBodySchema = z.undefined();

// Parse within the controller, after the scoped middleware chain. No mutation
// of Express req.query or req.params, and no fallback from invalid auth to guest.
export function parseCommunityRequest<Params, Query, Body>(
  request: Request,
  schemas: Readonly<{
    params: z.ZodType<Params>;
    query: z.ZodType<Query>;
    body: z.ZodType<Body>;
  }>,
): CommunityValidatedRequest<Params, Query, Body> {
  const actor = getCommunityActor(request);
  return {
    actor,
    params: schemas.params.parse(request.params),
    query: schemas.query.parse(request.query),
    body: schemas.body.parse(request.body),
  };
}
