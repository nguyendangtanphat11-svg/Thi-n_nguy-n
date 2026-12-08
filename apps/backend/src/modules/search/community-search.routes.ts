import { communityReadMiddleware } from "../../middlewares/community-http.middleware.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { createCommunityRouter } from "../community/community-router.js";
import { searchCommunity } from "./community-search.service.js";

export const communitySearchRouter = createCommunityRouter(router => {
  router.get("/search", ...communityReadMiddleware("search", "optional"), async (req, res, next) => {
    try { res.json(await searchCommunity(getCommunityActor(req), req.query)); }
    catch (error) { next(error); }
  });
});
