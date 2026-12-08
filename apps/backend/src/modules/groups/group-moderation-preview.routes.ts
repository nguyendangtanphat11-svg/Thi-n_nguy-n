import { Router } from "express";
import { z } from "zod";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityReadMiddleware } from "../../middlewares/community-http.middleware.js";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { communityIdSchema as id } from "../community/community.validator.js";
import { sendCommunityVideo } from "../media/media-video-response.js";
import { emptyQuery } from "./group.validator.js";
import { previewGroupPost,readGroupReviewMedia } from "./group-moderation-preview.service.js";
export const groupModerationPreviewRouter=Router();
const read=communityReadMiddleware("read");
const post=z.strictObject({id,postId:id});
const media=post.extend({mediaId:id});
const base="/groups/:id/moderation/posts/:postId/preview";
groupModerationPreviewRouter.get(base,...read,async(req,res,next)=>{try{
 emptyQuery.parse(req.query);const p=post.parse(req.params);res.setHeader("Cache-Control","no-store");res.vary("Authorization");
 res.json(await previewGroupPost(getCommunityActor(req),BigInt(p.id),BigInt(p.postId)));
}catch(e){next(e);}});
groupModerationPreviewRouter.get(base+"/media/:mediaId/video",...read,async(req,res,next)=>{try{
 emptyQuery.parse(req.query);const p=media.parse(req.params);res.setHeader("Cache-Control","no-store");res.vary("Authorization");
 await sendCommunityVideo(req,res,async()=> (await readGroupReviewMedia(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),BigInt(p.mediaId),true)).bytes);
}catch(e){next(e);}});
groupModerationPreviewRouter.get(base+"/media/:mediaId",...read,async(req,res,next)=>{try{
 emptyQuery.parse(req.query);const p=media.parse(req.params);res.setHeader("Cache-Control","no-store");res.vary("Authorization");
 const m=await readGroupReviewMedia(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),BigInt(p.mediaId),false);res.json({mimeType:m.mimeType,imageBase64:m.bytes.toString("base64")});
}catch(e){next(e);}});
groupModerationPreviewRouter.use(communityErrorHandler);
