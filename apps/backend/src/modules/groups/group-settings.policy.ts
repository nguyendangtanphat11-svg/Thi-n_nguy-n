import type { GroupPermission } from "./group-permissions.policy.js";
export const audiences=["INHERIT","STAFF_ONLY","OWNER_ONLY"] as const;
export type Audience=typeof audiences[number];
export type AdvancedSettings={postAudience:Audience;commentAudience:Audience;inviteAudience:Audience;allowContentReports:boolean};
export const defaultSettings:Readonly<AdvancedSettings>=Object.freeze({postAudience:"INHERIT",commentAudience:"INHERIT",inviteAudience:"INHERIT",allowContentReports:true});
export function audienceAllows(audience:Audience,role:string|undefined,active:boolean,owner:boolean):boolean{
 return active&&(owner||audience==="INHERIT"||audience==="STAFF_ONLY"&&(role==="ADMIN"||role==="MODERATOR"));
}
export function applyGroupSettings(permissions:Readonly<Record<GroupPermission,boolean>>,settings:AdvancedSettings,role:string|undefined,active:boolean,owner:boolean):Readonly<Record<GroupPermission,boolean>>{
 return Object.freeze({...permissions,POST_CREATE:permissions.POST_CREATE&&audienceAllows(settings.postAudience,role,active,owner),COMMENT_CREATE:permissions.COMMENT_CREATE&&audienceAllows(settings.commentAudience,role,active,owner),MEMBER_INVITE:permissions.MEMBER_INVITE&&audienceAllows(settings.inviteAudience,role,active,owner)});
}
