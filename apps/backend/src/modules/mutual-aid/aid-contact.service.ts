import type {Prisma} from '../../generated/prisma/client.js';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {writeSupport,getRequest} from '../support/repository.js';
import {transaction,resource} from '../resources/repository.js';
import {canonicalPair} from '../friends/friendship.policy.js';
import {createFriendshipRepository} from '../friends/friendship.repository.js';
import {requireMessengerEnabled} from '../messenger/messenger-conversation.service.js';
import {mayResend,MAX_REQUEST_VERSION,type RequestStatus} from '../messenger/messenger-request.policy.js';
import {contactPeer} from './aid-contact.policy.js';
export async function contactInfo(tx:Prisma.TransactionClient,actor:bigint,peer:bigint|null){
 if(peer===null||process.env.MESSENGER_ENABLED!=='true'||process.env.FRIENDSHIP_ENABLED!=='true'||!['development','test'].includes(process.env.NODE_ENV??''))return null;
 const f=createFriendshipRepository(tx),pair=canonicalPair(actor,peer);
 if(!pair||await f.blocked(actor,peer)||!await f.eligible(actor,false)||!await f.eligible(peer,false))return null;
 const friends=(await f.find(pair))?.status==='ACCEPTED';
 if(!friends){
  if(process.env.MESSENGER_REQUESTS_ENABLED!=='true'||!await f.eligible(actor,true)||!await f.eligible(peer,true))return null;
  // A request is possible only with the recipient's opt-in, or when an
  // existing request/consented conversation remains available in Messenger.
  const [settings]=await tx.$queryRaw<{message_request_policy:string}[]>`SELECT message_request_policy FROM user_messaging_settings WHERE user_id=${peer}`;
  const [existing]=await tx.$queryRaw<{request_status:RequestStatus;request_consent:boolean|number|bigint;responded_at:Date|null;version:bigint}[]>`SELECT request_status,request_consent,responded_at,version FROM direct_conversation_pairs WHERE user_low_id=${pair.user_low_id} AND user_high_id=${pair.user_high_id}`;
  const ongoing=existing?.request_status==='PENDING'||(existing?.request_status==='ACCEPTED'&&Boolean(existing.request_consent));
  if(!ongoing&&(settings?.message_request_policy!=='ALLOW_REQUESTS'||
    (existing&&(!mayResend(existing.request_status,existing.responded_at,new Date())||existing.version===MAX_REQUEST_VERSION))))return null;
 }
 const profile=await tx.user_profiles.findFirst({where:{user_id:peer,profile_visibility:'PUBLIC'},select:{display_name:true}});
 return {peerUserId:String(peer),displayName:profile?.display_name??null,mode:friends?'DIRECT' as const:'REQUEST' as const};
}
async function peerInfo(tx:Prisma.TransactionClient,actor:bigint,peer:bigint|null){
 const info=await contactInfo(tx,actor,peer);
 if(!info)throw new CommunityError('NOT_FOUND');
 return info;
}
export function supportContact(actor:CommunityActor,id:bigint){
 requireMessengerEnabled();
 return writeSupport(actor,async(tx,u)=>{
  if(!u.principal.permissions.includes('message.use')||u.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
  const p=await tx.support_pledges.findFirst({where:{id,organization_id:null},select:{pledger_id:true,support_request_id:true,status:true}});
  if(!p)throw new CommunityError('NOT_FOUND');
  const r=await getRequest(tx,p.support_request_id);
  if(!['APPROVED','IN_PROGRESS','CLOSED'].includes(r.status))throw new CommunityError('NOT_FOUND');
  return peerInfo(tx,u.userId,contactPeer(u.userId,p.pledger_id,r.requester_id,p.status));
 });
}
export function resourceContact(actor:CommunityActor,id:bigint){
 requireMessengerEnabled();
 return transaction(actor,async(tx,u)=>{
  if(!u.principal.permissions.includes('message.use')||u.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
  const p=await tx.resource_requests.findUnique({where:{id},select:{requester_id:true,resource_id:true,status:true}});
  if(!p)throw new CommunityError('NOT_FOUND');
  const r=await resource(tx,p.resource_id);
  if(!['AVAILABLE','RESERVED','IN_PROGRESS','CLOSED'].includes(r.status))throw new CommunityError('NOT_FOUND');
  return peerInfo(tx,u.userId,contactPeer(u.userId,p.requester_id,r.donor_id,p.status));
 });
}
