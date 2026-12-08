import { Router } from "express";
import { z } from "zod";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { communityIdSchema as id } from "../community/community.validator.js";
import { emptyQuery } from "./group.validator.js";
import { decideGroupPost } from "./group-moderation-decision.service.js";
export const groupModerationDecisionRouter=Router();
const params=z.strictObject({id,postId:id});
for(const action of ["REJECT","HIDE"] as const){
  groupModerationDecisionRouter.post(`/groups/:id/moderation/posts/:postId/${action.toLowerCase()}`,...communityWriteMiddleware("moderation","json"),async(req,res,next)=>{try{
    emptyQuery.parse(req.query);const p=params.parse(req.params);
    res.setHeader("Cache-Control","no-store");res.vary("Authorization");
    res.json(await decideGroupPost(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),action,req.body));
  }catch(e){next(e);}});
}
groupModerationDecisionRouter.use(communityErrorHandler);
