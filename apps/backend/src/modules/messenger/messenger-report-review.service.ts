import {getPrismaClient} from '../../config/prisma.js';
import type {Prisma} from '../../generated/prisma/client.js';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {requireCommunityActionSession} from '../community/community-action-session.repository.js';
import {mapPostDatabaseError} from '../posts/post-error.policy.js';
import {REPORT_REASONS,evidenceStatus,reviewRevision,reviewDto,type ReviewRow,type ReportReason} from './messenger-report-review.policy.js';
// PROD-03.2C.2C
export function messengerReportReviewEnabled():boolean{
 if(process.env.MESSENGER_REPORT_REVIEW_ENABLED!=='true')return false;

 if(process.env.NODE_ENV==='production'){
  return process.env.MESSENGER_ENABLED==='true' &&
   process.env.FRIENDSHIP_ENABLED==='true' &&
   process.env.PROD_COMMUNITY_READ_ENABLED==='true' &&
   process.env.PROD_MESSENGER_TRANSACTION_ENABLED==='true' &&
   process.env.PROD_MESSENGER_READ_ENABLED==='true' &&
   process.env.PROD_MESSENGER_WRITE_ENABLED==='true';
 }

 return ['development','test'].includes(process.env.NODE_ENV??'');
}

const flag=()=>{
 if(!messengerReportReviewEnabled()){
  throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
 }
};
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
function id(x:unknown){if(typeof x!=='string'||!/^[1-9][0-9]{0,19}(?![\s\S])/u.test(x)||BigInt(x)>18446744073709551615n)throw new CommunityError('INVALID_REQUEST_BODY');return BigInt(x);}
async function admin<T>(actor:CommunityActor,work:(tx:Prisma.TransactionClient,uid:bigint)=>Promise<T>){flag();try{return await getPrismaClient().$transaction(async tx=>{
 async function verify(){const {principal:p}=await requireCommunityActionSession(tx,actor);const mfa=p.mfaVerifiedAt?Date.parse(p.mfaVerifiedAt):NaN;if(!p.user.roles.includes('ADMIN')||!p.permissions.includes('message.review_report')||!Number.isFinite(mfa)||mfa>Date.now())throw new CommunityError('FORBIDDEN');return BigInt(p.user.id);}
 const uid=await verify();const result=await work(tx,uid);if(await verify()!==uid)throw new CommunityError('FORBIDDEN');flag();return result;
 },{isolationLevel:process.env.NODE_ENV==='production'?'ReadCommitted':'Serializable'});}catch(e){throw mapPostDatabaseError(e);}}
