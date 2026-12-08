import { z } from "zod";
import { createCommunityRouter, communityAbsentBodySchema } from "../community/community-router.js";
import { communityReadMiddleware } from "../../middlewares/community-http.middleware.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityIdSchema } from "../community/community.validator.js";
import { groupModerationService as s } from "./group-moderation.service.js";
const group = z.strictObject({id: communityIdSchema});
const post = group.extend({postId: communityIdSchema});
const read = communityReadMiddleware("read", "required");
export const groupModerationQueueRouter = createCommunityRouter(r => {
  r.get("/groups/:id/moderation/posts", ...read, async (req,res,next) => {
    try {
      communityAbsentBodySchema.parse(req.body);
      const p = group.parse(req.params);
      res.setHeader("Cache-Control", "no-store"); res.vary("Authorization");
      res.json(await s.list(getCommunityActor(req),p.id,req.query));
    } catch (e) { next(e); }
  });
  r.get("/groups/:id/moderation/posts/:postId", ...read, async (req,res,next) => {
    try {
      communityAbsentBodySchema.parse(req.body); z.strictObject({}).parse(req.query);
      const p = post.parse(req.params);
      res.setHeader("Cache-Control", "no-store"); res.vary("Authorization");
      res.json(await s.detail(getCommunityActor(req),p.id,p.postId));
    } catch (e) { next(e); }
  });
});
