import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import {requireCommunityActionSession,requireCommunityActionIdentity} from '../community/community-action-session.repository.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';

export type Tx=Prisma.TransactionClient;
export type User=ReturnType<typeof requireCommunityActionIdentity>;
export const fail=(code:'NOT_FOUND'|'FORBIDDEN'|'CONFLICT'|'COMMUNITY_SERVICE_UNAVAILABLE'):never=>{throw new CommunityError(code);};
export function tx<T>(actor:CommunityActor,work:(d:Tx,u:User)=>Promise<T>){
 return getPrismaClient().$transaction(async d=>{
  const fresh=await requireCommunityActionSession(d,actor);
  return work(d,requireCommunityActionIdentity(fresh));
 },{isolationLevel:'Serializable'}).catch(e=>{throw mapInteractionDatabaseError(e);});
}
export async function activeAreas(d:Tx,u:User){
 const roles=u.principal.user.roles, admin=roles.includes('ADMIN');
 if(!u.principal.permissions.includes('coordination.manage_handover')||
   (admin?!u.principal.mfaVerifiedAt:!roles.includes('COORDINATOR')))return [];
 const now=new Date();
 return (await d.area_coordinators.findMany({where:{user_id:u.userId,status:'ACTIVE',starts_at:{lte:now},
  OR:[{expires_at:null},{expires_at:{gt:now}}],administrative_areas:{is_active:true}},select:{area_id:true}})).map(x=>x.area_id);
}
export function assertOne(count:number){if(count!==1)fail('CONFLICT');}
export async function audit(d:Tx,u:User,id:bigint,action:string){
 await d.audit_logs.create({data:{actor_id:u.userId,entity_type:'HANDOVER',entity_id:id,action:'HANDOVER_'+action},select:{id:true}});
}
