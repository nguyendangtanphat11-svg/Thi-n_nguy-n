import { createHash } from "node:crypto";
import { z } from "zod";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { groupAccess,groupSession,requireGroupActor } from "./group.authorization.js";
import { audiences,type AdvancedSettings } from "./group-settings.policy.js";
import { groupAdvancedSettingsEnabled,readAdvancedSettings,writeAdvancedSettings } from "./group-settings.repository.js";
const settingsSchema=z.strictObject({postAudience:z.enum(audiences),commentAudience:z.enum(audiences),inviteAudience:z.enum(audiences),allowContentReports:z.boolean()});
const patchSchema=z.strictObject({revision:z.string().regex(/^[a-f0-9]{64}$/),settings:settingsSchema});
function enabled(){if(!groupAdvancedSettingsEnabled()||process.env.GROUP_MANAGEMENT_ENABLED!=="true"||!(
      ["development", "test"].includes(process.env.NODE_ENV ?? "") ||
      (
        process.env.NODE_ENV === "production" &&
        process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
        process.env.PROD_GROUP_ADMIN_ENABLED === "true"
      )
    ))throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");}
function snapshot(gid:bigint,settings:AdvancedSettings){return {groupId:String(gid),revision:createHash("sha256").update(JSON.stringify([String(gid),settings.postAudience,settings.commentAudience,settings.inviteAudience,settings.allowContentReports])).digest("hex"),settings};}
async function authorize(tx:Prisma.TransactionClient,gid:bigint,uid:bigint){const a=await groupAccess(tx,gid,uid);if(!a.permissions.SETTINGS_MANAGE)throw new CommunityError("FORBIDDEN");}
function run<T>(actor:CommunityActor,gid:bigint,work:(tx:Prisma.TransactionClient,uid:bigint)=>Promise<T>){enabled();requireGroupActor(actor);return getPrismaClient().$transaction(async tx=>{const uid=await groupSession(tx,actor);await authorize(tx,gid,uid);const result=await work(tx,uid);enabled();await groupSession(tx,actor);await authorize(tx,gid,uid);return result;},{isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"});}
export const groupAdvancedSettingsService={
 read(actor:CommunityActor,gid:bigint){return run(actor,gid,async tx=>snapshot(gid,await readAdvancedSettings(tx,gid)));},
 update(actor:CommunityActor,gid:bigint,input:unknown){return run(actor,gid,async(tx,uid)=>{const body=patchSchema.parse(input);const before=snapshot(gid,await readAdvancedSettings(tx,gid));if(before.revision!==body.revision)throw new CommunityError("CONFLICT");const after=snapshot(gid,body.settings);if(after.revision!==before.revision){await writeAdvancedSettings(tx,gid,uid,body.settings);await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"GROUP",target_id:gid,action:"UPDATE_GROUP_ADVANCED_SETTINGS",details:{previous:before.settings,next:body.settings}},select:{id:true}});}return snapshot(gid,await readAdvancedSettings(tx,gid));});}
};
