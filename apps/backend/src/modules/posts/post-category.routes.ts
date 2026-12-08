// COMMUNITY CONNECT V1.2 — TASK 8.5.1
import { createCommunityRouter } from "../community/community-router.js";
import { communityReadMiddleware } from "../../middlewares/community-http.middleware.js";
import { listPostCategoriesController } from "./post-category.controller.js";

export const postCategoryRouter = createCommunityRouter(router => {
  router.get(
    "/post-categories",
    ...communityReadMiddleware("read", "optional"),
    listPostCategoriesController,
  );
});
