import { createCommunityRouter, communityAbsentBodySchema } from "../community/community-router.js";
import { communityReadMiddleware } from "../../middlewares/community-http.middleware.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityEmptyBodySchema } from "../community/community.validator.js";
import { discoverGroups } from "./group-discovery.service.js";

export const groupDiscoveryRouter = createCommunityRouter(router => {
  const read = communityReadMiddleware("search", "required");
  for (const [path, mode] of [["/groups/search", "PUBLIC"], ["/groups/discover", "PUBLIC"], ["/groups/recommendations", "RECOMMENDED"], ["/me/groups/discovery", "MINE"]] as const) {
    router.get(path, ...read, async (req, res, next) => {
      try {
        communityEmptyBodySchema.parse(req.params);
        communityAbsentBodySchema.parse(req.body);
        res.setHeader("Cache-Control", "no-store"); res.vary("Authorization");
        res.json(await discoverGroups(getCommunityActor(req), req.query, mode));
      } catch (error) { next(error); }
    });
  }
});
