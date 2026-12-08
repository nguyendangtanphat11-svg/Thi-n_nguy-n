import { groupRestrictionsService } from "./group-restrictions.service.js";
import { groupPostControlsService } from "./group-post-controls.service.js";
import { Router } from "express";
import { z } from "zod";
import { getCommunityActor } from "../../middlewares/authentication.middleware.js";
import { communityReadMiddleware, communityWriteMiddleware } from "../../middlewares/community-http.middleware.js";
import { communityErrorHandler } from "../../middlewares/community-error-handler.js";
import { communityIdSchema as id } from "../community/community.validator.js";
import { groupParams, emptyQuery } from "./group.validator.js";
import { groupRoleService } from "./group-role.service.js";
import { groupPermissionsService } from "./group-permissions.service.js";
import { configurableRoles, groupPermissionCodes, permissionDecisions } from "./group-permissions.policy.js";
import { groupReportService } from "./group-report.service.js";
import { groupAdminDashboardService } from "./group-admin-dashboard.service.js";
import { groupAdvancedSettingsService } from "./group-settings.service.js";
export const groupRoleRouter = Router();
const json=communityWriteMiddleware("relationship","json");
const memberParams=z.strictObject({id,memberId:id});
const assignBody=z.strictObject({role:z.enum(["ADMIN","MODERATOR","MEMBER"])});
const transferBody=z.strictObject({memberId:id,confirm:z.literal(true)});
groupRoleRouter.patch("/groups/:id/members/:memberId/role",...json,async(req,res)=>{
  emptyQuery.parse(req.query);
  const p=memberParams.parse(req.params);
  res.json(await groupRoleService.assign(getCommunityActor(req),BigInt(p.id),BigInt(p.memberId),assignBody.parse(req.body).role));
});
groupRoleRouter.post("/groups/:id/transfer-ownership",...json,async(req,res)=>{
  emptyQuery.parse(req.query);
  const p=groupParams.parse(req.params);const b=transferBody.parse(req.body);
  res.json(await groupRoleService.transfer(getCommunityActor(req),BigInt(p.id),BigInt(b.memberId)));
});
const matrixBody=z.strictObject({revision:z.string().regex(/^[a-f0-9]{64}$/),changes:z.array(z.strictObject({role:z.enum(configurableRoles),permission:z.enum(groupPermissionCodes),decision:z.enum(permissionDecisions)})).min(1).max(51)});
groupRoleRouter.get("/groups/:id/role-permissions",...communityReadMiddleware("read"),async(req,res)=>{
  emptyQuery.parse(req.query);const p=groupParams.parse(req.params);
  res.json(await groupPermissionsService.read(getCommunityActor(req),BigInt(p.id)));
});
groupRoleRouter.patch("/groups/:id/role-permissions",...json,async(req,res)=>{
  emptyQuery.parse(req.query);const p=groupParams.parse(req.params);const body=matrixBody.parse(req.body);
  res.json(await groupPermissionsService.update(getCommunityActor(req),BigInt(p.id),body.revision,body.changes));
});
groupRoleRouter.get("/groups/:id/admin-dashboard",...communityReadMiddleware("read"),async(req,res)=>{
 emptyQuery.parse(req.query);const p=groupParams.parse(req.params);res.json(await groupAdminDashboardService.read(getCommunityActor(req),BigInt(p.id)));
});
const reportPostParams=z.strictObject({id,postId:id});
const reportCommentParams=reportPostParams.extend({commentId:id});
const reportParams=z.strictObject({id,reportId:id});
groupRoleRouter.post("/groups/:id/posts/:postId/reports",...communityWriteMiddleware("reportWrite","json"),async(req,res)=>{emptyQuery.parse(req.query);const p=reportPostParams.parse(req.params);res.status(201).json(await groupReportService.create(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),null,req.body));});
groupRoleRouter.post("/groups/:id/posts/:postId/comments/:commentId/reports",...communityWriteMiddleware("reportWrite","json"),async(req,res)=>{emptyQuery.parse(req.query);const p=reportCommentParams.parse(req.params);res.status(201).json(await groupReportService.create(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),BigInt(p.commentId),req.body));});
groupRoleRouter.get("/groups/:id/reports",...communityReadMiddleware("read"),async(req,res)=>{const p=groupParams.parse(req.params);res.setHeader("Cache-Control","private, no-store");res.vary("Authorization");res.json(await groupReportService.list(getCommunityActor(req),BigInt(p.id),req.query));});
groupRoleRouter.patch("/groups/:id/reports/:reportId",...communityWriteMiddleware("moderation","json"),async(req,res)=>{emptyQuery.parse(req.query);const p=reportParams.parse(req.params);res.json(await groupReportService.decide(getCommunityActor(req),BigInt(p.id),BigInt(p.reportId),req.body));});
groupRoleRouter.get("/groups/:id/advanced-settings",...communityReadMiddleware("read"),async(req,res)=>{emptyQuery.parse(req.query);const p=groupParams.parse(req.params);res.setHeader("Cache-Control","private, no-store");res.vary("Authorization");res.json(await groupAdvancedSettingsService.read(getCommunityActor(req),BigInt(p.id)));});
groupRoleRouter.patch("/groups/:id/advanced-settings",...json,async(req,res)=>{emptyQuery.parse(req.query);const p=groupParams.parse(req.params);res.json(await groupAdvancedSettingsService.update(getCommunityActor(req),BigInt(p.id),req.body));});
groupRoleRouter.get("/groups/:id/featured-posts",...communityReadMiddleware("read"),async(req,res)=>{emptyQuery.parse(req.query);const p=groupParams.parse(req.params);res.setHeader("Cache-Control","private, no-store");res.vary("Authorization");res.json(await groupPostControlsService.list(getCommunityActor(req),BigInt(p.id)));});
groupRoleRouter.patch("/groups/:id/posts/:postId/controls",...communityWriteMiddleware("moderation","json"),async(req,res)=>{emptyQuery.parse(req.query);const p=reportPostParams.parse(req.params);res.json(await groupPostControlsService.update(getCommunityActor(req),BigInt(p.id),BigInt(p.postId),req.body));});
const restrictionParams=memberParams.extend({restrictionId:id});
groupRoleRouter.get("/groups/:id/members/:memberId/restrictions",...communityReadMiddleware("read"),async(req,res)=>{const p=memberParams.parse(req.params);res.setHeader("Cache-Control","private, no-store");res.vary("Authorization");res.json(await groupRestrictionsService.list(getCommunityActor(req),BigInt(p.id),BigInt(p.memberId),req.query));});
groupRoleRouter.post("/groups/:id/members/:memberId/restrictions",...communityWriteMiddleware("moderation","json"),async(req,res)=>{emptyQuery.parse(req.query);const p=memberParams.parse(req.params);res.status(201).json(await groupRestrictionsService.create(getCommunityActor(req),BigInt(p.id),BigInt(p.memberId),req.body));});
groupRoleRouter.patch("/groups/:id/members/:memberId/restrictions/:restrictionId",...communityWriteMiddleware("moderation","json"),async(req,res)=>{emptyQuery.parse(req.query);const p=restrictionParams.parse(req.params);res.json(await groupRestrictionsService.revoke(getCommunityActor(req),BigInt(p.id),BigInt(p.memberId),BigInt(p.restrictionId),req.body));});
groupRoleRouter.use(communityErrorHandler);
