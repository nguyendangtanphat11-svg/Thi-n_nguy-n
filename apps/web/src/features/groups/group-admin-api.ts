import {
  isGroupMemberIdentity as validateModerationIdentity
} from './group-member-identity';

import { isGroupMemberIdentity } from './group-member-identity';
import { request,isId } from '../community/workspace-api';
import { sessionManager } from '../auth/session-manager';
import { ApiError,createInvalidResponseError,createHttpError,createNetworkError } from '../../services/api-error';
import { groupApi } from './group-api';
import { groupDetailApi } from './group-detail-api';
import type { GroupSummary,GroupMember,GroupInvitation,GroupPage,GroupMemberIdentity } from './group.types';
import type { GroupRule,GroupPostStatus } from './group-detail.types';
import type * as T from './group-admin.types';
const bad=():never=>{throw createInvalidResponseError();};
const record=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown):v is string=>typeof v==='string';
const date=(v:unknown):v is string=>text(v)&&Number.isFinite(Date.parse(v));
const bool=(v:unknown):v is boolean=>typeof v==='boolean';
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const hash=(v:unknown):v is string=>text(v)&&/^[0-9a-f]{64}$/.test(v);
const one=(v:unknown,values:readonly string[])=>text(v)&&values.includes(v);
const states=['PENDING','APPROVED','REJECTED','HIDDEN'] as const;
const roles=['OWNER','ADMIN','MODERATOR','MEMBER'] as const;
const historyTypes=['GROUP','MEMBER','POST','COMMENT','RULE','INVITATION'] as const;
const id=(v:string)=>isId(v)?v:bad();
const group=(gid:string)=>'/groups/'+id(gid);
const mod=(gid:string)=>group(gid)+'/moderation';
const post=(gid:string,pid:string)=>mod(gid)+'/posts/'+id(pid);
function scopeCheck(scope:string){const a=sessionManager.getSnapshot().auth;if(a.status!=='authenticated'||a.sessionId!==scope||a.roles.includes('ADMIN'))throw new ApiError({status:403,code:'SESSION_CHANGED',message:'Phiên cộng đồng không còn hợp lệ.'});return a;}
async function call(scope:string,path:string,method:'GET'|'POST'|'PATCH'|'DELETE'='GET',body?:object,signal?:AbortSignal){scopeCheck(scope);const v=await request(path,scope,method,body,signal);scopeCheck(scope);return v;}
async function empty(scope:string,path:string,method:'POST'|'DELETE'){if(await call(scope,path,method)!==undefined)bad();}
function query(cursor:string|null,extra:Record<string,string>={}){const p=new URLSearchParams({limit:'20',...extra});if(cursor!==null)p.set('cursor',id(cursor));return '?'+p;}
function checked<T>(v:unknown,check:(x:unknown)=>x is T):T{if(!check(v))return bad();return v;}
function page<T extends {id:string}>(v:unknown,check:(x:unknown)=>x is T,cursor:string|null):GroupPage<T>{if(!record(v)||!Array.isArray(v.items)||v.items.length>20||!v.items.every(check)||!(v.nextCursor===null||isId(v.nextCursor)))return bad();let last=cursor;for(const row of v.items){if(last!==null&&BigInt(row.id)>=BigInt(last))return bad();last=row.id;}if(v.nextCursor!==null&&(!v.items.length||v.nextCursor!==last))return bad();return {items:v.items,nextCursor:v.nextCursor};}
function summary(v:unknown):v is GroupSummary{return record(v)&&isId(v.id)&&text(v.name)&&isId(v.categoryId)&&one(v.visibility,['PUBLIC','PRIVATE'])&&one(v.joinPolicy,['DIRECT','REVIEW_REQUIRED'])&&one(v.postPolicy,['DIRECT','REVIEW_REQUIRED'])&&(v.description===null||text(v.description))&&(v.areaId===null||isId(v.areaId))&&v.status==='ACTIVE'&&date(v.createdAt)&&date(v.updatedAt);}
function member(v:unknown):v is GroupMember{return record(v)&&isId(v.id)&&isId(v.userId)&&one(v.role,roles)&&one(v.status,['ACTIVE','PENDING','REJECTED','BANNED','LEFT'])&&(v.joinedAt===null||date(v.joinedAt))&&date(v.requestedAt)&&(v.status==='ACTIVE'?date(v.joinedAt):v.role==='MEMBER') && isGroupMemberIdentity(v.identity,v.userId);}
function invite(v:unknown):v is GroupInvitation{return record(v)&&isId(v.id)&&isId(v.groupId)&&isId(v.inviterId)&&isId(v.inviteeId)&&v.status==='PENDING'&&date(v.expiresAt) && isGroupMemberIdentity(v.inviterIdentity,v.inviterId);}
function rule(v:unknown):v is GroupRule{return record(v)&&isId(v.id)&&text(v.title)&&text(v.content)&&count(v.sortOrder)&&v.sortOrder<=10000;}
function row(v:unknown):v is T.ModerationRow & Record<string,unknown>{return record(v)&&isId(v.id)&&isId(v.groupId)&&isId(v.authorId)&&validateModerationIdentity(v.authorIdentity,v.authorId)&&isId(v.categoryId)&&(v.areaId===null||isId(v.areaId))&&text(v.title)&&text(v.content)&&one(v.status,states)&&date(v.createdAt)&&date(v.updatedAt)&&bool(v.canApprove)&&bool(v.canReject)&&bool(v.canHide)&&v.canReject===(v.status==='PENDING')&&v.canHide===(v.status==='APPROVED');}
function attachment(v:unknown):v is T.DecisionAttachment & Record<string,unknown>{return record(v)&&isId(v.id)&&count(v.sortOrder);}
function reviewAttachment(v:unknown):v is T.ReviewAttachment{return attachment(v)&&record(v)&&one(v.mimeType,['image/jpeg','image/png','video/mp4'])&&hash(v.sha256);}
function attachments<TA extends T.DecisionAttachment>(v:unknown,check:(x:unknown)=>x is TA):v is TA[]{return Array.isArray(v)&&v.length<=10&&v.every(check)&&v.every((a,i)=>a.sortOrder===i)&&new Set(v.map(a=>a.id)).size===v.length;}
function detail(v:unknown):v is T.ModerationDetail{return row(v)&&record(v)&&bool(v.authorActiveMember)&&hash(v.decisionFingerprint)&&attachments(v.attachments,attachment)&&v.mediaVerified===false&&v.canApprove===false;}
function preview(v:unknown):v is T.ModerationPreview{return row(v)&&record(v)&&v.status==='PENDING'&&bool(v.authorActiveMember)&&hash(v.decisionFingerprint)&&hash(v.reviewFingerprint)&&v.mediaVerified===true&&v.canApprove===v.authorActiveMember&&attachments(v.attachments,reviewAttachment)&&v.attachments.filter(a=>a.mimeType==='video/mp4').length<=1;}
function comment(v:unknown):v is T.ModerationComment{return record(v)&&isId(v.id)&&isId(v.postId)&&(v.parentId===null||isId(v.parentId))&&isId(v.authorId)&&text(v.content)&&one(v.status,states)&&date(v.createdAt)&&hash(v.fingerprint)&&bool(v.canHide)&&bool(v.canDelete)&&(!v.canHide||v.status==='APPROVED');}
function history(v:unknown):v is T.GroupHistoryRow{return record(v)&&isId(v.id)&&isId(v.groupId)&&isId(v.actorId)&&isId(v.targetId)&&one(v.targetType,historyTypes)&&text(v.action)&&(v.reason===null||text(v.reason))&&date(v.createdAt);}
function result(v:unknown):v is T.ModerationResult & Record<string,unknown>{return record(v)&&isId(v.id)&&isId(v.groupId)&&one(v.status,['APPROVED','REJECTED','HIDDEN'])&&count(v.mediaCount)&&v.mediaCount<=10;}
function negativeResult(v:unknown):v is T.NegativeDecisionResult{return result(v)&&record(v)&&count(v.changedMedia)&&count(v.skippedMediaCount)&&v.changedMedia+v.skippedMediaCount<=v.mediaCount;}
function reason(v:string){const s=v.trim();if(!s||s.length>2000)return bad();return s;}
function fingerprint(v:string){return hash(v)?v:bad();}
function same<TV extends {id:string}>(v:TV,expected:string){if(v.id!==expected)return bad();return v;}
function sameGroup<TV extends {id:string;groupId:string}>(v:TV,gid:string,pid:string){if(v.id!==pid||v.groupId!==gid)return bad();return v;}
export type InviteCandidate={id:string;identity:GroupMemberIdentity};
export type SentInvitation=GroupInvitation & {inviteeIdentity?:GroupMemberIdentity|null};
export type NotificationLevel='INHERIT'|'ALL'|'IMPORTANT'|'OFF';
function candidate(v:unknown):v is InviteCandidate{return record(v)&&isId(v.id)&&v.identity!=null&&isGroupMemberIdentity(v.identity,v.id);}
function sentInvitation(v:unknown):v is SentInvitation{return record(v)&&isId(v.id)&&isId(v.groupId)&&isId(v.inviterId)&&isId(v.inviteeId)&&one(v.status,['PENDING','ACCEPTED','REJECTED','CANCELLED','EXPIRED'])&&date(v.expiresAt)&&isGroupMemberIdentity(v.inviteeIdentity,v.inviteeId);}
function preference(v:unknown,gid:string,uid:string):NotificationLevel{if(!record(v)||v.groupId!==gid||v.userId!==uid||!(v.level==='INHERIT'||v.level==='ALL'||v.level==='IMPORTANT'||v.level==='OFF'))return bad();return v.level;}
export const groupAdminApi = {

 // QA-GROUP-002
 async removePermanently(scope:string,gid:string){

   await empty(scope,group(gid),'DELETE');

 },
 async inviteCandidates(scope:string,gid:string,term:string,cursor:string|null,signal?:AbortSignal){const viewer=scopeCheck(scope).userId;const q=term.trim();if(q.length<2||q.length>100)return bad();const r=page(await call(scope,group(gid)+'/invite-candidates'+query(cursor,{q}),'GET',undefined,signal),candidate,cursor);if(r.items.some(i=>i.id===viewer))return bad();return r;},
 async sentInvitations(scope:string,gid:string,cursor:string|null,signal?:AbortSignal){const viewer=scopeCheck(scope).userId;const r=page(await call(scope,group(gid)+'/sent-invitations'+query(cursor),'GET',undefined,signal),sentInvitation,cursor);if(r.items.some(i=>i.groupId!==gid||i.inviterId!==viewer||i.inviteeId===viewer))return bad();return r;},
 async notificationPreference(scope:string,gid:string,signal?:AbortSignal){const uid=scopeCheck(scope).userId;return preference(await call(scope,group(gid)+'/notification-preference','GET',undefined,signal),gid,uid);},
 async saveNotificationPreference(scope:string,gid:string,level:NotificationLevel,expected:NotificationLevel){const uid=scopeCheck(scope).userId;const result=preference(await call(scope,group(gid)+'/notification-preference','PATCH',{level,expected}),gid,uid);if(result!==level)return bad();return result;},

 async detail(scope:string,gid:string,signal?:AbortSignal){scopeCheck(scope);const v=await groupApi.detail(scope,id(gid),signal);scopeCheck(scope);return v;},
 async categories(scope:string,signal?:AbortSignal){scopeCheck(scope);const v=await groupApi.categories(scope,signal);scopeCheck(scope);return v;},
 async rules(scope:string,gid:string,signal?:AbortSignal){scopeCheck(scope);const v=await groupDetailApi.rules(scope,id(gid),signal);scopeCheck(scope);return v;},
 async updateInfo(scope:string,gid:string,input:T.GroupInfoUpdate){return same(checked(await call(scope,group(gid),'PATCH',input),summary),gid);},
 async updateSettings(scope:string,gid:string,input:T.GroupSettingsUpdate){return same(checked(await call(scope,group(gid)+'/settings','PATCH',input),summary),gid);},
 async archive(scope:string,gid:string){await empty(scope,group(gid)+'/archive','POST');},
 async members(scope:string,gid:string,kind:T.GroupMemberList,cursor:string|null=null,signal?:AbortSignal){if(!one(kind,['members','join-requests','banned-members']))return bad();const r=page(await call(scope,group(gid)+'/'+kind+query(cursor),'GET',undefined,signal),member,cursor);const status=kind==='members'?'ACTIVE':kind==='join-requests'?'PENDING':'BANNED';if(r.items.some(m=>m.status!==status))return bad();return r;},
 async decideMember(scope:string,gid:string,mid:string,action:T.GroupMemberDecision){const expected={APPROVE:'ACTIVE',REJECT:'REJECTED',REMOVE:'LEFT',BAN:'BANNED',UNBAN:'LEFT'} as const;if(!Object.hasOwn(expected,action))return bad();const r=same(checked(await call(scope,group(gid)+'/members/'+id(mid),'PATCH',{action}),member),mid);if(r.status!==expected[action]||r.role!=='MEMBER'||r.userId===scopeCheck(scope).userId)return bad();return r;},
 async invite(scope:string,gid:string,uid:string){const viewer=scopeCheck(scope).userId;if(uid===viewer)return bad();const r=checked(await call(scope,group(gid)+'/invitations','POST',{userId:id(uid)}),invite);if(r.groupId!==gid||r.inviteeId!==uid)return bad();return r;},
 async assignRole(scope:string,gid:string,mid:string,role:T.AssignableGroupRole){if(!one(role,['ADMIN','MODERATOR','MEMBER']))return bad();const v=await call(scope,group(gid)+'/members/'+id(mid)+'/role','PATCH',{role});if(!record(v)||v.id!==mid||!isId(v.userId)||v.role!==role||v.status!=='ACTIVE')return bad();return {id:mid,userId:v.userId,role,status:'ACTIVE' as const};},
 async transferOwnership(scope:string,gid:string,mid:string,confirm:true){if(confirm!==true)return bad();const v=await call(scope,group(gid)+'/transfer-ownership','POST',{memberId:id(mid),confirm});if(!record(v)||v.groupId!==gid||!isId(v.ownerId)||v.ownerId===scopeCheck(scope).userId||v.previousOwnerRole!=='ADMIN')return bad();return {groupId:gid,ownerId:v.ownerId,previousOwnerRole:'ADMIN' as const};},
 async createRule(scope:string,gid:string,input:T.GroupRuleInput){return checked(await call(scope,group(gid)+'/rules','POST',input),rule);},
 async updateRule(scope:string,gid:string,rid:string,input:Partial<T.GroupRuleInput>){return same(checked(await call(scope,group(gid)+'/rules/'+id(rid),'PATCH',input),rule),rid);},
 async deleteRule(scope:string,gid:string,rid:string){await empty(scope,group(gid)+'/rules/'+id(rid),'DELETE');},
 async queue(scope:string,gid:string,status:GroupPostStatus='PENDING',cursor:string|null=null,signal?:AbortSignal){if(!one(status,states))return bad();const r=page(await call(scope,mod(gid)+'/posts'+query(cursor,{status}),'GET',undefined,signal),row,cursor);const uid=scopeCheck(scope).userId;if(r.items.some(p=>p.groupId!==gid||p.status!==status||p.authorId===uid||p.canApprove))return bad();return r;},
 async postDetail(scope:string,gid:string,pid:string,signal?:AbortSignal){const r=sameGroup(checked(await call(scope,post(gid,pid),'GET',undefined,signal),detail),gid,pid);if(r.authorId===scopeCheck(scope).userId)return bad();return r;},
 async preview(scope:string,gid:string,pid:string,signal?:AbortSignal){const r=sameGroup(checked(await call(scope,post(gid,pid)+'/preview','GET',undefined,signal),preview),gid,pid);if(r.authorId===scopeCheck(scope).userId)return bad();return r;},
 async previewImage(scope:string,gid:string,pid:string,mid:string,signal?:AbortSignal){const v=await call(scope,post(gid,pid)+'/preview/media/'+id(mid),'GET',undefined,signal);if(!record(v)||(v.mimeType!=='image/jpeg'&&v.mimeType!=='image/png')||!text(v.imageBase64)||v.imageBase64.length>12_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(v.imageBase64))return bad();return `data:${v.mimeType};base64,${v.imageBase64}`;},
 async previewVideo(scope:string,gid:string,pid:string,mid:string,signal?:AbortSignal):Promise<Blob>{scopeCheck(scope);const path=post(gid,pid)+'/preview/media/'+id(mid)+'/video';const headers=new Headers({Accept:'video/mp4',Authorization:`Bearer ${await sessionManager.getAccessToken()}`});scopeCheck(scope);let response:Response;try{response=await fetch('/api/v1'+path,{method:'GET',headers,credentials:'omit',mode:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'strict-origin',...(signal?{signal}:{})});}catch(e){if(signal?.aborted)throw e;throw createNetworkError();}scopeCheck(scope);if(!response.ok)throw await createHttpError(response);const size=Number(response.headers.get('content-length'));if(response.headers.get('content-type')?.split(';')[0]!=='video/mp4'||!count(size)||size<1||size>100*1024*1024){await response.body?.cancel();return bad();}const blob=await response.blob();scopeCheck(scope);if(blob.size!==size)return bad();return blob;},
 async approve(scope:string,gid:string,pid:string,input:T.ApproveInput){if(input.confirm!==true)return bad();const r=sameGroup(checked(await call(scope,post(gid,pid)+'/approve','POST',{reviewFingerprint:fingerprint(input.reviewFingerprint),confirm:true}),result),gid,pid);if(r.status!=='APPROVED')return bad();return r;},
 async decidePost(scope:string,gid:string,pid:string,action:'REJECT'|'HIDE',input:T.NegativeDecisionInput){if(!one(action,['REJECT','HIDE'])||input.confirm!==true)return bad();const r=sameGroup(checked(await call(scope,post(gid,pid)+'/'+action.toLowerCase(),'POST',{decisionFingerprint:fingerprint(input.decisionFingerprint),reason:reason(input.reason),confirm:true}),negativeResult),gid,pid);if(r.status!==(action==='REJECT'?'REJECTED':'HIDDEN'))return bad();return r;},
 async comments(scope:string,gid:string,pid:string,cursor:string|null=null,signal?:AbortSignal){const r=page(await call(scope,post(gid,pid)+'/comments'+query(cursor),'GET',undefined,signal),comment,cursor);const uid=scopeCheck(scope).userId;if(r.items.some(c=>c.postId!==pid||(c.authorId===uid&&(c.canHide||c.canDelete))))return bad();return r;},
 async decideComment(scope:string,gid:string,pid:string,cid:string,input:T.CommentDecisionInput){if(!one(input.action,['HIDE','DELETE'])||input.confirm!==true)return bad();const v=await call(scope,post(gid,pid)+'/comments/'+id(cid),'PATCH',{action:input.action,reason:reason(input.reason),fingerprint:fingerprint(input.fingerprint),confirm:true});if(!record(v)||v.id!==cid||!one(v.status,states)||v.deleted!==(input.action==='DELETE')||(input.action==='HIDE'&&v.status!=='HIDDEN'))return bad();return {id:cid,status:v.status as GroupPostStatus,deleted:v.deleted as boolean};},
 async history(scope:string,gid:string,targetType?:T.HistoryTarget,cursor:string|null=null,signal?:AbortSignal){if(targetType!==undefined&&!one(targetType,historyTypes))return bad();const r=page(await call(scope,mod(gid)+'/history'+query(cursor,targetType?{targetType}:{}),'GET',undefined,signal),history,cursor);if(r.items.some(h=>h.groupId!==gid||(targetType!==undefined&&h.targetType!==targetType)))return bad();return r;},
};


