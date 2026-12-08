import { sendCommunityVideo } from "../media/media-video-response.js";
import { parsePostListQuery } from "./post.validator.js";
import { communityAbsentBodySchema } from "../community/community-router.js";
import { readFollowingFeed, readMemberTimeline, readOwnGalleryPosts, readPublicPostVideo } from "./post-public-read.service.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityIdSchema, communityEmptyBodySchema } from "../community/community.validator.js";
// COMMUNITY CONNECT V1.2 — TASK 8.5.4 / 8.5.6 / 8.5.7 / 8.5.8 / 8.5.9 / 8.5.10
import { publicPostImageController } from "./post-public-image.controller.js";
import { createCommunityRouter } from "../community/community-router.js";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { createPostController } from "./post-create.controller.js";
import { getOwnPostDetailController, getPublicPostDetailController } from "./post-detail.controller.js";

import { updateOwnPostController } from "./post-update.controller.js";
import { deleteOwnPostController } from "./post-delete.controller.js";
import { getCommunityNewsFeedController } from "./post-feed.controller.js";

import { listOwnPostsController } from "./post-personal.controller.js";

export const postRouter = createCommunityRouter(router => {
  router.post("/posts", ...communityWriteMiddleware("postWrite", "json"), createPostController);
  router.get("/users/:userId/posts", ...communityReadMiddleware("read", "required"), async (req,res,next) => {
    try {
      res.setHeader("Cache-Control", "no-store"); res.vary("Authorization");
      communityAbsentBodySchema.parse(req.body);
      const userId = BigInt(communityIdSchema.parse(req.params.userId));
      res.json(await readMemberTimeline(getCommunityActor(req), userId, parsePostListQuery(req.query)));
    } catch (error) { next(error); }
  });
  router.get("/posts", ...communityReadMiddleware("read", "optional"), getCommunityNewsFeedController);
  router.get("/posts/:postId/media/:mediaId/video", ...communityReadMiddleware("read", "optional"), async(req,res,next)=>{try{communityEmptyBodySchema.parse(req.query);const postId=BigInt(communityIdSchema.parse(req.params.postId)),mediaId=BigInt(communityIdSchema.parse(req.params.mediaId));await sendCommunityVideo(req,res,()=>readPublicPostVideo(getCommunityActor(req),postId,mediaId));}catch(e){next(e);}});
  router.get("/posts/:postId/media/:mediaId", ...communityReadMiddleware("read", "optional"), publicPostImageController);
  router.get("/posts/:postId", ...communityReadMiddleware("read", "optional"), getPublicPostDetailController);
  router.get("/me/feed/following", ...communityReadMiddleware("read", "required"), async (req,res,next) => {
    try {
      res.setHeader("Cache-Control", "no-store"); res.vary("Authorization");
      communityEmptyBodySchema.parse(req.params);
      communityAbsentBodySchema.parse(req.body);
      res.json(await readFollowingFeed(getCommunityActor(req), parsePostListQuery(req.query)));
    } catch (error) { next(error); }
  });
  router.get("/me/gallery/posts", ...communityReadMiddleware("read", "required"), async (req,res,next) => {
    try {
      res.setHeader("Cache-Control", "no-store"); res.vary("Authorization");
      communityEmptyBodySchema.parse(req.params);
      communityAbsentBodySchema.parse(req.body);
      res.json(await readOwnGalleryPosts(getCommunityActor(req), parsePostListQuery(req.query)));
    } catch (error) { next(error); }
  });
  router.get("/me/posts", ...communityReadMiddleware("read", "required"), listOwnPostsController);
  router.get("/me/posts/:postId", ...communityReadMiddleware("read", "required"), getOwnPostDetailController);
  router.patch("/me/posts/:postId", ...communityWriteMiddleware("postWrite", "json"), updateOwnPostController);
  router.delete("/me/posts/:postId", ...communityWriteMiddleware("postWrite", "none"), deleteOwnPostController);
});