// Only positive runtime registry + valid DIRECT membership + allowlisted report reason.
// No generic message inspection or conversation history endpoint.
async function load(tx:Prisma.TransactionClient,uid:bigint,rid:bigint){
 const rows=await tx.$queryRaw<ReviewRow[]>`SELECT r.id,r.reason,r.created_at,r.message_id,r.conversation_id,r.reporter_id,m.sender_id,m.message_type,m.content,m.edited_at,m.deleted_at FROM message_reports r JOIN messenger_conversations mc ON mc.conversation_id=r.conversation_id JOIN direct_conversation_pairs d ON d.conversation_id=mc.conversation_id JOIN conversations c ON c.id=mc.conversation_id JOIN messages m ON m.id=r.message_id AND m.conversation_id=c.id WHERE r.id=${rid} AND r.status='PENDING' AND r.reviewed_by IS NULL AND r.reviewed_at IS NULL AND r.reason IN ('SPAM','HARASSMENT','THREAT','FRAUD','OTHER') AND c.type='DIRECT' AND c.support_request_id IS NULL AND c.resource_request_id IS NULL AND c.handover_id IS NULL AND r.reporter_id IN (d.user_low_id,d.user_high_id) AND m.sender_id IN (d.user_low_id,d.user_high_id) AND m.sender_id<>r.reporter_id AND m.sender_id<>${uid} AND r.reporter_id<>${uid} AND m.message_type IN ('TEXT','MEDIA') FOR UPDATE`;
 const row=rows[0];if(rows.length!==1||!row||!REPORT_REASONS.includes(row.reason))throw new CommunityError('NOT_FOUND');return row;
}
export async function listMessengerReports(actor:CommunityActor,query:unknown){
 if(!object(query)||Object.keys(query).some(k=>k!=='cursor'))throw new CommunityError('INVALID_REQUEST_BODY');const before=query.cursor===undefined?0n:id(query.cursor);
 return admin(actor,async(tx,uid)=>{const rows=await tx.$queryRaw<{id:bigint;reason:ReportReason;created_at:Date}[]>`SELECT r.id,r.reason,r.created_at FROM message_reports r JOIN messenger_conversations mc ON mc.conversation_id=r.conversation_id JOIN direct_conversation_pairs d ON d.conversation_id=mc.conversation_id JOIN conversations c ON c.id=mc.conversation_id JOIN messages m ON m.id=r.message_id AND m.conversation_id=c.id WHERE r.status='PENDING' AND r.reviewed_by IS NULL AND r.reviewed_at IS NULL AND r.reason IN ('SPAM','HARASSMENT','THREAT','FRAUD','OTHER') AND c.type='DIRECT' AND c.support_request_id IS NULL AND c.resource_request_id IS NULL AND c.handover_id IS NULL AND r.reporter_id IN (d.user_low_id,d.user_high_id) AND m.sender_id IN (d.user_low_id,d.user_high_id) AND m.sender_id<>r.reporter_id AND m.sender_id<>${uid} AND r.reporter_id<>${uid} AND m.message_type IN ('TEXT','MEDIA') AND (${before}=0 OR r.id<${before}) ORDER BY r.id DESC LIMIT 21`;const items=rows.slice(0,20).map(r=>({id:r.id.toString(),reason:r.reason,createdAt:r.created_at.toISOString()}));return {items,nextCursor:rows.length>20?items.at(-1)?.id??null:null};});
}
function param(params:unknown){if(!object(params)||Object.keys(params).length!==1)throw new CommunityError('INVALID_REQUEST_BODY');return id(params.reportId);}
export async function getMessengerReport(actor:CommunityActor,params:unknown){const rid=param(params);return admin(actor,async(tx,uid)=>{const r=await load(tx,uid,rid);await tx.audit_logs.create({data:{actor_id:uid,entity_type:'MESSAGE_REPORT',entity_id:rid,action:'MESSENGER_REPORT_INSPECT'},select:{id:true}});return reviewDto(r);});}
export async function decideMessengerReport(actor:CommunityActor,params:unknown,body:unknown){const rid=param(params);if(!object(body)||Object.keys(body).length!==2||(body.decision!=='UPHELD'&&body.decision!=='DISMISSED')||typeof body.revision!=='string'||!/^[0-9a-f]{64}(?![\s\S])/u.test(body.revision))throw new CommunityError('INVALID_REQUEST_BODY');const decision=body.decision,revision=body.revision;
 return admin(actor,async(tx,uid)=>{const r=await load(tx,uid,rid);if(reviewRevision(r)!==revision)throw new CommunityError('CONFLICT');const evidence=evidenceStatus(r);if(decision==='UPHELD'&&evidence!=='AVAILABLE')throw new CommunityError('CONFLICT');const note=evidence==='AVAILABLE'?'Đã xem xét tin nhắn được báo cáo.':'Không thể xác minh nội dung gốc từ dữ liệu hiện tại.';const count=await tx.$executeRaw`UPDATE message_reports SET status=${decision},reviewed_by=${uid},reviewed_at=CURRENT_TIMESTAMP,review_note=${note} WHERE id=${rid} AND status='PENDING' AND reviewed_by IS NULL AND reviewed_at IS NULL`;if(count!==1)throw new CommunityError('CONFLICT');await tx.audit_logs.create({data:{actor_id:uid,entity_type:'MESSAGE_REPORT',entity_id:rid,action:'MESSENGER_REPORT_'+decision},select:{id:true}});return {id:rid.toString(),status:decision};});
}
