import { request,isId } from '../community/workspace-api';
import { createInvalidResponseError } from '../../services/api-error';
import { MEMBER_STATUSES } from './organization-api.types';
import type { Page,PageFilter } from './organization-api.types';
export const MEMBER_ROLES=['OWNER','MANAGER','MEMBER'] as const;
export type MemberRole=typeof MEMBER_ROLES[number];
export type MemberStatus=typeof MEMBER_STATUSES[number];
// ORG-UI.04.1 - Optional member identity

export interface MemberIdentity {

  userId:string;

  displayName:string;

}

export interface ManagedMembership {

  membershipId:string;

  memberRole:MemberRole;

  status:MemberStatus;

  createdAt:string;

  identity?:MemberIdentity|null;

}

export interface OwnMembership extends ManagedMembership {organizationId:string}
export const memberRoleLabels:Record<MemberRole,string>={OWNER:'Chủ tổ chức',MANAGER:'Quản lý',MEMBER:'Thành viên'};
export const memberStatusLabels:Record<MemberStatus,string>={PENDING:'Chờ xét duyệt',ACTIVE:'Đang tham gia',REJECTED:'Bị từ chối',LEFT:'Đã rời tổ chức',REMOVED:'Bị loại bỏ'};
function fail():never {throw createInvalidResponseError();}
function rec(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function id(v:unknown):string{return isId(v)?v:fail();}
function choice<T extends string>(v:unknown,values:readonly T[]):T{return values.find(x=>x===v)??fail();}
function parseMemberIdentity(
  value:unknown
):MemberIdentity|null{

  if(value===undefined||value===null){
    return null;
  }

  const row=rec(value);

  if(
    !isId(row.userId)||
    typeof row.displayName!=='string'||
    !row.displayName.trim()||
    row.displayName.length>200
  ){

    return fail();

  }

  return {

    userId:row.userId,

    displayName:row.displayName

  };

}

function managed(v:unknown):ManagedMembership{

  const r=rec(v);

  if(
    typeof r.createdAt!=='string'||
    !Number.isFinite(Date.parse(r.createdAt))
  ){

    return fail();

  }

  return {

    membershipId:id(r.membershipId),

    memberRole:choice(r.memberRole,MEMBER_ROLES),

    status:choice(r.status,MEMBER_STATUSES),

    createdAt:r.createdAt,

    identity:parseMemberIdentity(r.identity)

  };

}

function own(v:unknown,expected?:string):OwnMembership{const r=rec(v),organizationId=id(r.organizationId);if(expected!==undefined&&organizationId!==expected)return fail();return {...managed(r),organizationId};}
function limit(f:PageFilter){const n=f.limit??20;return Number.isInteger(n)&&n>=1&&n<=50?n:fail();}
function query(f:PageFilter){const q=new URLSearchParams({limit:String(limit(f))});if(f.cursor!=null)q.set('cursor',id(f.cursor));return q;}
function page<T extends ManagedMembership>(v:unknown,f:PageFilter,project:(v:unknown)=>T):Page<T>{const r=rec(v);if(!Array.isArray(r.items)||r.items.length>limit(f))return fail();const items=r.items.map(project);let prev=f.cursor??null;for(const item of items){if(prev!==null&&BigInt(item.membershipId)>=BigInt(id(prev)))return fail();prev=item.membershipId;}const next=r.nextCursor===null?null:id(r.nextCursor);if(next!==null&&(!items.length||next!==prev))return fail();if(r.hasMore!==undefined&&r.hasMore!==(next!==null))return fail();return {items,nextCursor:next};}
function get(scope:string,path:string,signal?:AbortSignal){if(!scope.trim())return fail();return request(path,scope,'GET',undefined,signal);}
export function canViewManaged(m:OwnMembership){return m.status==='ACTIVE'&&(m.memberRole==='OWNER'||m.memberRole==='MANAGER');}
export function filterMemberships<T extends ManagedMembership>(rows:readonly T[],status:MemberStatus|'ALL'){return rows.filter(r=>status==='ALL'||r.status===status);}
export const organizationMembershipApi={
 async mine(scope:string,f:PageFilter={},signal?:AbortSignal){const result=page(await get(scope,`/me/organization-memberships?${query(f)}`,signal),f,v=>own(v));if(new Set(result.items.map(r=>r.organizationId)).size!==result.items.length)return fail();return result;},
 async detail(scope:string,organizationId:string,signal?:AbortSignal){return own(await get(scope,`/me/organization-memberships/${id(organizationId)}`,signal),organizationId);},
 async managed(scope:string,organizationId:string,f:PageFilter={},signal?:AbortSignal){return page(await get(scope,`/me/organizations/${id(organizationId)}/members?${query(f)}`,signal),f,v=>{const r=managed(v);if(r.status!=='ACTIVE'&&r.status!=='PENDING')return fail();return r;});}
};
