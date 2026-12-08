import type { RequestHandler } from "express";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { CommunityError } from "../../errors/community.error.js";
import { communityIdSchema } from "../community/community.validator.js";
import { requireModerationServiceAuthorization } from "./moderation.authorization.js";
import { withModerationRead } from "./moderation.repository.js";
export const moderationQueueController:RequestHandler=async(req,res,next)=>{
  try {
    const actor=getCommunityActor(req),id=requireModerationServiceAuthorization(actor);
    if(process.env.MODERATION_REVIEW_ENABLED!=="true" || (process.env.NODE_ENV!=="development"&&process.env.NODE_ENV!=="test")) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    if(Object.keys(req.query).some(k=>k!=="cursor")) throw new CommunityError("INVALID_REQUEST_BODY");
    const parsed=communityIdSchema.safeParse(req.query.cursor);
    if(req.query.cursor!==undefined&&!parsed.success) throw new CommunityError("INVALID_REQUEST_BODY");
    res.status(200).json(await withModerationRead(actor,repo=>repo.listPendingPosts(id,parsed.success?BigInt(parsed.data):null)));
  }catch(e){next(e);}
};
