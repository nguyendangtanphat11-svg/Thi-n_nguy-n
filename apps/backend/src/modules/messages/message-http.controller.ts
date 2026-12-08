// 11.4.6 — test-only boundary. Never mount on the main API.
import { isAdvancedApiId as id, isAdvancedLimit, isAdvancedTimestamp as stamp } from '../advanced/advanced-validation.rules.js';
import { ADVANCED_PAGINATION } from '../advanced/advanced.constants.js';
import type { ConversationRunners, ConversationHttpIdentity, ConversationHttpInput } from '../conversations/conversation-http.controller.js';
import { createMessageQueryService } from './message-query.service.js';
import { createMessageWriteService, TEST_MESSAGE_TEXTS } from './message-write.service.js';
import { createMessageReadStatusService } from './message-read-status.service.js';
import { createMessageReportService, createMessageReportReviewService, TEST_REPORT_REASON, type ReportReviewRunner } from './message-report.service.js';
const base='/me/conversations/:conversationId/messages';
export const messageHttpRoutes=Object.freeze([
 {op:'list',method:'get',path:base,group:'read',permission:'message.use'},
 {op:'readStatus',method:'get',path:base+'/read-status',group:'read',permission:'message.use'},
 {op:'markRead',method:'patch',path:base+'/read-status',group:'interaction',permission:'message.use'},
 {op:'detail',method:'get',path:base+'/:messageId',group:'read',permission:'message.use'},
 {op:'send',method:'post',path:base,group:'interaction',permission:'message.use'},
 {op:'edit',method:'patch',path:base+'/:messageId',group:'interaction',permission:'message.use'},
 {op:'remove',method:'delete',path:base+'/:messageId',group:'interaction',permission:'message.use'},
 {op:'report',method:'post',path:base+'/:messageId/reports',group:'reportWrite',permission:'message.report'},
 {op:'queue',method:'get',path:'/admin/message-reports/queue',group:'read',permission:'message.review_report'},
 {op:'decide',method:'post',path:'/admin/message-reports/:reportId/decision',group:'moderation',permission:'message.review_report'},
] as const);
export type MessageOperation=typeof messageHttpRoutes[number]['op'];
export type MessageRunners=Pick<ConversationRunners,'read'|'lifecycle'> & {review?:ReportReviewRunner};
export function bindMessageServices(r:MessageRunners){return {query:createMessageQueryService(r.read),write:createMessageWriteService(r.lifecycle),read:createMessageReadStatusService(r.read,r.lifecycle),report:createMessageReportService(r.lifecycle),review:r.review?createMessageReportReviewService(r.review):null};}
export type MessageServices=ReturnType<typeof bindMessageServices>;
const memberOps=new Set<MessageOperation>(['send','edit','remove']);
const reviewOps=new Set<MessageOperation>(['queue','decide']);
export function messageHttpEnabled(op?:MessageOperation){
 const e=process.env;
 if(e.NODE_ENV!=='test'||e.CONVERSATION_MANAGEMENT_ENABLED!=='true'||e.MESSAGE_MANAGEMENT_ENABLED!=='true'||e.MESSAGE_HTTP_TEST_ENABLED!=='true')return false;
 if(op&&memberOps.has(op))return e.MESSAGE_WRITE_TEST_ENABLED==='true';
 if(op==='markRead')return e.CONVERSATION_LIFECYCLE_TEST_ENABLED==='true';
 if(op==='report'||(op&&reviewOps.has(op)))return e.MESSAGE_REPORT_ENABLED==='true';
 return true;
}
const error=(status:number,code:string,message:string)=>({status,body:{error:{code,message}}});
export const messageUnavailable=()=>error(404,'NOT_FOUND','Không tìm thấy tài nguyên.');
const invalid=()=>error(400,'VALIDATION_ERROR','Dữ liệu đầu vào không hợp lệ.');
const forbidden=()=>error(403,'FORBIDDEN','Bạn không có quyền thực hiện thao tác này.');
const failure=()=>error(503,'MESSAGE_UNAVAILABLE','Không thể thực hiện yêu cầu.');
function record(x:unknown,required:readonly string[],optional:readonly string[]=[]):x is Record<string,unknown>{return !!x&&typeof x==='object'&&!Array.isArray(x)&&[null,Object.prototype].includes(Object.getPrototypeOf(x))&&required.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>required.includes(k)||optional.includes(k));}
function page(x:unknown){if(!record(x,[],['limit','cursor'])||(Object.hasOwn(x,'limit')&&!isAdvancedLimit(x.limit))||(Object.hasOwn(x,'cursor')&&!id(x.cursor)))return null;return {limit:typeof x.limit==='string'?Number(x.limit):ADVANCED_PAGINATION.DEFAULT_LIMIT,cursor:typeof x.cursor==='string'?x.cursor:null};}
const version=(x:unknown)=>x===null||stamp(x);
const text=(x:unknown)=>TEST_MESSAGE_TEXTS.some(t=>t===x);
function allowed(op:MessageOperation,a:ConversationHttpIdentity){if(!id(a.userId)||!Array.isArray(a.roles)||!a.roles.length||!a.roles.every(r=>['ADMIN','USER','VOLUNTEER','SPONSOR','COORDINATOR'].includes(r))||!Array.isArray(a.permissions))return false;
 if(reviewOps.has(op))return a.roles.includes('ADMIN')&&a.permissions.includes('message.review_report');
 return !a.roles.includes('ADMIN')&&!a.permissions.includes('community.moderate')&&a.permissions.includes('message.use')&&(op!=='report'||a.permissions.includes('message.report'));}
