import type { CommunityActor } from '../community/community.types.js';
import { CommunityError } from '../../errors/community.error.js';
import type { Prisma } from '../../generated/prisma/client.js';
import {
 runMessengerReadTransaction,
 runMessengerDirectWriteTransaction,
 requireLockedMessengerDirectConversation
} from './messenger-conversation.service.js';
import { createMessengerConversationRepository } from './messenger-conversation.repository.js';
import { parseDirectDetail } from './messenger-conversation.validator.js';
import { publishMessengerSignal } from './messenger-realtime.events.js';

type Row={archived_at:Date|null;version:bigint};
export function parseArchiveBody(body:unknown){
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==2||!('archived' in body)||typeof body.archived!=='boolean'||!('expectedVersion' in body)||typeof body.expectedVersion!=='string'||!/^(0|[1-9][0-9]{0,19})(?![\s\S])/.test(body.expectedVersion)||BigInt(body.expectedVersion)>18446744073709551615n)throw new CommunityError('INVALID_REQUEST_BODY');
 return {archived:body.archived,expected:BigInt(body.expectedVersion)};
}
function dto(id:bigint,row:Row|undefined){return {conversationId:id.toString(),archived:!!row?.archived_at,version:(row?.version??0n).toString()};}
async function getRow(tx:Prisma.TransactionClient,uid:bigint,id:bigint){
 const rows=await tx.$queryRaw<Row[]>`SELECT archived_at,version FROM conversation_member_preferences WHERE conversation_id=${id} AND user_id=${uid}`;
 return rows[0];
}
async function authorize(tx:Prisma.TransactionClient,uid:bigint,id:bigint){if(!await createMessengerConversationRepository(tx).detail(uid,id))throw new CommunityError('NOT_FOUND');}
export async function getMessengerPreference(actor:CommunityActor,params:unknown){
 const id=parseDirectDetail(params);
 return runMessengerReadTransaction(actor,async(tx,uid)=>{await authorize(tx,uid,id);return dto(id,await getRow(tx,uid,id));});
}
export async function setMessengerPreference(actor:CommunityActor,params:unknown,body:unknown){
 const id=parseDirectDetail(params),{archived,expected}=parseArchiveBody(body);
 const result=await runMessengerDirectWriteTransaction(actor,async(tx,uid)=>{
  await requireLockedMessengerDirectConversation(tx,uid,id);
  const row=await getRow(tx,uid,id),current=dto(id,row);
  if(BigInt(current.version)!==expected)throw new CommunityError('CONFLICT');
  if(current.archived===archived)return {data:current,uid,changed:false};
  const at=archived?new Date():null;
  if(!row){await tx.$executeRaw`INSERT INTO conversation_member_preferences (conversation_id,user_id,archived_at,version) VALUES (${id},${uid},${at},1)`;}
  else {const changed=await tx.$executeRaw`UPDATE conversation_member_preferences SET archived_at=${at},version=version+1 WHERE conversation_id=${id} AND user_id=${uid} AND version=${expected}`;if(changed!==1)throw new CommunityError('CONFLICT');}
  const saved=await getRow(tx,uid,id);if(!saved||!!saved.archived_at!==archived||saved.version!==expected+1n)throw new CommunityError('CONFLICT');
  return {data:dto(id,saved),uid,changed:true};
 });
 // A personal setting never notifies the other conversation member.
 if(result.changed)publishMessengerSignal([result.uid.toString()],{kind:'changed',conversationId:id.toString()});
 return result.data;
}
