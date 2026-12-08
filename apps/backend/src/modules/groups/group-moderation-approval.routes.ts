import { Router } from "express";
import { z } from "zod";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { communityIdSchema as id } from "../community/community.validator.js";
import { emptyQuery } from "./group.validator.js";
import { approveGroupPost } from "./group-moderation-approval.service.js";
export const groupModerationApprovalRouter=Router();
const params=z.strictObject({id,postId:id});
groupModerationApprovalRouter.post("/groups/:id/moderation/posts/:postId/approve",...communityWriteMiddleware("moderation","json"),async(req,res,next)=>{try{
  emptyQuery.parse(req.query);const p=params.parse(req.params);
  res.setHeader("Cache-Control","no-store");res.vary("Authorization");
  res.json(await approveGroupPost(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),req.body));
}catch(e){next(e);}});
groupModerationApprovalRouter.use(communityErrorHandler);
