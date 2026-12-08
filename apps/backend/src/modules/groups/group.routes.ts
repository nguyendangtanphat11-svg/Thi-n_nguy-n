import { Router } from "express";
import { groupMediaRouter } from "./group-media.routes.js";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { groupService as s } from "./group.service.js";
import * as v from "./group.validator.js";
export const groupRouter=Router();
const read=communityReadMiddleware("read");
const json=communityWriteMiddleware("postWrite","json");
const none=communityWriteMiddleware("postWrite","none");
groupRouter.get("/groups/categories",...read,async(req,res)=>{v.emptyQuery.parse(req.query);res.json(await s.categories(getCommunityActor(req)));});
groupRouter.get("/groups",...read,async(req,res)=>{const q=v.listQuery.parse(req.query);res.json(await s.list(getCommunityActor(req),q.limit,q.cursor,false));});
groupRouter.get("/me/groups",...read,async(req,res)=>{const q=v.listQuery.parse(req.query);res.json(await s.list(getCommunityActor(req),q.limit,q.cursor,true));});
groupRouter.post("/groups",...json,async(req,res)=>{v.emptyQuery.parse(req.query);res.status(201).json(await s.create(getCommunityActor(req),v.createGroup.parse(req.body)));});
groupRouter.get("/groups/:id",...read,async(req,res)=>{v.emptyQuery.parse(req.query);res.json(await s.detail(getCommunityActor(req),BigInt(v.groupParams.parse(req.params).id)));});
groupRouter.patch("/groups/:id",...json,async(req,res)=>{v.emptyQuery.parse(req.query);res.json(await s.update(getCommunityActor(req),BigInt(v.groupParams.parse(req.params).id),v.updateGroup.parse(req.body)));});
groupRouter.patch("/groups/:id/settings",...json,async(req,res)=>{v.emptyQuery.parse(req.query);res.json(await s.settings(getCommunityActor(req),BigInt(v.groupParams.parse(req.params).id),v.updateSettings.parse(req.body)));});

// QA-GROUP-002

groupRouter.delete(
  "/groups/:id",
  ...none,
  async(req,res)=>{

    v.emptyQuery.parse(req.query);

    const gid=BigInt(
      v.groupParams.parse(req.params).id
    );

    await s.removePermanently(
      getCommunityActor(req),
      gid
    );

    res.status(204).end();

  }
);

groupRouter.post("/groups/:id/archive",...none,async(req,res)=>{v.emptyQuery.parse(req.query);await s.archive(getCommunityActor(req),BigInt(v.groupParams.parse(req.params).id));res.status(204).end();});
groupRouter.get("/groups/:id/rules",...read,async(req,res)=>{v.emptyQuery.parse(req.query);res.json(await s.rules(getCommunityActor(req),BigInt(v.groupParams.parse(req.params).id)));});
groupRouter.post("/groups/:id/rules",...json,async(req,res)=>{v.emptyQuery.parse(req.query);res.status(201).json(await s.addRule(getCommunityActor(req),BigInt(v.groupParams.parse(req.params).id),v.createRule.parse(req.body)));});
groupRouter.patch("/groups/:id/rules/:ruleId",...json,async(req,res)=>{v.emptyQuery.parse(req.query);const p=v.ruleParams.parse(req.params);res.json(await s.editRule(getCommunityActor(req),BigInt(p.id),BigInt(p.ruleId),v.updateRule.parse(req.body)));});
groupRouter.delete("/groups/:id/rules/:ruleId",...none,async(req,res)=>{v.emptyQuery.parse(req.query);const p=v.ruleParams.parse(req.params);await s.deleteRule(getCommunityActor(req),BigInt(p.id),BigInt(p.ruleId));res.status(204).end();});
groupRouter.use(groupMediaRouter);
groupRouter.use(communityErrorHandler);
