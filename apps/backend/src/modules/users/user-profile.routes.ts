// COMMUNITY CONNECT V1.2 — TASK 8.3.8
// Register profile endpoints inside the existing Community router boundary.
// All paths are relative to API_V1_PREFIX; no duplicate /api/v1 prefix.
import { createCommunityRouter } from "../community/community-router.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityUserParamsSchema, communityEmptyBodySchema } from "../community/community.validator.js";
import { readOwnProfileImage, readMemberProfileImage } from "./profile-image.service.js";
import {
  communityReadMiddleware,
  communityWriteMiddleware,
} from "../../middlewares/community-http.middleware.js";
import {
  getPublicUserProfileController,
  getOwnUserProfileController,
  updateOwnUserProfileController,
} from "./user-profile.controller.js";

import { readMemberConnections, readProfileConnectionCounts } from "../relationships/profile-connections.service.js";

import { discoverMembers } from "../relationships/member-discovery.service.js";

export const userProfileRouter = createCommunityRouter((router) => {
  // Static route must precede /users/:userId.
  router.get("/users/suggestions", ...communityReadMiddleware("read", "required"), async (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store"); res.vary("Authorization");
      communityEmptyBodySchema.parse(req.query);
      res.json(await discoverMembers(getCommunityActor(req), { limit: "5" }, true));
    } catch (error) { next(error); }
  });
  router.get("/users/discover", ...communityReadMiddleware("read", "required"), async (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store"); res.vary("Authorization");
      res.json(await discoverMembers(getCommunityActor(req), req.query));
    } catch (error) { next(error); }
  });
  router.get("/me/relationship-counts", ...communityReadMiddleware("read", "required"), async(req,res,next)=>{
    try { res.setHeader("Cache-Control","no-store"); res.vary("Authorization"); communityEmptyBodySchema.parse(req.query);
      res.json(await readProfileConnectionCounts(getCommunityActor(req))); } catch(e){next(e);}
  });
  router.get("/users/:userId/relationship-counts", ...communityReadMiddleware("read", "required"), async(req,res,next)=>{
    try { res.setHeader("Cache-Control","no-store"); res.vary("Authorization"); communityEmptyBodySchema.parse(req.query);
      res.json(await readProfileConnectionCounts(getCommunityActor(req),communityUserParamsSchema.parse(req.params).userId)); } catch(e){next(e);}
  });
  for(const kind of ["followers","following"] as const) {
    router.get(`/users/:userId/${kind}`, ...communityReadMiddleware("read", "required"), async(req,res,next)=>{
      try { res.setHeader("Cache-Control","no-store"); res.vary("Authorization");
        res.json(await readMemberConnections(getCommunityActor(req),communityUserParamsSchema.parse(req.params).userId,kind,req.query)); } catch(e){next(e);}
    });
  }
  router.get("/me/profile/images/:slot", ...communityReadMiddleware("read", "required"), async (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      res.vary("Authorization");
      communityEmptyBodySchema.parse(req.query);
      res.json(await readOwnProfileImage(getCommunityActor(req), String(req.params.slot)));
    } catch (error) { next(error); }
  });
  router.get("/users/:userId/profile/images/:slot", ...communityReadMiddleware("read", "required"), async (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      res.vary("Authorization");
      communityEmptyBodySchema.parse(req.query);
      res.json(await readMemberProfileImage(getCommunityActor(req), String(req.params.userId), String(req.params.slot)));
    } catch (error) { next(error); }
  });
  // An absent Authorization header can establish a guest. Invalid credentials
  // must fail closed. Resource-level visibility and block checks live in service.
  router.get(
    "/users/:userId",
    ...communityReadMiddleware("read", "optional"),
    getPublicUserProfileController,
  );

  // Owner identity always comes from the authenticated principal.
  router.get(
    "/me/profile",
    ...communityReadMiddleware("read", "required"),
    getOwnUserProfileController,
  );

  // Reuse the scoped JSON parser, rate limits and owner update service.
  router.patch(
    "/me/profile",
    ...communityWriteMiddleware("profileWrite", "json"),
    updateOwnUserProfileController,
  );
});
