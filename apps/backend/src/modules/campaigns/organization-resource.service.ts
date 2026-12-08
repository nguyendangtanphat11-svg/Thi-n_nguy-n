import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { profileTransaction } from '../organizations/profile.repository.js';
import { organizationResourceQuerySchema } from './organization-resource.validator.js';
import { organizationResourceDto, type OrganizationResourceRow } from './organization-resource.dto.js';
import { requireOrganizationResourceScope, organizationResourcePage, organizationResourceById } from './organization-resource.repository.js';

function dto(row:OrganizationResourceRow,organizationId:bigint){
 try{return organizationResourceDto(row,organizationId);}catch{throw new CommunityError('CONFLICT');}
}
export function listOrganizationResources(actor:CommunityActor,organizationId:bigint,input:unknown){
 const q=organizationResourceQuerySchema.parse(input),limit=Number(q.limit);
 return profileTransaction(actor,async(tx,p)=>{
  await requireOrganizationResourceScope(tx,p,organizationId);
  const rows=await organizationResourcePage(tx,organizationId,{...q,limit});
  // Map even the lookahead row: inconsistent data must not be silently skipped.
  const mapped=rows.map(r=>dto(r,organizationId));
  const items=mapped.slice(0,limit),hasMore=mapped.length>limit;
  return {items,hasMore,nextCursor:hasMore?items[items.length-1]!.id:null};
 });
}
export function organizationResourceDetail(actor:CommunityActor,organizationId:bigint,resourceId:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  await requireOrganizationResourceScope(tx,p,organizationId);
  const row=await organizationResourceById(tx,organizationId,resourceId);
  if(!row||row.id!==resourceId)throw new CommunityError('NOT_FOUND');
  return dto(row,organizationId);
 });
}
