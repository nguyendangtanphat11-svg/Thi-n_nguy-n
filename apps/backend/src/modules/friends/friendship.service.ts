// MSG.04 — Authenticated friendship runtime.
import { getPrismaClient } from '../../config/prisma.js';
import { CommunityError } from '../../errors/community.error.js';
import { PERMISSIONS } from '../../constants/permissions.js';
import type { CommunityActor } from '../community/community.types.js';
import { requireCommunityActionIdentity,requireCommunityActionSession } from '../community/community-action-session.repository.js';
import { mapPostDatabaseError } from '../posts/post-error.policy.js';
import { canonicalPair,decideFriendship } from './friendship.policy.js';
import { parseFriendshipCommand } from './friendship.validator.js';
import { createFriendshipRepository } from './friendship.repository.js';
import { DAILY_SEND_LIMIT } from './friendship-list.policy.js';
import { insertNotification } from '../notifications/notification.repository.js';
import { friendshipDto } from './friendship.dto.js';
// PROD-03.2C.2
export function requireEnabled(){
  if(process.env.FRIENDSHIP_ENABLED!=='true'){
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }

  if(process.env.NODE_ENV==='production'){
    if(process.env.PROD_COMMUNITY_READ_ENABLED!=='true'){
      throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
    }
    return;
  }

  if(!['development','test'].includes(process.env.NODE_ENV??'')){
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }
}

function requireFriendshipWriteEnabled(){
  requireEnabled();

  if(
    process.env.NODE_ENV==='production' &&
    process.env.PROD_FRIENDSHIP_WRITE_ENABLED!=='true'
  ){
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }
}
export function identity(actor:CommunityActor){
  const {principal,userId}=requireCommunityActionIdentity(actor);
  if(principal.user.roles.includes('ADMIN')||!principal.permissions.includes(PERMISSIONS.PROFILE_READ))throw new CommunityError('FORBIDDEN');
  return userId;
}
export async function changeFriendship(actor:CommunityActor,input:unknown){
  requireFriendshipWriteEnabled();
  const uid=identity(actor);
  const cmd=parseFriendshipCommand(input);
  const pair=canonicalPair(uid,cmd.targetId);
  if(!pair)throw new CommunityError('INVALID_REQUEST_BODY');
  try{
    return await getPrismaClient().$transaction(async tx=>{
      const fresh = await requireCommunityActionSession(
        tx, actor
      );

      if (identity(fresh) !== uid) {
        throw new CommunityError("FORBIDDEN");
      }

      // PROD-02.10B.1
      if (process.env.NODE_ENV === "production") {

        if (
          process.env.PROD_FRIENDSHIP_WRITE_ENABLED !== "true"
        ) {
          throw new CommunityError(
            "COMMUNITY_SERVICE_UNAVAILABLE"
          );
        }

        const locked = await tx.$queryRaw<{id:bigint}[]>`
          SELECT id
          FROM users
          WHERE id IN (${uid}, ${cmd.targetId})
            AND status = 'ACTIVE'
            AND deleted_at IS NULL
            AND email_verified_at IS NOT NULL
          ORDER BY id ASC
          FOR UPDATE
        `;

        if (locked.length !== 2) {
          throw new CommunityError("NOT_FOUND");
        }
      }

      const repo = createFriendshipRepository(tx);
      if(!await repo.eligible(uid,false))throw new CommunityError('FORBIDDEN');
      if(await repo.blocked(uid,cmd.targetId))throw new CommunityError('NOT_FOUND');
      if((cmd.action==='SEND'||cmd.action==='ACCEPT')&&!await repo.eligible(cmd.targetId,cmd.action==='SEND'))throw new CommunityError('NOT_FOUND');
      const old=await repo.find(pair);
      const decision=decideFriendship(uid,cmd.targetId,cmd.action,old,cmd.expectedVersion,new Date());
      if(!decision.ok)throw new CommunityError(decision.reason==='INVALID'?'INVALID_REQUEST_BODY':decision.reason);
      if(cmd.action==='SEND'){
        const count=await tx.audit_logs.count({where:{actor_id:uid,entity_type:'FRIENDSHIP',action:'FRIENDSHIP_SEND',created_at:{gte:new Date(Date.now()-86400000)}}});
        if(count>=DAILY_SEND_LIMIT)throw new CommunityError('RATE_LIMIT_EXCEEDED');
      }
      const row=await repo.save(decision.state,old);
      if(cmd.action==='REMOVE'){const {revokeMessengerPair}=await import('../messenger/messenger-request-revocation.js');await revokeMessengerPair(tx,uid,cmd.targetId);}
      await tx.audit_logs.create({data:{actor_id:uid,entity_type:'FRIENDSHIP',entity_id:cmd.targetId,action:`FRIENDSHIP_${cmd.action}`,details:{status:row.status}},select:{id:true}});
      if(cmd.action==='SEND'||cmd.action==='ACCEPT'){
        await insertNotification(tx,{userId:cmd.targetId,type:cmd.action==='SEND'?'FRIEND_REQUEST':'FRIEND_ACCEPTED',title:cmd.action==='SEND'?'Lời mời kết bạn':'Đã chấp nhận kết bạn',body:cmd.action==='SEND'?'Bạn có lời mời kết bạn mới.':'Một lời mời kết bạn đã được chấp nhận.',payload:{}});
      }
      if(await repo.blocked(uid,cmd.targetId))throw new CommunityError('NOT_FOUND');
      const final=await requireCommunityActionSession(tx,fresh);
      if(identity(final)!==uid)throw new CommunityError('FORBIDDEN');
      requireFriendshipWriteEnabled();
      return friendshipDto(uid,cmd.targetId,row);
    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable"});
  }catch(error:unknown){throw mapPostDatabaseError(error);}
}

export async function getFriendshipStatus(actor:CommunityActor,targetId:bigint){
  requireEnabled();
  const uid=identity(actor);
  const pair=canonicalPair(uid,targetId);
  if(!pair)throw new CommunityError('INVALID_REQUEST_BODY');
  try{
    return await getPrismaClient().$transaction(async tx=>{
      const fresh=await requireCommunityActionSession(tx,actor);
      if(identity(fresh)!==uid)throw new CommunityError('FORBIDDEN');
      const repo=createFriendshipRepository(tx);
      if(!await repo.eligible(uid,false))throw new CommunityError('FORBIDDEN');
      if(await repo.blocked(uid,targetId))throw new CommunityError('NOT_FOUND');
      const row=await repo.find(pair);
      // Existing active relations remain manageable even if the profile becomes private.
      const existing=row?.status==='PENDING'||row?.status==='ACCEPTED';
      if(!await repo.eligible(targetId,!existing))throw new CommunityError('NOT_FOUND');

      const final=await requireCommunityActionSession(tx,fresh);

      if(identity(final)!==uid){
        throw new CommunityError('FORBIDDEN');
      }

      if(await repo.blocked(uid,targetId)){
        throw new CommunityError('NOT_FOUND');
      }

      requireEnabled();
      return friendshipDto(uid,targetId,row);
    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "RepeatableRead"
        : "Serializable"});
  }catch(error:unknown){throw mapPostDatabaseError(error);}
}
