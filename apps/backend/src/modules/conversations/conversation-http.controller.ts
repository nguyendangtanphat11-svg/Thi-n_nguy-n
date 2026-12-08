// 11.3.5 — unmounted HTTP boundary for synthetic fixtures only.
// The caller supplies server-authenticated identity and independently reviewed
// isolated transaction runners; no HTTP field may supply either.
import { ADVANCED_PAGINATION } from '../advanced/advanced.constants.js';
import { isAdvancedApiId, isAdvancedLimit, isAdvancedTimestamp } from '../advanced/advanced-validation.rules.js';
import { createConversationQueryService, type ConversationReadRunner } from './conversation-query.service.js';
import { createControlledConversationService, type ConversationCreateRunner } from './conversation-create.service.js';
import { createConversationLifecycleService, type ConversationLifecycleRunner } from './conversation-lifecycle.service.js';

export const conversationHttpRoutes = Object.freeze([
  {operation:'list',method:'get',path:'/me/conversations',body:'none'},
  {operation:'detail',method:'get',path:'/me/conversations/:conversationId',body:'none'},
  {operation:'create',method:'post',path:'/me/conversations',body:'json'},
  {operation:'markRead',method:'patch',path:'/me/conversations/:conversationId/read',body:'json'},
  {operation:'mute',method:'patch',path:'/me/conversations/:conversationId/mute',body:'json'},
  {operation:'leave',method:'post',path:'/me/conversations/:conversationId/leave',body:'none'},
  {operation:'close',method:'post',path:'/me/conversations/:conversationId/close',body:'json'},
] as const);
export type ConversationOperation=typeof conversationHttpRoutes[number]['operation'];
export type ConversationHttpIdentity=Readonly<{userId:string; roles:readonly string[]; permissions:readonly string[]}>;
export type ConversationHttpInput=Readonly<{params:unknown;query:unknown;body:unknown}>;
export type ConversationRunners=Readonly<{read:ConversationReadRunner;create:ConversationCreateRunner;lifecycle:ConversationLifecycleRunner}>;
export type ConversationHttpServices=Readonly<{
  query:ReturnType<typeof createConversationQueryService>;
  creation:ReturnType<typeof createControlledConversationService>;
  lifecycle:ReturnType<typeof createConversationLifecycleService>;
}>;
export function bindConversationHttpServices(runners:ConversationRunners):ConversationHttpServices {
  return {query:createConversationQueryService(runners.read),creation:createControlledConversationService(runners.create),lifecycle:createConversationLifecycleService(runners.lifecycle)};
}
export type ConversationHttpResult=Readonly<{status:number;body?:unknown}>;
const fail=(status:number,code:string,message:string):ConversationHttpResult=>({status,body:{error:{code,message}}});
export const conversationUnavailable=()=>fail(404,'NOT_FOUND','Không tìm thấy tài nguyên.');
const invalid=()=>fail(400,'VALIDATION_ERROR','Dữ liệu đầu vào không hợp lệ.');
const forbidden=()=>fail(403,'FORBIDDEN','Bạn không có quyền thực hiện thao tác này.');
const unavailable=()=>fail(503,'CONVERSATION_UNAVAILABLE','Không thể thực hiện yêu cầu.');
export function conversationHttpEnabled(operation?:ConversationOperation):boolean {
  if(process.env.NODE_ENV!=='test'||process.env.CONVERSATION_MANAGEMENT_ENABLED!=='true'||process.env.CONVERSATION_HTTP_TEST_ENABLED!=='true')return false;
  if(operation==='create')return process.env.CONVERSATION_CREATION_TEST_ENABLED==='true';
  if(operation==='markRead'||operation==='mute'||operation==='leave'||operation==='close')return process.env.CONVERSATION_LIFECYCLE_TEST_ENABLED==='true';
  return true;
}
function record(value:unknown,keys:readonly string[]):value is Record<string,unknown>{
  if(typeof value!=='object'||value===null||Array.isArray(value))return false;
  const proto=Object.getPrototypeOf(value);if(proto!==null&&proto!==Object.prototype)return false;
  return Object.keys(value).every(k=>keys.includes(k));
}
function exact(value:unknown,keys:readonly string[]):value is Record<string,unknown>{return record(value,keys)&&keys.every(k=>Object.hasOwn(value,k));}
function identityAllowed(identity:ConversationHttpIdentity):boolean{
  return isAdvancedApiId(identity.userId)&&Array.isArray(identity.roles)&&identity.roles.length>0&&identity.roles.every(r=>['USER','VOLUNTEER','SPONSOR','COORDINATOR'].includes(r))&&Array.isArray(identity.permissions)&&identity.permissions.includes('message.use')&&!identity.permissions.includes('community.moderate');
}
// Service errors are intentionally not exposed. Known concealment outcomes get
// the same 404 as absent data; unknown infrastructure errors get fixed 503.
const concealedErrors=new Set(['Conversation query unavailable','Conversation repository unavailable','Conversation creation unavailable','Conversation lifecycle unavailable']);
export async function executeConversationHttp(operation:ConversationOperation,identity:ConversationHttpIdentity,input:ConversationHttpInput,services:()=>ConversationHttpServices):Promise<ConversationHttpResult>{
  if(!conversationHttpRoutes.some(r=>r.operation===operation)||!conversationHttpEnabled(operation))return conversationUnavailable();
  if(!identityAllowed(identity))return forbidden();
  const {params,query,body}=input;
  if(operation==='list'){
    if(!exact(params,[])||!record(query,['limit','cursor'])||body!==undefined)return invalid();
    if(Object.hasOwn(query,'limit')&&!isAdvancedLimit(query.limit)||Object.hasOwn(query,'cursor')&&!isAdvancedApiId(query.cursor))return invalid();
    const limit=query.limit===undefined?ADVANCED_PAGINATION.DEFAULT_LIMIT:Number(query.limit);
    const cursor=typeof query.cursor==='string'?query.cursor:null;
    try{return {status:200,body:await services().query.list({limit,cursor})};}catch(e){return serviceError(e);}
  }
  if(!exact(query,[]))return invalid();
  if(operation==='create'){
    if(!exact(params,[])||!exact(body,['referenceType','referenceId'])||body.referenceType!=='SUPPORT'||!isAdvancedApiId(body.referenceId))return invalid();
    const payload={referenceType:'SUPPORT',referenceId:body.referenceId};
    try{return {status:201,body:await services().creation.create(payload)};}catch(e){return serviceError(e);}
  }
  if(!exact(params,['conversationId'])||!isAdvancedApiId(params.conversationId))return invalid();
  const id=params.conversationId;
  if((operation==='detail'||operation==='leave')&&body!==undefined)return invalid();
  if(operation==='markRead'&&(!exact(body,['messageId'])||!isAdvancedApiId(body.messageId)))return invalid();
  if(operation==='mute'&&(!exact(body,['mutedUntil'])||(body.mutedUntil!==null&&!isAdvancedTimestamp(body.mutedUntil))))return invalid();
  if(operation==='close'&&(!exact(body,['expectedUpdatedAt'])||!isAdvancedTimestamp(body.expectedUpdatedAt)))return invalid();
  try{
    const s=services();
    switch(operation){
      case 'detail':{const detail=await s.query.detail(id);return detail===null?conversationUnavailable():{status:200,body:detail};}
      case 'markRead':return {status:200,body:await s.lifecycle.markRead(id,body)};
      case 'mute':return {status:200,body:await s.lifecycle.mute(id,body)};
      case 'leave':await s.lifecycle.leave(id);return {status:204};
      case 'close':await s.lifecycle.close(id,body);return {status:204};
      default:return conversationUnavailable();
    }
  }catch(e){return serviceError(e);}
}
function serviceError(e:unknown):ConversationHttpResult {
  return e instanceof Error&&concealedErrors.has(e.message)?conversationUnavailable():unavailable();
}