// QA-GROUP-005-FIX.02

export async function findQuickGroupMember(
  scope:string,
  gid:string,
  uid:string,
  signal?:AbortSignal
){

  const result=page(
    await call(
      scope,
      group(gid)+'/members'+query(null,{q:id(uid)}),
      'GET',
      undefined,
      signal
    ),
    member,
    null
  );

  if(
    result.items.length>1||
    result.nextCursor!==null||
    result.items.some(m=>
      m.userId!==uid||
      m.status!=='ACTIVE'
    )
  ){
    return bad();
  }

  return result.items[0]??null;

}

export async function restrictQuickGroupMember(
  scope:string,
  gid:string,
  mid:string,
  hours:number,
  reasonText:string
){

  const reasonValue=reasonText.trim();

  if(
    ![1,12,24,72,168,720].includes(hours)||
    !reasonValue||
    reasonValue.length>1000||
    reasonValue.includes('\0')
  ){
    return bad();
  }

  const result=await call(
    scope,
    group(gid)+'/members/'+id(mid)+'/restrictions',
    'POST',
    {
      type:'POST_BLOCK',
      hours,
      reason:reasonValue
    }
  );

  if(
    !record(result)||
    result.groupId!==gid||
    result.memberId!==mid
  ){
    return bad();
  }

  return result;

}
