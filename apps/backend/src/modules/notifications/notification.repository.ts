import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";

const fields = { id:true, type:true, title:true, body:true, payload:true, read_at:true, created_at:true } as const;
const settingsFields = { email_enabled:true, push_enabled:true, in_app_enabled:true } as const;
export type SettingsPatch = { email_enabled?:boolean; push_enabled?:boolean; in_app_enabled?:boolean };
export const notificationRepository = {
  list(userId:bigint, limit:number, cursor:bigint|null, unread:boolean) {
    return getPrismaClient().notifications.findMany({
      where:{user_id:userId,...(cursor===null?{}:{id:{lt:cursor}}),...(unread?{read_at:null}:{})},
      orderBy:{id:"desc"}, take:limit+1, select:fields,
    });
  },
  count(userId:bigint) {
    return getPrismaClient().notifications.count({where:{user_id:userId,read_at:null}});
  },
  async read(userId:bigint,id:bigint) {
    return getPrismaClient().$transaction(async tx=>{
      const row=await tx.notifications.findFirst({where:{id,user_id:userId},select:{id:true}});
      if(!row)return false;
      await tx.notifications.updateMany({where:{id,user_id:userId,read_at:null},data:{read_at:new Date()}});
      return true;
    });
  },
  async readAll(userId:bigint) {
    return (await getPrismaClient().notifications.updateMany({where:{user_id:userId,read_at:null},data:{read_at:new Date()}})).count;
  },
  settings(userId:bigint) {
    return getPrismaClient().notification_settings.findUnique({where:{user_id:userId},select:settingsFields});
  },
  updateSettings(userId:bigint,patch:SettingsPatch) {
    return getPrismaClient().notification_settings.upsert({
      where:{user_id:userId},create:{user_id:userId,...patch},update:patch,select:settingsFields,
    });
  },
};
// Internal only. Caller supplies the transaction of an already authorized business event.
// No arbitrary client-provided notification creation endpoint.
export type NotificationDb = Pick<Prisma.TransactionClient, "users" | "notifications" | "notification_settings">;
export async function insertNotification(tx:NotificationDb,input:{
  userId:bigint;type:string;title:string;body:string;payload?:Prisma.InputJsonObject;
}) {
  const recipient=await tx.users.findFirst({where:{id:input.userId,status:"ACTIVE",deleted_at:null,email_verified_at:{not:null}},select:{id:true}});
  if(!recipient)return;
  const settings=await tx.notification_settings.findUnique({where:{user_id:input.userId},select:{in_app_enabled:true}});
  if(settings?.in_app_enabled===false)return;
  await tx.notifications.create({data:{user_id:input.userId,type:input.type,title:input.title,body:input.body,...(input.payload?{payload:input.payload}:{})},select:{id:true}});
}
