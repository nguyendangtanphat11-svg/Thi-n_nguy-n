import type {CommunityActor} from '../community/community.types.js';
import {CommunityError} from '../../errors/community.error.js';
import {runMessengerReadTransaction,runMessengerTransaction} from './messenger-conversation.service.js';
import {createMessengerConversationRepository} from './messenger-conversation.repository.js';
import {parseMessengerMessageParams} from './messenger-message.validator.js';
import {messengerMessageDto} from './messenger-message.policy.js';
import {publishMessengerSignal} from './messenger-realtime.events.js';
import {validateMediaFile} from '../media/media-file.validator.js';
import type {ParsedMediaUpload} from '../media/media-upload.multipart.js';
import {MAX_MESSENGER_FILE,MESSENGER_MEDIA_PROVIDER,isMessengerMime,validMediaName} from './messenger-media.policy.js';
import {storeMessengerBytes,readMessengerBytes} from './messenger-media.storage.js';
export async function authorizeMessengerUpload(actor:CommunityActor,params:unknown){
 if(process.env.MESSENGER_MEDIA_ENABLED!=='true')throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
 const cid=parseMessengerMessageParams(params);await runMessengerReadTransaction(actor,async(tx,uid)=>{if(!await createMessengerConversationRepository(tx).detail(uid,cid))throw new CommunityError('NOT_FOUND');});return cid;
}
export async function sendMessengerAttachment(actor:CommunityActor,params:unknown,upload:ParsedMediaUpload,signal:AbortSignal){
 const cid=await authorizeMessengerUpload(actor,params);
 if(!Buffer.isBuffer(upload.bytes)||upload.bytes.length<1||upload.bytes.length>MAX_MESSENGER_FILE)throw new CommunityError('PAYLOAD_TOO_LARGE');
 const name=upload.metadata.originalName;if(!validMediaName(name))throw new CommunityError('INVALID_REQUEST_BODY');
 const declared=upload.metadata.declaredMimeType;
 let bytes:Buffer,mime:string;
 if(declared==='application/pdf'){
  // PDF is never rendered inline by this application. Signature is not malware scanning.
  if(upload.bytes.subarray(0,5).toString('ascii')!=='%PDF-')throw new CommunityError('UNSUPPORTED_MEDIA_TYPE');
  bytes=Buffer.from(upload.bytes);mime=declared;
 }else{const validated=await validateMediaFile('POST',upload.metadata,upload.bytes);bytes=validated.bytes;mime=validated.mimeType;}
 if(!isMessengerMime(mime)||bytes.length<1||bytes.length>MAX_MESSENGER_FILE)throw new CommunityError('PAYLOAD_TOO_LARGE');
 if(signal.aborted)throw new CommunityError('INVALID_REQUEST_BODY');
 // Store before transaction; never delete on an ambiguous DB commit. Unreferenced files require operator reconciliation.
 const key=await storeMessengerBytes(bytes);
 const result=await runMessengerTransaction(actor,async(tx,uid)=>{
  if(signal.aborted||process.env.MESSENGER_MEDIA_ENABLED!=='true')throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  const c=await createMessengerConversationRepository(tx).detail(uid,cid);if(!c)throw new CommunityError('NOT_FOUND');
  const media=await tx.media_files.create({data:{uploaded_by:uid,original_name:name,storage_key:key,storage_provider:MESSENGER_MEDIA_PROVIDER,mime_type:mime,file_size:BigInt(bytes.length),visibility:'PRIVATE',status:'APPROVED'},select:{id:true}});
  const m=await tx.messages.create({data:{conversation_id:cid,sender_id:uid,message_type:'MEDIA',content:null},select:{id:true,conversation_id:true,sender_id:true,content:true,created_at:true,edited_at:true,deleted_at:true}});
  await tx.message_attachments.create({data:{message_id:m.id,media_id:media.id}});
  await tx.$executeRaw`UPDATE conversations SET updated_at=GREATEST(updated_at,${m.created_at}) WHERE id=${cid}`;
  if(process.env.MESSENGER_IN_APP_NOTICES_ENABLED==='true'){const {notifyMessengerRecipient}=await import('./messenger-notice.service.js');await notifyMessengerRecipient(tx,uid,cid);}
  await tx.audit_logs.create({data:{actor_id:uid,entity_type:'MESSAGE',entity_id:m.id,action:'MESSENGER_MEDIA_SEND',details:{conversationId:cid.toString()}},select:{id:true}});
  return {message:messengerMessageDto({...m,message_type:'MEDIA',attachment_id:media.id,attachment_name:name,attachment_mime:mime,attachment_size:BigInt(bytes.length)},uid),users:[uid.toString(),c.peerUserId.toString()]};
 });publishMessengerSignal(result.users,{kind:'changed',conversationId:cid.toString()});return result.message;
}
export async function getMessengerAttachment(actor:CommunityActor,params:unknown){
 if(!params||typeof params!=='object'||Object.keys(params).length!==3||!('conversationId' in params)||!('messageId' in params)||!('mediaId' in params))throw new CommunityError('INVALID_REQUEST_BODY');
 const cid=parseMessengerMessageParams({conversationId:params.conversationId});
 const mid=parseMessengerMessageParams({conversationId:params.messageId}),aid=parseMessengerMessageParams({conversationId:params.mediaId});
 return runMessengerReadTransaction(actor,async(tx,uid)=>{
  if(!await createMessengerConversationRepository(tx).detail(uid,cid))throw new CommunityError('NOT_FOUND');
  const rows=await tx.$queryRaw<{storage_key:string;file_size:bigint;mime_type:string;original_name:string}[]>`SELECT f.storage_key,f.file_size,f.mime_type,f.original_name FROM messages m JOIN message_attachments a ON a.message_id=m.id JOIN media_files f ON f.id=a.media_id WHERE m.id=${mid} AND m.conversation_id=${cid} AND m.message_type='MEDIA' AND m.deleted_at IS NULL AND f.id=${aid} AND f.uploaded_by=m.sender_id AND f.storage_provider=${MESSENGER_MEDIA_PROVIDER} AND f.visibility='PRIVATE' AND f.status='APPROVED' AND f.deleted_at IS NULL AND NOT EXISTS(SELECT 1 FROM message_user_visibility v WHERE v.message_id=m.id AND v.conversation_id=m.conversation_id AND v.user_id=${uid})`;
  const row=rows[0];if(!row||!isMessengerMime(row.mime_type)||!validMediaName(row.original_name))throw new CommunityError('NOT_FOUND');
  return {bytes:await readMessengerBytes(row.storage_key,row.file_size),mime:row.mime_type,name:row.original_name};
 });
}
