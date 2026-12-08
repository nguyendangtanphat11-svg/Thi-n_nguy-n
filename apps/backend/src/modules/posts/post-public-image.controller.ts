import type { RequestHandler } from "express";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { CommunityError } from "../../errors/community.error.js";
import { communityIdSchema } from "../community/community.validator.js";
import { readPublicPostImage } from "./post-public-read.service.js";
export const publicPostImageController:RequestHandler=async(req,res,next)=>{
  try{
    const post=communityIdSchema.safeParse(req.params.postId),media=communityIdSchema.safeParse(req.params.mediaId);
    if(!post.success||!media.success||Object.keys(req.query).length) throw new CommunityError("NOT_FOUND");
    res.status(200).json(await readPublicPostImage(getCommunityActor(req),BigInt(post.data),BigInt(media.data)));
  }catch(e){next(e);}
};