const conceal=new Set(['Message query unavailable','Message repository unavailable','Message write unavailable','Message read status unavailable','Message report unavailable','Conversation repository unavailable','Conversation query unavailable','Conversation lifecycle unavailable']);
export async function executeMessageHttp(op:MessageOperation,a:ConversationHttpIdentity,input:ConversationHttpInput,services:()=>MessageServices):Promise<{status:number;body:unknown}>{
 if(!messageHttpRoutes.some(r=>r.op===op)||!messageHttpEnabled(op))return messageUnavailable();if(!allowed(op,a))return forbidden();
 const {params:p,query:q,body:b}=input;
 let cid='',mid='',rid='';
 if(op==='queue'){if(!record(p,[]))return invalid();}
 else if(op==='decide'){if(!record(p,['reportId'])||!id(p.reportId))return invalid();rid=p.reportId;}
 else {const target=['detail','edit','remove','report'].includes(op);if(!record(p,target?['conversationId','messageId']:['conversationId'])||!id(p.conversationId)||(target&&!id(p.messageId)))return invalid();cid=p.conversationId;mid=typeof p.messageId==='string'?p.messageId:'';}
 const pagination=op==='list'||op==='queue'?page(q):null;
 if(op==='list'||op==='queue'){if(!pagination)return invalid();}else if(!record(q,[]))return invalid();
 if(['list','detail','readStatus','queue'].includes(op)&&b!==undefined)return invalid();
 if(op==='send'&&(!record(b,['content'],['replyToId'])||!text(b.content)||(Object.hasOwn(b,'replyToId')&&!id(b.replyToId))))return invalid();
 if(op==='edit'&&(!record(b,['content','expectedEditedAt'])||!text(b.content)||!version(b.expectedEditedAt)))return invalid();
 if(op==='remove'&&(!record(b,['expectedEditedAt'])||!version(b.expectedEditedAt)))return invalid();
 if(op==='markRead'&&(!record(b,['messageId'])||!id(b.messageId)))return invalid();
 if(op==='report'&&(!record(b,['reason','expectedEditedAt'])||b.reason!==TEST_REPORT_REASON||!version(b.expectedEditedAt)))return invalid();
 if(op==='decide'&&(!record(b,['decision','expectedCreatedAt'])||!['UPHELD','DISMISSED'].some(x=>x===b.decision)||!stamp(b.expectedCreatedAt)))return invalid();
 try{const s=services();let result:unknown;switch(op){
 case 'list':result=await s.query.list(cid,pagination!);break;
 case 'detail':result=await s.query.detail(cid,mid);break;
 case 'readStatus':result=await s.read.get(cid);break;
 case 'markRead':result=await s.read.markRead(cid,b);break;
 case 'send':result=await s.write.send(cid,b);break;
 case 'edit':result=await s.write.edit(cid,mid,b);break;
 case 'remove':result=await s.write.remove(cid,mid,b);break;
 case 'report':result=await s.report.submit(cid,mid,b);break;
 case 'queue':if(!s.review)return messageUnavailable();result=await s.review.queue(pagination);break;
 case 'decide':if(!s.review)return messageUnavailable();result=await s.review.decide(rid,b);break;
 default:return messageUnavailable();}
 return result===null?messageUnavailable():{status:op==='send'||op==='report'?201:200,body:result};
 }catch(e){return e instanceof Error&&conceal.has(e.message)?messageUnavailable():failure();}
}
