// COMMUNITY CONNECT V1.2 — TASK 8.4.6 / 8.4.9
import type { RequestHandler } from "express";
import { createCommunityRouter } from "../community/community-router.js";
import { requireAuthentication } from "../../middlewares/authentication.middleware.js";
import { communityRateLimits } from "../../middlewares/community-rate-limit.middleware.js";
import { uploadMediaController } from "./media-upload.controller.js";

const uploadBoundary: RequestHandler = (_req, res, next): void => {
  res.setHeader("Cache-Control", "no-store");
  res.vary("Authorization");
  // No keep-alive for this restricted upload endpoint: reject incomplete bodies
  // without reusing a connection containing unread bytes.
  res.setHeader("Connection", "close");
  next();
};
export const mediaUploadRouter = createCommunityRouter(router => {
  router.post("/media/upload/:purpose", uploadBoundary,
    communityRateLimits.mediaUpload.ip, requireAuthentication,
    communityRateLimits.mediaUpload.account, uploadMediaController);
});
