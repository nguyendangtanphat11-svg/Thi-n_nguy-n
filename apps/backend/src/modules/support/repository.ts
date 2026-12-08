import type {Prisma} from '../../generated/prisma/client.js';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import {requireCommunityActionSession,requireCommunityActionIdentity} from '../community/community-action-session.repository.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';
import type {CommunityActor} from '../community/community.types.js';

export const supportDb=getPrismaClient;
export const requestSelect={id:true,workflow_version:true,created_at:true,requester_id:true,title:true,description:true,category_id:true,area_id:true,status:true,priority:true} as const;
export async function getRequest(db:Prisma.TransactionClient,id:bigint) {
  const row=await db.support_requests.findUnique({where:{id},select:requestSelect});
  if(!row)throw new CommunityError('NOT_FOUND');
  return row;
}
export async function writeSupport<T>(actor:CommunityActor, run:(tx:Prisma.TransactionClient,identity:ReturnType<typeof requireCommunityActionIdentity>)=>Promise<T>) {
  try {
    return await supportDb().$transaction(async tx=>{
      const fresh=await requireCommunityActionSession(tx,actor);
      return run(tx,requireCommunityActionIdentity(fresh));
    },{isolationLevel:'Serializable'});
  } catch(error){throw mapInteractionDatabaseError(error);}
}
export async function audit(tx:Prisma.TransactionClient,actor:bigint,id:bigint,action:string,type='SUPPORT_REQUEST') {
  await tx.audit_logs.create({data:{actor_id:actor,entity_id:id,entity_type:type,action:'SUPPORT_'+action},select:{id:true}});
}
