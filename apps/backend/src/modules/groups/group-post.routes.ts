import { z } from "zod";
import { createCommunityRouter, communityAbsentBodySchema } from "../community/community-router.js";
import { communityIdSchema } from "../community/community.validator.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { groupModerationService } from "./group-moderation.service.js";
import { communityPageQuerySchema } from "../community/community.validator.js";
import { groupPostService as s } from "./group-post.service.js";

const group = z.strictObject({ id: communityIdSchema });
const post = group.extend({ postId: communityIdSchema });
const empty = z.strictObject({});
const read = communityReadMiddleware("read", "required");
const json = communityWriteMiddleware("postWrite", "json");
const none = communityWriteMiddleware("postWrite", "none");

export const groupPostRouter = createCommunityRouter(r => {
  r.get("/groups/:id/posts", ...read, async (req,res,next) => {
    try {
      communityAbsentBodySchema.parse(req.body);
      const p = group.parse(req.params);
      res.setHeader("Cache-Control", "private, no-store"); res.vary("Authorization");
      res.json(await s.list(getCommunityActor(req), p.id, req.query));
    } catch (e) { next(e); }
  });
  r.post("/groups/:id/posts", ...json, async (req,res,next) => {
    try {
      empty.parse(req.query);
      const p = group.parse(req.params);
      res.status(201).json(await s.create(getCommunityActor(req), p.id, req.body));
    } catch (e) { next(e); }
  });
  r.get("/groups/:id/posts/:postId", ...read, async (req,res,next) => {
    try {
      empty.parse(req.query); communityAbsentBodySchema.parse(req.body);
      const p = post.parse(req.params);
      res.setHeader("Cache-Control", "private, no-store"); res.vary("Authorization");
      res.json(await s.detail(getCommunityActor(req), p.id, p.postId));
    } catch (e) { next(e); }
  });
  r.patch("/groups/:id/posts/:postId", ...json, async (req,res,next) => {
    try {
      empty.parse(req.query);
      const p = post.parse(req.params);
      res.json(await s.update(getCommunityActor(req), p.id, p.postId, req.body));
    } catch (e) { next(e); }
  });
  r.delete("/groups/:id/posts/:postId", ...none, async (req,res,next) => {
    try {
      empty.parse(req.query); communityAbsentBodySchema.parse(req.body);
      const p = post.parse(req.params);
      await s.remove(getCommunityActor(req), p.id, p.postId);
      res.status(204).end();
    } catch (e) { next(e); }
  });
  r.get("/groups/:id/me/posts", ...read, async (req,res,next) => {
    try {
      communityAbsentBodySchema.parse(req.body);
      const p = group.parse(req.params);
      res.setHeader("Cache-Control", "private, no-store"); res.vary("Authorization");
      res.json(await s.mine(getCommunityActor(req), p.id, req.query));
    } catch (e) { next(e); }
  });
  r.get("/groups/:id/moderation/posts/pending", ...read, async (req,res,next) => {
    try {
      communityAbsentBodySchema.parse(req.body);
      const p = group.parse(req.params);
      communityPageQuerySchema.parse(req.query);
      res.json(await groupModerationService.list(getCommunityActor(req), p.id, { ...req.query, status: "PENDING" }));
    } catch (e) { next(e); }
  });
});
