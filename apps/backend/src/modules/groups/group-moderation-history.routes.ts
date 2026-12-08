import { Router } from "express";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityReadMiddleware } from "../../middlewares/community-http.middleware.js";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { groupParams } from "./group.validator.js";
import { groupModerationHistoryService } from "./group-moderation-history.service.js";

export const groupModerationHistoryRouter = Router();
groupModerationHistoryRouter.get("/groups/:id/moderation/history", ...communityReadMiddleware("read"), async (req,res,next) => {
  try {
    const { id } = groupParams.parse(req.params);
    res.setHeader("Cache-Control", "no-store");
    res.vary("Authorization");
    res.json(await groupModerationHistoryService.list(getCommunityActor(req), BigInt(id), req.query));
  } catch (error) { next(error); }
});
groupModerationHistoryRouter.use(communityErrorHandler);
