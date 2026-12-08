import { Router, type Request } from "express";
import { getAuthenticatedPrincipal } from "../../middlewares/authentication.middleware.js";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { notificationService as service, notificationId, noQuery } from "./notification.service.js";

export const notificationRouter=Router();

// PROD-02.10A
const noStoreNotification:
  import("express").RequestHandler =
  (_req, res, next) => {

    res.setHeader(
      "Cache-Control",
      "private, no-store"
    );

    res.vary("Authorization");

    next();
  };
const owner=(req:Request)=>notificationId(String(getAuthenticatedPrincipal(req).user.id));
notificationRouter.get("/me/notifications",noStoreNotification,...communityReadMiddleware("read"),async(req,res)=>{
  res.json(await service.list(owner(req),req.query));
});
notificationRouter.get("/me/notifications/unread-count",noStoreNotification,...communityReadMiddleware("read"),async(req,res)=>{
  noQuery(req.query);res.json(await service.unreadCount(owner(req)));
});
notificationRouter.patch("/me/notifications/read-all",noStoreNotification,...communityWriteMiddleware("interaction","none"),async(req,res)=>{
  noQuery(req.query);res.json(await service.readAll(owner(req)));
});
notificationRouter.patch("/me/notifications/:id/read",noStoreNotification,...communityWriteMiddleware("interaction","none"),async(req,res)=>{
  noQuery(req.query);await service.read(owner(req),notificationId(req.params.id));res.status(204).end();
});
notificationRouter.get("/me/notification-settings",noStoreNotification,...communityReadMiddleware("read"),async(req,res)=>{
  noQuery(req.query);res.json(await service.settings(owner(req)));
});
notificationRouter.patch("/me/notification-settings",noStoreNotification,...communityWriteMiddleware("interaction","json"),async(req,res)=>{
  noQuery(req.query);res.json(await service.updateSettings(owner(req),req.body));
});
notificationRouter.use(communityErrorHandler);
