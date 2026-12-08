// 11.5.1–11.5.3 — isolated synchronization prototype. Not a live Socket.IO
// namespace. A server-owned harness supplies authentication and the one fixture
// conversation; clients cannot join rooms, set a target, send or subscribe.
import { isAdvancedActorActive } from '../advanced/advanced-access.policy.js';
import { isAdvancedApiId } from '../advanced/advanced-validation.rules.js';
import type { ConversationReadRunner } from '../conversations/conversation-query.service.js';
import { authorizeMessageRead, readMessageCandidatePage } from '../messages/message.repository.js';
export const MESSAGING_TEST_EVENT='messages:changed' as const;
export type TestSessionIdentity=Readonly<{userId:string;sessionId:string}>;
export type TestSessionDependencies=Readonly<{
 // Fresh server authentication, not a claimed identity or a client payload.
 authenticate:()=>Promise<TestSessionIdentity|null>;
 runner:ConversationReadRunner;
 // Fixed, independently selected synthetic fixture; no client subscription.
 fixtureConversationId:string;
 invalidate:(event:typeof MESSAGING_TEST_EVENT)=>void;
}>;
export function messagingRealtimeTestEnabled(){const e=process.env;return e.NODE_ENV==='test'&&e.CONVERSATION_MANAGEMENT_ENABLED==='true'&&e.MESSAGE_MANAGEMENT_ENABLED==='true'&&e.MESSAGING_REALTIME_ENABLED==='true'&&e.MESSAGING_REALTIME_TEST_ENABLED==='true';}
function denied():never{throw Error('Messaging realtime test unavailable');}
function identity(x:TestSessionIdentity|null):x is TestSessionIdentity{return !!x&&isAdvancedApiId(x.userId)&&isAdvancedApiId(x.sessionId);}
function same(a:TestSessionIdentity,b:TestSessionIdentity){return a.userId===b.userId&&a.sessionId===b.sessionId;}
export function createMessagingTestSession(d:TestSessionDependencies){
 if(!messagingRealtimeTestEnabled()||!isAdvancedApiId(d.fixtureConversationId))return denied();
 const cid=BigInt(d.fixtureConversationId);let bound:TestSessionIdentity|null=null;let baseline:string|null=null;let closed=false;let busy=false;
 function close(){closed=true;baseline=null;bound=null;}
 async function tick():Promise<'baseline'|'unchanged'|'changed'|'closed'|'busy'>{
  if(closed)return 'closed';if(busy)return 'busy';busy=true;
  try{
   if(!messagingRealtimeTestEnabled())return denied();
   const a=await d.authenticate();if(closed||!identity(a)||(bound&&!same(bound,a)))return denied();
   const current={userId:a.userId,sessionId:a.sessionId};
   const snapshot=await d.runner.withAuthorizedRead(async c=>{
    if(!messagingRealtimeTestEnabled()||!isAdvancedActorActive(c.actor,c.now)||c.actor.userId.toString()!==current.userId||c.actor.sessionId.toString()!==current.sessionId||c.actor.roles.includes('ADMIN')||!c.actor.permissions.includes('message.use'))return denied();
    const facts=await authorizeMessageRead(c,cid);if(!facts)return denied();
    const page=await readMessageCandidatePage(c,cid,{limit:100,cursor:null});
    // A bounded preview window, not full-history event delivery. No raw text,
    // recipient ID, read receipt or attachment is serialized to the transport.
    return JSON.stringify([facts.conversation.status,facts.conversation.updatedAt.toISOString(),page.items.map(m=>[m.id.toString(),m.editedAt?.toISOString()??null,m.deletedAt?.toISOString()??null]),page.scanCursor]);
   });
   const refreshed=await d.authenticate();if(closed||!messagingRealtimeTestEnabled()||!identity(refreshed)||!same(current,refreshed))return denied();
   bound=current;
   if(baseline===null){baseline=snapshot;return 'baseline';}
   if(baseline===snapshot)return 'unchanged';
   baseline=snapshot;d.invalidate(MESSAGING_TEST_EVENT);return 'changed';
  }catch{close();return 'closed';}finally{busy=false;}
 }
 return {tick,close,isClosed:()=>closed};
}
