import { CommunityError } from "../../errors/community.error.js";
import { notificationRepository as repo, type SettingsPatch } from "./notification.repository.js";

import { groupNotificationMessages } from "./group-notification.events.js";

export function notificationId(value:unknown):bigint {
  if(typeof value!=="string" || !/^[1-9][0-9]{0,19}$/.test(value))throw new CommunityError("INVALID_REQUEST_BODY");
  const id=BigInt(value);
  if(id>18446744073709551615n)throw new CommunityError("INVALID_REQUEST_BODY");
  return id;
}
export function noQuery(query:object) {
  if(Object.keys(query).length)throw new CommunityError("INVALID_REQUEST_BODY");
}
function queryOptions(query:Record<string,unknown>) {
  if(Object.keys(query).some(k=>!["limit","cursor","unread"].includes(k)))throw new CommunityError("INVALID_REQUEST_BODY");
  const limit=query.limit===undefined?20:query.limit;
  if(typeof limit!=="number" && (typeof limit!=="string" || !/^[1-9][0-9]?$/.test(limit)))throw new CommunityError("INVALID_REQUEST_BODY");
  const size=Number(limit);
  if(!Number.isInteger(size)||size<1||size>50)throw new CommunityError("INVALID_REQUEST_BODY");
  if(query.unread!==undefined&&query.unread!=="true"&&query.unread!=="false")throw new CommunityError("INVALID_REQUEST_BODY");
  return {limit:size,cursor:query.cursor===undefined?null:notificationId(query.cursor),unread:query.unread==="true"};
}
function settingsDto(row:{email_enabled:boolean;push_enabled:boolean;in_app_enabled:boolean}|null) {
  return {emailEnabled:row?.email_enabled??true,pushEnabled:row?.push_enabled??true,inAppEnabled:row?.in_app_enabled??true};
}
function payloadId(value:unknown,key:string):string|null {
  if(!value || typeof value!=="object" || Array.isArray(value))return null;
  try {return notificationId((value as Record<string,unknown>)[key]).toString();}catch{return null;}
}
// Project only canonical identifiers; never expose the raw payload.
function notificationTargets(type:string,payload:unknown) {

  // ORG-SIMPLE.04.2.14.4C

  const campaignNoticeTypes=[
    'CAMPAIGN_DEMO_DONATION_RECEIVED',
    'CAMPAIGN_DEMO_VOLUNTEER_REGISTERED',
    'CAMPAIGN_DEMO_VOLUNTEER_CANCELLED',
    'CAMPAIGN_DEMO_REFERRAL_RECEIVED',
    'CAMPAIGN_DEMO_ANNOUNCEMENT_PUBLISHED',
    'CAMPAIGN_DEMO_PROGRESS_PUBLISHED',
    'CAMPAIGN_DEMO_REPORT_PUBLISHED'
  ];

  if(campaignNoticeTypes.includes(type)){

    return {
      postId:null,
      groupId:null,
      groupPostId:null,
      campaignId:payloadId(payload,'campaignId')
    };

  }

  const groupEvent=Object.prototype.hasOwnProperty.call(groupNotificationMessages,type);
  if(groupEvent){
    const groupId=payloadId(payload,"groupId");
    return {postId:null,groupId,groupPostId:groupId?payloadId(payload,"groupPostId"):null};
  }
  return {postId:type.startsWith("GROUP_")?null:payloadId(payload,"postId"),groupId:null,groupPostId:null};
}
export const notificationService={
  async list(userId:bigint,query:Record<string,unknown>){
    const q=queryOptions(query);
    const rows=await repo.list(userId,q.limit,q.cursor,q.unread);
    const visible=rows.slice(0,q.limit);
    return {items:visible.map(row=>({id:String(row.id),type:row.type,title:row.title,body:row.body,...notificationTargets(row.type,row.payload),readAt:row.read_at?.toISOString()??null,createdAt:row.created_at.toISOString()})),nextCursor:rows.length>q.limit?String(visible[visible.length-1]!.id):null};
  },
  async unreadCount(userId:bigint){return {unreadCount:await repo.count(userId)};},
  async read(userId:bigint,id:bigint){if(!await repo.read(userId,id))throw new CommunityError("NOT_FOUND");},
  async readAll(userId:bigint){return {updatedCount:await repo.readAll(userId)};},
  async settings(userId:bigint){return settingsDto(await repo.settings(userId));},
  async updateSettings(userId:bigint,body:unknown){
    if(!body||typeof body!=="object"||Array.isArray(body))throw new CommunityError("INVALID_REQUEST_BODY");
    const keys=Object.keys(body);
    // Email/push transport is not implemented; preserve these flags for now.
    if(keys.length!==1||keys[0]!=="inAppEnabled"||typeof (body as Record<string,unknown>).inAppEnabled!=="boolean")throw new CommunityError("INVALID_REQUEST_BODY");
    const patch:SettingsPatch={in_app_enabled:(body as {inAppEnabled:boolean}).inAppEnabled};
    return settingsDto(await repo.updateSettings(userId,patch));
  },
};
