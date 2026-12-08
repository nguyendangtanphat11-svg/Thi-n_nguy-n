import type {Server} from 'socket.io';
import {authenticateSession} from '../auth/session.service.js';
import {isValidAccessTokenFormat} from '../auth/token.service.js';
import {createConversationPrismaTestRunnerFactory} from '../conversations/conversation-prisma-test.adapter.js';
import {createMessagingTestSession,messagingRealtimeTestEnabled} from './messaging-test-session.js';
import {currentMessagingManifest,createMessagingFixtureSource} from './messaging-runtime.source.js';
import {manifestActor} from './messaging-runtime.manifest.js';
export function attachMessagingRuntimeSocket(io:Server):void{
 const m=currentMessagingManifest();if(!m||!messagingRealtimeTestEnabled())return;
 const namespace=io.of('/messaging-test');
 async function authenticate(token:unknown){if(!messagingRealtimeTestEnabled()||!currentMessagingManifest()||!isValidAccessTokenFormat(token))throw Error('UNAUTHORIZED');const p=await authenticateSession(token);if(!manifestActor(m!,BigInt(p.user.id))||p.user.roles.includes('ADMIN')||!p.permissions.includes('message.use'))throw Error('UNAUTHORIZED');return p;}
 namespace.use(async(socket,next)=>{try{await authenticate(socket.handshake.auth.token);next();}catch{next(Error('UNAUTHORIZED'));}});
 namespace.on('connection',socket=>{
  let stopped=false;let timer:ReturnType<typeof setTimeout>|undefined;let close:()=>void=()=>{};
  socket.once('disconnect',()=>{stopped=true;clearTimeout(timer);close();});
  // No room joining, client-driven recipients or message payloads over sockets.
  void (async()=>{try{
   const token:unknown=socket.handshake.auth.token;const p=await authenticate(token);if(stopped)return;
   const {read}=createConversationPrismaTestRunnerFactory(createMessagingFixtureSource(m))(p);
   const session=createMessagingTestSession({runner:read,fixtureConversationId:m.conversationId,authenticate:async()=>{try{const a=await authenticate(token);return {userId:a.user.id,sessionId:a.session.id};}catch{return null;}},invalidate:event=>{if(!stopped&&socket.connected)socket.emit(event);}});close=session.close;
   async function poll(){if(stopped)return;const result=await session.tick();if(stopped)return;if(result==='closed'){socket.disconnect(true);return;}timer=setTimeout(()=>{void poll();},10000);}
   await poll();
  }catch{if(!stopped)socket.disconnect(true);}})();
 });
}
