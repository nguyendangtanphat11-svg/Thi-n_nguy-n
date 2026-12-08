import type { Prisma } from '../../generated/prisma/client.js';
import type { CommunityActor } from '../community/community.types.js';
import { CommunityError } from '../../errors/community.error.js';
import {
 runMessengerReadTransaction,
 runMessengerDirectWriteTransaction,
 requireLockedMessengerDirectConversation
} from './messenger-conversation.service.js';
import { createMessengerConversationRepository } from './messenger-conversation.repository.js';
import { parseDirectDetail } from './messenger-conversation.validator.js';
import { publishMessengerSignal } from './messenger-realtime.events.js';

const reasons = ['SPAM','HARASSMENT','THREAT','FRAUD','OTHER'] as const;
type Reason = typeof reasons[number];
const idPattern=/^[1-9][0-9]{0,19}(?![\s\S])/;
function object(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
function id(v:unknown){if(typeof v!=='string'||!idPattern.test(v)||BigInt(v)>18446744073709551615n)throw new CommunityError('INVALID_REQUEST_BODY');return BigInt(v);}
export function parseReport(params:unknown,body:unknown){
 if(!object(params)||Object.keys(params).length!==2||!object(body)||Object.keys(body).length!==1||typeof body.reason!=='string'||!reasons.includes(body.reason as Reason))throw new CommunityError('INVALID_REQUEST_BODY');
 return {cid:id(params.conversationId),mid:id(params.messageId),reason:body.reason as Reason};
}
export function parseMute(body:unknown){
 if(!object(body)||Object.keys(body).length!==2||typeof body.hours!=='number'||![0,1,8,24,168].includes(body.hours)||!(body.expected===null||typeof body.expected==='string'&&Number.isFinite(Date.parse(body.expected))&&new Date(body.expected).toISOString()===body.expected))throw new CommunityError('INVALID_REQUEST_BODY');
 return {hours:body.hours,expected:body.expected as string|null};
}
async function authorize(tx:Prisma.TransactionClient,uid:bigint,cid:bigint){const c=await createMessengerConversationRepository(tx).detail(uid,cid);if(!c)throw new CommunityError('NOT_FOUND');return c;}
async function muteRow(tx:Prisma.TransactionClient,uid:bigint,cid:bigint){
 const rows=await tx.$queryRaw<{muted_until:Date|null}[]>`SELECT muted_until FROM conversation_members WHERE conversation_id=${cid} AND user_id=${uid} AND left_at IS NULL`;
 const row=rows[0];if(!row)throw new CommunityError('NOT_FOUND');return row.muted_until;
}
export async function getMessengerMute(actor:CommunityActor,params:unknown){
 const cid=parseDirectDetail(params);return runMessengerReadTransaction(actor,async(tx,uid)=>{await authorize(tx,uid,cid);return {conversationId:cid.toString(),mutedUntil:(await muteRow(tx,uid,cid))?.toISOString()??null};});
}
export async function setMessengerMute(actor:CommunityActor,params:unknown,body:unknown){
 const cid=parseDirectDetail(params),{hours,expected}=parseMute(body);
 const result=await runMessengerDirectWriteTransaction(actor,async(tx,uid)=>{
  await requireLockedMessengerDirectConversation(tx,uid,cid);const old=await muteRow(tx,uid,cid);if((old?.toISOString()??null)!==expected)throw new CommunityError('CONFLICT');
  if(hours===0&&old===null)return {uid,changed:false,data:{conversationId:cid.toString(),mutedUntil:null}};
  // MySQL DATETIME may have second precision; round and read persisted value.
  const until=hours===0?null:new Date(Math.floor(Date.now()/1000)*1000+hours*3600000);
  await tx.$executeRaw`UPDATE conversation_members SET muted_until=${until} WHERE conversation_id=${cid} AND user_id=${uid} AND left_at IS NULL AND muted_until <=> ${old}`;
  const saved=await muteRow(tx,uid,cid);if((saved?.getTime()??null)!==(until?.getTime()??null))throw new CommunityError('CONFLICT');
  return {uid,changed:true,data:{conversationId:cid.toString(),mutedUntil:saved?.toISOString()??null}};
 });
 if(result.changed)publishMessengerSignal([result.uid.toString()],{kind:'changed',conversationId:cid.toString()});return result.data;
}
export async function reportMessengerMessage(actor:CommunityActor,params:unknown,body:unknown){
 const {cid,mid,reason}=parseReport(params,body);
 return runMessengerDirectWriteTransaction(actor,async(tx,uid)=>{
  const c=await requireLockedMessengerDirectConversation(tx,uid,cid);
  const rows=await tx.$queryRaw<{id:bigint}[]>`SELECT m.id FROM messages m WHERE m.id=${mid} AND m.conversation_id=${cid} AND m.sender_id=${c.peerUserId} AND m.deleted_at IS NULL AND m.message_type IN ('TEXT','MEDIA') AND NOT EXISTS(SELECT 1 FROM message_user_visibility v WHERE v.message_id=m.id AND v.conversation_id=m.conversation_id AND v.user_id=${uid}) FOR UPDATE`;
  if(!rows[0])throw new CommunityError('NOT_FOUND');
  const prior=await tx.message_reports.findFirst({where:{message_id:mid,conversation_id:cid,reporter_id:uid},select:{id:true}});
  if(prior)return {messageId:mid.toString(),reportId:prior.id.toString(),created:false};
  const report=await tx.message_reports.create({data:{message_id:mid,conversation_id:cid,reporter_id:uid,reason,status:'PENDING'},select:{id:true}});
  await tx.audit_logs.create({data:{actor_id:uid,entity_type:'MESSAGE',entity_id:mid,action:'MESSENGER_MESSAGE_REPORT',details:{reportId:report.id.toString(),conversationId:cid.toString()}},select:{id:true}});
  // No signal to the reported participant; no content or reason in the audit log.
  return {messageId:mid.toString(),reportId:report.id.toString(),created:true};
 });
}

export function parsePin(body:unknown){
 if(!object(body)||Object.keys(body).length!==2||typeof body.pinned!=='boolean'||typeof body.expectedVersion!=='string'||!/^(0|[1-9][0-9]{0,19})(?![\s\S])/.test(body.expectedVersion)||BigInt(body.expectedVersion)>18446744073709551615n)throw new CommunityError('INVALID_REQUEST_BODY');
 return {pinned:body.pinned,expected:BigInt(body.expectedVersion)};
}
async function pinRow(tx:Prisma.TransactionClient,uid:bigint,cid:bigint){
 const rows=await tx.$queryRaw<{pinned_at:Date|null;version:bigint}[]>`SELECT pinned_at,version FROM conversation_member_preferences WHERE conversation_id=${cid} AND user_id=${uid}`;
 return rows[0];
}
function pinDto(cid:bigint,row:{pinned_at:Date|null;version:bigint}|undefined){return {conversationId:cid.toString(),pinned:!!row?.pinned_at,version:(row?.version??0n).toString()};}
export async function getMessengerPin(actor:CommunityActor,params:unknown){const cid=parseDirectDetail(params);return runMessengerReadTransaction(actor,async(tx,uid)=>{await authorize(tx,uid,cid);return pinDto(cid,await pinRow(tx,uid,cid));});}
export async function setMessengerPin(actor:CommunityActor,params:unknown,body:unknown){
 const cid=parseDirectDetail(params),{pinned,expected}=parsePin(body);
 const result=await runMessengerDirectWriteTransaction(actor,async(tx,uid)=>{await requireLockedMessengerDirectConversation(tx,uid,cid);const old=await pinRow(tx,uid,cid),current=pinDto(cid,old);if(BigInt(current.version)!==expected)throw new CommunityError('CONFLICT');if(current.pinned===pinned)return {uid,changed:false,data:current};const at=pinned?new Date():null;
  if(!old)await tx.$executeRaw`INSERT INTO conversation_member_preferences (conversation_id,user_id,pinned_at,version) VALUES (${cid},${uid},${at},1)`;
  else {const count=await tx.$executeRaw`UPDATE conversation_member_preferences SET pinned_at=${at},version=version+1 WHERE conversation_id=${cid} AND user_id=${uid} AND version=${expected}`;if(count!==1)throw new CommunityError('CONFLICT');}
  const saved=await pinRow(tx,uid,cid);if(!saved||!!saved.pinned_at!==pinned||saved.version!==expected+1n)throw new CommunityError('CONFLICT');return {uid,changed:true,data:pinDto(cid,saved)};
 });if(result.changed)publishMessengerSignal([result.uid.toString()],{kind:'changed',conversationId:cid.toString()});return result.data;
}
