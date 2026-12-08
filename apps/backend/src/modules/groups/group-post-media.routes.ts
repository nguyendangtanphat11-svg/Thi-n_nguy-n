import { Router } from "express";
import { z } from "zod";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityReadMiddleware } from "../../middlewares/community-http.middleware.js";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { communityIdSchema } from "../community/community.validator.js";
import { sendCommunityVideo } from "../media/media-video-response.js";
import { readGroupPostMedia } from "./group-post-media.service.js";
import { emptyQuery } from "./group.validator.js";
export const groupPostMediaRouter=Router();
const params=z.strictObject({id:communityIdSchema,postId:communityIdSchema,mediaId:communityIdSchema});
const read=communityReadMiddleware("read");
groupPostMediaRouter.get("/groups/:id/posts/:postId/media/:mediaId/video",...read,async(req,res,next)=>{
  try { emptyQuery.parse(req.query); const p=params.parse(req.params);
    await sendCommunityVideo(req,res,async()=> (await readGroupPostMedia(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),BigInt(p.mediaId),true)).bytes);
  } catch(e){next(e);}
});
groupPostMediaRouter.get("/groups/:id/posts/:postId/media/:mediaId",...read,async(req,res,next)=>{
  try { emptyQuery.parse(req.query); const p=params.parse(req.params);
    const m=await readGroupPostMedia(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),BigInt(p.mediaId),false);
    res.json({mimeType:m.mimeType,imageBase64:m.bytes.toString("base64")});
  } catch(e){next(e);}
});
groupPostMediaRouter.use(communityErrorHandler);
