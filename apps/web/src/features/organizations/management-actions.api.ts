import {request,isId} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import type {OwnMembership} from './organization-membership.api';
import type {CampaignRegistration} from './campaign-registration.api';
import type {CampaignProfile} from './organization-api.types';
import type {CampaignHistory} from './campaign-draft.api';
const fail=():never=>{throw createInvalidResponseError();};
function id(v:unknown):string{return isId(v)?v:fail();}
function rec(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function iso(v:unknown):string{if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)return fail();return v;}
function post(scope:string,path:string,body?:object,signal?:AbortSignal){if(!scope.trim())return fail();return request(path,scope,'POST',body,signal);}
export function canLeave(m:OwnMembership){return (m.status==='ACTIVE'&&['MEMBER','MANAGER'].includes(m.memberRole))||(m.status==='PENDING'&&m.memberRole==='MEMBER');}
export async function leaveMembership(scope:string,m:OwnMembership,signal?:AbortSignal):Promise<void>{
 if(!canLeave(m))return fail();const org=id(m.organizationId),mid=id(m.membershipId);
 const r=rec(await post(scope,`/me/organization-memberships/${org}/leave`,undefined,signal));
 // The leave response is a managed DTO and deliberately has no organizationId.
 if(r.membershipId!==mid||r.memberRole!=='MEMBER'||r.status!=='LEFT'||r.createdAt!==m.createdAt)return fail();
}
export type RegistrationAction='CANCEL'|'APPROVE'|'REJECT'|'REMOVE';
export function registrationAction(r:CampaignRegistration,managed:boolean):Exclude<RegistrationAction,'APPROVE'>|null{
 if(managed)return r.status==='PENDING'?'REJECT':r.status==='APPROVED'?'REMOVE':null;
 return r.status==='PENDING'||r.status==='APPROVED'?'CANCEL':null;
}
export async function changeRegistration(scope:string,r:CampaignRegistration,action:RegistrationAction,managed?:{orgId:string;campaignId:string},signal?:AbortSignal):Promise<void>{
 if(action==='APPROVE'){
  if(!managed||r.status!=='PENDING'||r.canApprove!==true)return fail();
 }else if(registrationAction(r,!!managed)!==action)return fail();
 const cid=id(r.campaignId),rid=id(r.registrationId);
 if(managed&&id(managed.campaignId)!==cid)return fail();
 const path=managed?`/me/organizations/${id(managed.orgId)}/campaigns/${cid}/registrations/${rid}/decision`:`/me/campaign-registrations/${cid}/cancel`;
 const result=rec(await post(scope,path,managed?{action,expectedStatus:r.status}:{},signal));
 const target={CANCEL:'CANCELLED',APPROVE:'APPROVED',REJECT:'REJECTED',REMOVE:'REMOVED'}[action];
 if(result.registrationId!==rid||result.campaignId!==cid||result.status!==target||result.createdAt!==r.createdAt)return fail();
}
export type ClosureAction='CANCEL'|'COMPLETE';
// UI eligibility only. Backend checks dependencies, identity, and current history atomically.
export function closureActions(c:CampaignProfile,h:CampaignHistory|null,now=Date.now()):ClosureAction[]{
 if(!h||h.items.length>1||(h.hasMore&&!h.items.length)||h.items.some(v=>v.campaignId!==c.id||v.status==='PENDING'))return [];
 if(c.status==='PENDING')return !h.items.length&&!h.hasMore?['CANCEL']:[];
 if(!['APPROVED','ACTIVE','SUSPENDED'].includes(c.status))return [];
 const end=Date.parse(c.endsAt),start=Date.parse(c.startsAt);
 return c.status==='ACTIVE'&&Number.isFinite(now)&&Number.isFinite(end)&&Number.isFinite(start)&&end>start&&now>=end?['CANCEL','COMPLETE']:['CANCEL'];
}
export async function closeCampaign(scope:string,orgId:string,c:CampaignProfile,h:CampaignHistory|null,action:ClosureAction,signal?:AbortSignal):Promise<void>{
 const org=id(orgId),cid=id(c.id),version=iso(c.updatedAt);
 if(c.organizationId!==org||!closureActions(c,h).includes(action))return fail();
 const r=rec(await post(scope,`/me/organizations/${org}/campaigns/${cid}/lifecycle`,{action,expectedUpdatedAt:version},signal));
 if(r.id!==cid||r.organizationId!==org||r.status!==(action==='CANCEL'?'CANCELLED':'COMPLETED')||Date.parse(iso(r.updatedAt))<=Date.parse(version))return fail();
}
