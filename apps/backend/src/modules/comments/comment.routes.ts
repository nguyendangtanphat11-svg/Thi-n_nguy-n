// COMMUNITY CONNECT V1.2 — TASK 8.6.4 / 8.6.5 / 8.6.6 / 8.6.7
import { createCommunityRouter } from "../community/community-router.js";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { createRootCommentController } from "./comment-create.controller.js";
import { replyCommentController } from "./comment-reply.controller.js";
import { listPostCommentsController, listCommentRepliesController } from "./comment-list.controller.js";

import { updateOwnCommentController } from "./comment-update.controller.js";
import { deleteOwnCommentController } from "./comment-delete.controller.js";

export const commentRouter = createCommunityRouter(router => {
  router.post("/posts/:postId/comments", ...communityWriteMiddleware("commentWrite", "json"), createRootCommentController);
  router.post("/posts/:postId/comments/:commentId/replies", ...communityWriteMiddleware("commentWrite", "json"), replyCommentController);
  router.get("/posts/:postId/comments", ...communityReadMiddleware("read", "optional"), listPostCommentsController);
  router.get("/posts/:postId/comments/:commentId/replies", ...communityReadMiddleware("read", "optional"), listCommentRepliesController);
  router.patch("/posts/:postId/comments/:commentId", ...communityWriteMiddleware("commentWrite", "json"), updateOwnCommentController);
  router.delete("/posts/:postId/comments/:commentId", ...communityWriteMiddleware("commentWrite", "none"), deleteOwnCommentController);
});
