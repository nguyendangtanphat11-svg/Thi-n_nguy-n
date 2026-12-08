import type { CommunityActor } from '../community/community.types.js';
import { CommunityError } from '../../errors/community.error.js';
import { profileTransaction } from './profile.repository.js';
import { coordinationSummaryQuerySchema } from './coordination.validator.js';
import { requireCoordinationScope, coordinationCounts } from './coordination.repository.js';
import { coordinationSummaryDto } from './coordination.dto.js';

export function getOrganizationCoordinationSummary(actor:CommunityActor,organizationId:bigint,input:unknown={}){
 coordinationSummaryQuerySchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  await requireCoordinationScope(tx,p,organizationId);
  const {members,campaigns}=await coordinationCounts(tx,organizationId);
  try{return coordinationSummaryDto(organizationId,members,campaigns);}
  catch{throw new CommunityError('CONFLICT');}
 });
}
