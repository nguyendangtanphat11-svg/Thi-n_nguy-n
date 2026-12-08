import { registerMessengerRoutes } from "../messenger/messenger.routes.js";
import { registerFriendshipRoutes } from "../friends/friendship.routes.js";
import { listCommunityPostLikes } from "../interactions/post-like-list.service.js";
import { registerProfileDetailsRoutes } from "../profiles/profile-details.routes.js";
import { manageComment } from "../comments/comment-management.service.js";
import { createCommunityRouter } from "./community-router.js";
import { communityReadMiddleware,communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema,communityPageQuerySchema,communityPostParamsSchema,communityUserParamsSchema } from "./community.validator.js";
import { likeCommunityPost,unlikeCommunityPost } from "../interactions/post-like.service.js";
import { saveCommunityPost,unsaveCommunityPost } from "../interactions/post-save.service.js";
import { shareCommunityPost } from "../interactions/post-share.service.js";
import { createCommunityRepost, updateCommunityRepost } from "../interactions/post-repost.service.js";
import { readInteractionState } from "../interactions/interaction-read.service.js";
import { readPublicFeed } from "../posts/post-public-read.service.js";
import { blockCommunityUser,unblockCommunityUser } from "../blocks/block.service.js";
import { changeFollow,readRelationships,readRelationshipState } from "../relationships/relationship.service.js";
import { listOwnPostComments } from "../comments/comment-list.service.js";
import { reportCommunityContent } from "../reports/report.service.js";
export const communitySocialRouter=createCommunityRouter(router=>{
 registerProfileDetailsRoutes(router);
 registerFriendshipRoutes(router);
 registerMessengerRoutes(router);
 router.get("/posts/:postId/likes",...communityReadMiddleware("read","required"),async(req,res,next)=>{try{const a=communityPostParamsSchema.parse(req.params);res.setHeader("Cache-Control","private, no-store");res.vary("Authorization");res.json(await listCommunityPostLikes(getCommunityActor(req),BigInt(a.postId),req.query));}catch(e){next(e);}});
 router.post("/posts/:postId/comments/:commentId/manage",...communityWriteMiddleware("postWrite","json"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);await manageComment(getCommunityActor(req),req.params.postId,req.params.commentId,req.body);res.sendStatus(204);}catch(e){next(e);}});
 for(const [path,add,remove] of [["likes",likeCommunityPost,unlikeCommunityPost],["saves",saveCommunityPost,unsaveCommunityPost]] as const){
  router.post(`/posts/:postId/${path}`, ...communityWriteMiddleware("interaction","none"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);await add(getCommunityActor(req),req.params);res.sendStatus(204);}catch(e){next(e);}});
  router.delete(`/posts/:postId/${path}`, ...communityWriteMiddleware("interaction","none"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);await remove(getCommunityActor(req),req.params);res.sendStatus(204);}catch(e){next(e);}});
 }
 router.post("/posts/:postId/shares",...communityWriteMiddleware("interaction","json"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);await shareCommunityPost(getCommunityActor(req),req.params,req.body);res.sendStatus(204);}catch(e){next(e);}});
 // SHARE.06: legacy /shares remains unchanged. Register the new route only on
 // explicit startup opt-in; the service independently rechecks its write gates.
 // Do not enable POST_SHARING_ENABLED before SHARE.09/10 readiness.
 if (process.env.POST_SHARING_ENABLED === "true") {
  router.patch("/me/posts/:postId/repost", ...communityWriteMiddleware("postWrite","json"), async(req,res,next)=>{
   try {communityEmptyBodySchema.parse(req.query);await updateCommunityRepost(getCommunityActor(req),req.params,req.body);res.sendStatus(204);}catch(e){next(e);}
  });
  router.post("/posts/:postId/reposts", ...communityWriteMiddleware("interaction","json"), async(req,res,next)=>{
   try {
    communityEmptyBodySchema.parse(req.query);
    const dto = await createCommunityRepost(getCommunityActor(req),req.params,req.body);
    res.status(200).json(dto);
   } catch(e) { next(e); }
  });
 }
 router.get("/posts/:postId/interactions",...communityReadMiddleware("read","required"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await readInteractionState(getCommunityActor(req),BigInt(communityPostParamsSchema.parse(req.params).postId)));}catch(e){next(e);}});
 router.get("/posts/:postId/me/comments",...communityReadMiddleware("read","required"),async(req,res,next)=>{try{res.json(await listOwnPostComments(getCommunityActor(req),BigInt(communityPostParamsSchema.parse(req.params).postId),req.query));}catch(e){next(e);}});
 router.get("/me/saved-posts",...communityReadMiddleware("read","required"),async(req,res,next)=>{try{res.json(await readPublicFeed(getCommunityActor(req),communityPageQuerySchema.parse(req.query),undefined,true));}catch(e){next(e);}});
 for(const kind of ["followers","following","blocks"] as const){router.get(`/me/${kind}`,...communityReadMiddleware("read","required"),async(req,res,next)=>{try{res.json(await readRelationships(getCommunityActor(req),req.query,kind));}catch(e){next(e);}});}
 router.get("/users/:userId/relationship",...communityReadMiddleware("read","required"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);res.json(await readRelationshipState(getCommunityActor(req),communityUserParamsSchema.parse(req.params).userId));}catch(e){next(e);}});
 router.post("/users/:userId/follow",...communityWriteMiddleware("relationship","none"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);await changeFollow(getCommunityActor(req),communityUserParamsSchema.parse(req.params).userId,true);res.sendStatus(204);}catch(e){next(e);}});
 router.delete("/users/:userId/follow",...communityWriteMiddleware("relationship","none"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);await changeFollow(getCommunityActor(req),communityUserParamsSchema.parse(req.params).userId,false);res.sendStatus(204);}catch(e){next(e);}});
 router.post("/users/:userId/block",...communityWriteMiddleware("relationship","none"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);await blockCommunityUser(getCommunityActor(req),communityUserParamsSchema.parse(req.params));res.sendStatus(204);}catch(e){next(e);}});
 router.delete("/users/:userId/block",...communityWriteMiddleware("relationship","none"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);await unblockCommunityUser(getCommunityActor(req),communityUserParamsSchema.parse(req.params));res.sendStatus(204);}catch(e){next(e);}});
 router.post("/reports",...communityWriteMiddleware("reportWrite","json"),async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);await reportCommunityContent(getCommunityActor(req),req.body);res.sendStatus(204);}catch(e){next(e);}});
});
