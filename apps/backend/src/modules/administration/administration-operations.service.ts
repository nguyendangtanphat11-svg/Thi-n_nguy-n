import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import {requireCommunityActionSession} from '../community/community-action-session.repository.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';
import {OperationsError,readOwnAdministrationAudit,readOperationsStatus,type AuditSelector,type OperationsTransaction} from './administration-operations.core.js';
function gate(flag:'ADMIN_OWN_AUDIT_ENABLED'|'ADMIN_OPERATIONS_STATUS_ENABLED'){
  if(!['development','test'].includes(process.env.NODE_ENV??'')||process.env[flag]!=='true')throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
}
export async function selectOwnAudit(tx:Prisma.TransactionClient,input:AuditSelector){
  return tx.audit_logs.findMany({where:{actor_id:input.actorId,entity_id:{not:null},OR:input.pairs.map(p=>({action:p.action,entity_type:p.targetType})),created_at:{gte:input.from,lt:input.until},...(input.before===null?{}:{id:{lt:input.before}})},select:{id:true,actor_id:true,action:true,entity_type:true,entity_id:true,created_at:true},orderBy:{id:'desc'},take:input.take});
}
function runner(actor:CommunityActor,flag:'ADMIN_OWN_AUDIT_ENABLED'|'ADMIN_OPERATIONS_STATUS_ENABLED'):OperationsTransaction{
  return fn=>getPrismaClient().$transaction(async tx=>{
    const result=await fn({async revalidate(){gate(flag);const {principal:p}=await requireCommunityActionSession(tx,actor);return {userId:p.user.id,sessionId:p.session.id,status:p.user.status,emailVerified:p.user.emailVerified,revoked:false,expiresAt:p.session.expiresAt,mfaVerifiedAt:p.mfaVerifiedAt,roles:p.user.roles,permissions:p.permissions};},listAudit:input=>selectOwnAudit(tx,input)});
    gate(flag);return result;
  },{isolationLevel:'Serializable',timeout:15000});
}
export async function getOwnAdministrationAudit(actor:CommunityActor,raw:unknown){
  const flag='ADMIN_OWN_AUDIT_ENABLED';gate(flag);try{return await readOwnAdministrationAudit(runner(actor,flag),raw);}catch(error){if(error instanceof OperationsError)throw new CommunityError(error.code);throw mapInteractionDatabaseError(error);}
}
export async function getAdministrationOperationsStatus(actor:CommunityActor,raw:unknown){
  const flag='ADMIN_OPERATIONS_STATUS_ENABLED';gate(flag);try{return await readOperationsStatus(runner(actor,flag),raw,process.env);}catch(error){if(error instanceof OperationsError)throw new CommunityError(error.code);throw mapInteractionDatabaseError(error);}
}
