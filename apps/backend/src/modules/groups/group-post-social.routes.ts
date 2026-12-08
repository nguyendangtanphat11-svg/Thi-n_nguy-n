import { listGroupPostLikes } from "../interactions/post-like-list.service.js";
import { z } from "zod";
import { createCommunityRouter } from "../community/community-router.js";
import { communityIdSchema as id } from "../community/community.validator.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { groupPostSocialService as s } from "./group-post-social.service.js";
const p=z.strictObject({id,postId:id});
const c=p.extend({commentId:id});
const empty=z.strictObject({});
const read=communityReadMiddleware("read");
const write=communityWriteMiddleware("commentWrite","json");
const remove=communityWriteMiddleware("commentWrite","none");
const edge=communityWriteMiddleware("interaction","none");
const base="/groups/:id/posts/:postId";
export const groupPostSocialRouter=createCommunityRouter(r=>{
 r.get(base+"/likes",...communityReadMiddleware("read","required"),async(req,res,next)=>{try{const a=p.parse(req.params);res.setHeader("Cache-Control","private, no-store");res.vary("Authorization");res.json(await listGroupPostLikes(getCommunityActor(req),BigInt(a.id),BigInt(a.postId),req.query));}catch(e){next(e);}});
 r.get(base+"/comments",...read,async(req,res,next)=>{try{const a=p.parse(req.params);res.setHeader("Cache-Control","private, no-store");res.vary("Authorization");res.json(await s.list(getCommunityActor(req),BigInt(a.id),BigInt(a.postId),null,req.query));}catch(e){next(e);}});
 r.get(base+"/comments/:commentId/replies",...read,async(req,res,next)=>{try{const a=c.parse(req.params);res.setHeader("Cache-Control","private, no-store");res.vary("Authorization");res.json(await s.list(getCommunityActor(req),BigInt(a.id),BigInt(a.postId),BigInt(a.commentId),req.query));}catch(e){next(e);}});
 r.post(base+"/comments",...write,async(req,res,next)=>{try{empty.parse(req.query);const a=p.parse(req.params);res.status(201).json(await s.create(getCommunityActor(req),BigInt(a.id),BigInt(a.postId),req.body));}catch(e){next(e);}});
 r.patch(base+"/comments/:commentId",...write,async(req,res,next)=>{try{empty.parse(req.query);const a=c.parse(req.params);res.json(await s.edit(getCommunityActor(req),BigInt(a.id),BigInt(a.postId),BigInt(a.commentId),req.body));}catch(e){next(e);}});
 r.delete(base+"/comments/:commentId",...remove,async(req,res,next)=>{try{empty.parse(req.query);const a=c.parse(req.params);await s.remove(getCommunityActor(req),BigInt(a.id),BigInt(a.postId),BigInt(a.commentId));res.status(204).end();}catch(e){next(e);}});
 for(const kind of ["like","save"] as const){
  r.put(base+"/"+kind,...edge,async(req,res,next)=>{try{empty.parse(req.query);const a=p.parse(req.params);await s.edge(getCommunityActor(req),BigInt(a.id),BigInt(a.postId),kind,true);res.status(204).end();}catch(e){next(e);}});
  r.delete(base+"/"+kind,...edge,async(req,res,next)=>{try{empty.parse(req.query);const a=p.parse(req.params);await s.edge(getCommunityActor(req),BigInt(a.id),BigInt(a.postId),kind,false);res.status(204).end();}catch(e){next(e);}});
 }
 r.get(base+"/interactions",...read,async(req,res,next)=>{try{empty.parse(req.query);const a=p.parse(req.params);res.json(await s.summary(getCommunityActor(req),BigInt(a.id),BigInt(a.postId)));}catch(e){next(e);}});
});
