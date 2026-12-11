import { request,isId } from '../community/workspace-api';
import { createInvalidResponseError } from '../../services/api-error';
import type { OrganizationProfile } from './organization-api.types';

export type DraftInput={name:string;description:string;areaId:string};
export type AreaOption={id:string;name:string};
const descriptionMaxLength=4000;
const fail=():never=>{throw createInvalidResponseError();};
function record(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function iso(v:unknown):string{if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)return fail();return v;}
export function organizationDraftDescription(
 description:string,
 details?:{type:string;scope:string;website:string}
){
 const prefix=details?[
  'Loại hình tổ chức: '+details.type,
  'Lĩnh vực hoạt động: '+details.scope.trim(),
  ...(details.website.trim()?['Website tổ chức: '+details.website.trim()]:[])
 ].join('\n'):'';
 const text=description.trim();
 return {
  value:[prefix,text].filter(Boolean).join('\n'),
  maxLength:descriptionMaxLength-(prefix?prefix.length+1:0),
  length:text.length
 };
}
export function draftPayload(input:DraftInput):DraftInput{
 const name=input.name.trim(),description=input.description.trim();
 if(!name||name.length>200||description.length>descriptionMaxLength||!isId(input.areaId))throw new Error('Tên, mô tả hoặc khu vực không hợp lệ.');
 return {name,description,areaId:input.areaId};
}
export function parseAreas(raw:unknown):AreaOption[]{
 if(!Array.isArray(raw)||raw.length>5000)return fail();
 const seen=new Set<string>();return raw.map(v=>{const r=record(v);if(!isId(r.id)||typeof r.name!=='string'||!r.name.trim()||seen.has(r.id))return fail();seen.add(r.id);return {id:r.id,name:r.name};});
}
export function canEditProfile(status:string,history:{items:readonly unknown[];hasMore:boolean}|null):boolean{
 // ORG-008.4B
 if(!history||history.hasMore)return false;

 if(status==='PENDING'){
  return history.items.length===0;
 }

 const latest=history.items[0];

 return status==='REJECTED'&&
  latest!==null&&
  typeof latest==='object'&&
  'status' in latest&&
  latest.status==='REJECTED';
}
function parseDraft(raw:unknown,input:DraftInput,expectedId?:string):OrganizationProfile{
 const r=record(raw);if(!isId(r.id)||(expectedId!==undefined&&r.id!==expectedId)||(r.status!=='PENDING'&&!(expectedId!==undefined&&r.status==='REJECTED'))||r.areaId!==input.areaId||r.name!==input.name||r.description!==input.description)return fail();
 return {id:r.id,name:input.name,description:input.description,areaId:input.areaId,status:r.status==='REJECTED'?'REJECTED':'PENDING',createdAt:iso(r.createdAt),updatedAt:iso(r.updatedAt)};
}
function checkScope(scope:string){if(!scope.trim())return fail();}
export async function listDraftAreas(scope:string,signal?:AbortSignal){checkScope(scope);return parseAreas(await request('/mutual-aid/areas',scope,'GET',undefined,signal));}
export async function createOrganizationDraft(scope:string,input:DraftInput,signal?:AbortSignal){checkScope(scope);const body=draftPayload(input);return parseDraft(await request('/me/organizations',scope,'POST',body,signal),body);}
export async function editOrganizationDraft(scope:string,id:string,expectedUpdatedAt:string,input:DraftInput,signal?:AbortSignal){checkScope(scope);if(!isId(id))return fail();const body=draftPayload(input);return parseDraft(await request(`/me/organizations/${id}`,scope,'PATCH',{...body,expectedUpdatedAt:iso(expectedUpdatedAt)},signal),body,id);}
