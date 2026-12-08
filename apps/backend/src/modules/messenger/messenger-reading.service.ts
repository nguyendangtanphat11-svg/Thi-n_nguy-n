import type { CommunityActor } from '../community/community.types.js';
import { CommunityError } from '../../errors/community.error.js';
import {
 runMessengerReadTransaction,
 runMessengerDirectWriteTransaction,
 requireLockedMessengerDirectConversation
} from './messenger-conversation.service.js';
import { createMessengerConversationRepository } from './messenger-conversation.repository.js';
import { parseMessengerMessageParams, parseMessengerHistoryQuery } from './messenger-message.validator.js';
import { publishMessengerSignal } from './messenger-realtime.events.js';
import { finishMessagePage, type MessengerTextRow } from './messenger-message.policy.js';
import type { Prisma } from '../../generated/prisma/client.js';

export function readTarget(body:unknown):bigint {
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1||!('messageId' in body)||typeof body.messageId!=='string'||!/^[1-9][0-9]{0,19}(?![\s\S])/.test(body.messageId)||BigInt(body.messageId)>18446744073709551615n)throw new CommunityError('INVALID_REQUEST_BODY');
 return BigInt(body.messageId);
}
export function searchInput(input:unknown){
 if(!input||typeof input!=='object'||Array.isArray(input)||!('q' in input)||typeof input.q!=='string'||input.q.length>200)throw new CommunityError('INVALID_REQUEST_BODY');
 const {q,...rest}=input;const term=q.trim();if([...term].length<2||[...term].length>100||/[\u0000\uD800-\uDFFF]/u.test(term))throw new CommunityError('INVALID_REQUEST_BODY');
 return {...parseMessengerHistoryQuery(rest),q:term};
}
async function state(tx:Prisma.TransactionClient,uid:bigint,peer:bigint,id:bigint){
 const rows=await tx.$queryRaw<{user_id:bigint;last_read_at:Date|null}[]>`SELECT user_id,last_read_at FROM conversation_members WHERE conversation_id=${id} AND user_id IN (${uid},${peer}) AND left_at IS NULL`;
 const own=rows.find(r=>r.user_id===uid),other=rows.find(r=>r.user_id===peer);if(!own||!other)throw new CommunityError('NOT_FOUND');
 return {conversationId:id.toString(),myReadAt:own.last_read_at?.toISOString()??null,peerReadAt:other.last_read_at?.toISOString()??null};
}
export async function getMessengerReadState(actor:CommunityActor,params:unknown){
 const id=parseMessengerMessageParams(params);
 return runMessengerReadTransaction(actor,async(tx,uid)=>{const c=await createMessengerConversationRepository(tx).detail(uid,id);if(!c)throw new CommunityError('NOT_FOUND');return state(tx,uid,c.peerUserId,id);});
}
export async function markMessengerRead(actor:CommunityActor,params:unknown,body:unknown){
 const id=parseMessengerMessageParams(params),target=readTarget(body);
 const committed=await runMessengerDirectWriteTransaction(actor,async(tx,uid)=>{
  const c=await requireLockedMessengerDirectConversation(tx,uid,id);
  const rows=await tx.$queryRaw<{created_at:Date}[]>`SELECT m.created_at FROM messages m WHERE m.id=${target} AND m.conversation_id=${id} AND m.sender_id=${c.peerUserId} AND m.message_type IN ('TEXT','MEDIA') AND m.deleted_at IS NULL AND NOT EXISTS(SELECT 1 FROM message_user_visibility v WHERE v.message_id=m.id AND v.conversation_id=m.conversation_id AND v.user_id=${uid})`;
  const targetDate=rows[0]?.created_at;if(!targetDate)throw new CommunityError('NOT_FOUND');
  const changed=await tx.$executeRaw`UPDATE conversation_members SET last_read_at=${targetDate} WHERE conversation_id=${id} AND user_id=${uid} AND left_at IS NULL AND (last_read_at IS NULL OR last_read_at<${targetDate})`;
  return {data:await state(tx,uid,c.peerUserId,id),changed,users:[uid.toString(),c.peerUserId.toString()]};
 });
 if(committed.changed>0)publishMessengerSignal(committed.users,{kind:'changed',conversationId:id.toString()});
 return committed.data;
}
export async function searchMessengerMessages(actor:CommunityActor,params:unknown,input:unknown){
 const id=parseMessengerMessageParams(params),{q,limit,cursor}=searchInput(input);
 return runMessengerReadTransaction(actor,async(tx,uid)=>{
  if(!await createMessengerConversationRepository(tx).detail(uid,id))throw new CommunityError('NOT_FOUND');
  const rows=await tx.$queryRaw<MessengerTextRow[]>`SELECT m.id,m.conversation_id,m.sender_id,m.content,m.created_at,m.edited_at,m.deleted_at FROM messages m JOIN messenger_conversations mc ON mc.conversation_id=m.conversation_id WHERE m.conversation_id=${id} AND m.message_type='TEXT' AND m.deleted_at IS NULL AND LOCATE(${q},m.content)>0 AND (${cursor}=0 OR m.id<${cursor}) AND NOT EXISTS(SELECT 1 FROM message_user_visibility v WHERE v.message_id=m.id AND v.conversation_id=m.conversation_id AND v.user_id=${uid}) ORDER BY m.id DESC LIMIT ${limit+1}`;
  return finishMessagePage(rows,uid,limit);
 });
}
