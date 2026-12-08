import { Router } from "express";
import { z } from "zod";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { communityIdSchema as id } from "../community/community.validator.js";
import { emptyQuery } from "./group.validator.js";
import { groupCommentModerationService as s } from "./group-comment-moderation.service.js";
export const groupCommentModerationRouter=Router();
const params=z.strictObject({id,postId:id});
const target=z.strictObject({id,postId:id,commentId:id});
groupCommentModerationRouter.get("/groups/:id/moderation/posts/:postId/comments",...communityReadMiddleware("read"),async(req,res,next)=>{try{
  const p=params.parse(req.params);res.setHeader("Cache-Control","no-store");res.vary("Authorization");res.json(await s.list(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),req.query));
}catch(e){next(e);}});
groupCommentModerationRouter.patch("/groups/:id/moderation/posts/:postId/comments/:commentId",...communityWriteMiddleware("moderation","json"),async(req,res,next)=>{try{
  emptyQuery.parse(req.query);const p=target.parse(req.params);res.setHeader("Cache-Control","no-store");res.vary("Authorization");res.json(await s.decide(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),BigInt(p.commentId),req.body));
}catch(e){next(e);}});
groupCommentModerationRouter.use(communityErrorHandler);
