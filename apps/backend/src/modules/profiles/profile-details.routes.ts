import {
  getProfileContactPhone,
  updateProfileContactPhone
} from './profile-details.service.js';

import type { Router } from "express";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema, communityUserParamsSchema } from "../community/community.validator.js";
import { getOwnProfileDetails, updateOwnProfileDetails } from "./profile-details.service.js";
import { readPublicProfileDetails } from "./profile-details-public.service.js";

/** Register inside createCommunityRouter, before its error handler. */
export function registerProfileDetailsRoutes(router: Router): void {
  if (process.env.PROFILE_DETAILS_ENABLED !== "true") return;
  
// QA-PROFILE-004-FIX.02

  router.get(
    '/me/profile/contact-phone',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{

      try{

        communityEmptyBodySchema.parse(req.query);

        res.setHeader(
          'Cache-Control','no-store'
        );

        res.vary('Authorization');

        res.json(
          await getProfileContactPhone(
            getCommunityActor(req)
          )
        );

      }catch(error){
        next(error);
      }

    }
  );

  router.patch(
    '/me/profile/contact-phone',
    ...communityWriteMiddleware(
      'profileWrite','json'
    ),
    async(req,res,next)=>{

      try{

        communityEmptyBodySchema.parse(req.query);

        res.setHeader(
          'Cache-Control','no-store'
        );

        res.json(
          await updateProfileContactPhone(
            getCommunityActor(req),
            req.body
          )
        );

      }catch(error){
        next(error);
      }

    }
  );

  router.get("/me/profile/details", ...communityReadMiddleware("read", "required"), async (req, res, next) => {
    try {
      communityEmptyBodySchema.parse(req.params);
      communityEmptyBodySchema.parse(req.query);
      res.json(await getOwnProfileDetails(getCommunityActor(req)));
    } catch (error) { next(error); }
  });
  router.patch("/me/profile/details", ...communityWriteMiddleware("profileWrite", "json"), async (req, res, next) => {
    try {
      communityEmptyBodySchema.parse(req.params);
      communityEmptyBodySchema.parse(req.query);
      res.json(await updateOwnProfileDetails(getCommunityActor(req), req.body));
    } catch (error) { next(error); }
  });
  router.get("/users/:userId/profile/details", ...communityReadMiddleware("read", "required"), async (req, res, next) => {
    try {
      communityEmptyBodySchema.parse(req.query);
      const { userId } = communityUserParamsSchema.parse(req.params);
      res.json(await readPublicProfileDetails(getCommunityActor(req), BigInt(userId)));
    } catch (error) { next(error); }
  });
}
