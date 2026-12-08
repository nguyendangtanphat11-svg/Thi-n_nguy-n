import { Router } from "express";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { groupMediaParamsSchema, groupMediaReadParamsSchema, groupMediaPatchSchema, groupMediaEmptyQuerySchema } from "./group-media.validator.js";
import { updateGroupMedia, readGroupMedia } from "./group-media.service.js";

export const groupMediaRouter = Router();
const read = communityReadMiddleware("read");
const write = communityWriteMiddleware("postWrite", "json");

groupMediaRouter.patch("/groups/:id/media/:slot", ...write, async (req, res) => {
  groupMediaEmptyQuerySchema.parse(req.query);
  const p = groupMediaParamsSchema.parse(req.params);
  const body = groupMediaPatchSchema.parse(req.body);
  res.setHeader("Cache-Control", "private, no-store");
  res.vary("Authorization");
  res.json(await updateGroupMedia(getCommunityActor(req), BigInt(p.id), p.slot, body.mediaId === null ? null : BigInt(body.mediaId)));
});

groupMediaRouter.get("/groups/:id/media/:slot/:mediaId", ...read, async (req, res) => {
  groupMediaEmptyQuerySchema.parse(req.query);
  const p = groupMediaReadParamsSchema.parse(req.params);
  res.setHeader("Cache-Control", "private, no-store");
  res.vary("Authorization");
  res.json(await readGroupMedia(getCommunityActor(req), BigInt(p.id), p.slot, BigInt(p.mediaId)));
});

groupMediaRouter.use(communityErrorHandler);
