import {
  requireMessengerReadEnabled
} from "./messenger-conversation.service.js";

import type { Server } from 'socket.io';
import { authenticateSession } from '../auth/session.service.js';
import { isValidAccessTokenFormat } from '../auth/token.service.js';
import { validatePrincipalAccess } from '../../middlewares/authentication.middleware.js';
import { getDirectConversation, requireMessengerEnabled } from './messenger-conversation.service.js';
import { publishMessengerSignal, subscribeMessengerUser, type MessengerSignal } from './messenger-realtime.events.js';

const attached = new WeakSet<Server>();
// FIX-PROD-02.10C.1
export const messengerRealtimeEnabled = () => {

  const base =
    process.env.MESSENGER_REALTIME_ENABLED === "true" &&
    process.env.MESSENGER_ENABLED === "true" &&
    process.env.FRIENDSHIP_ENABLED === "true";

  if (!base) return false;

  if (process.env.NODE_ENV === "production") {
    return (
      process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
      process.env.PROD_MESSENGER_TRANSACTION_ENABLED === "true" &&
      process.env.PROD_MESSENGER_READ_ENABLED === "true" &&
      process.env.PROD_MESSENGER_REALTIME_ENABLED === "true"
    );
  }

  return ["development", "test"].includes(
    process.env.NODE_ENV ?? ""
  );
};
const validId = (value: unknown): value is string => typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value) && BigInt(value) <= 18446744073709551615n;
const object = (value: unknown): value is Record<string,unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

export function attachMessengerSocket(io: Server): void {
  if (!messengerRealtimeEnabled() || attached.has(io)) return;
  attached.add(io);
  const ns = io.of('/messenger');
  let handshakes = 0;
  async function authenticate(token: unknown) {
    if (!messengerRealtimeEnabled() || !isValidAccessTokenFormat(token)) throw Error('UNAUTHORIZED');
    if (process.env.NODE_ENV === "production") {
      requireMessengerReadEnabled();
    } else {
      requireMessengerEnabled();
    }
    const principal = await authenticateSession(token);
    validatePrincipalAccess(principal);
    if (principal.user.roles.includes('ADMIN') || !principal.permissions.includes('message.use')) throw Error('UNAUTHORIZED');
    return {kind:'AUTHENTICATED' as const,principal};
  }
  ns.use(async (socket,next)=>{
    if (handshakes >= 16 || ns.sockets.size >= 200) { next(Error('BUSY')); return; }
    handshakes++;
    try { const actor=await authenticate(socket.handshake.auth.token); socket.data.messengerUser=actor.principal.user.id; socket.data.messengerSession=actor.principal.session.id; next(); }
    catch { next(Error('UNAUTHORIZED')); }
    finally { handshakes--; }
  });
  ns.on('connection',socket=>{
    if (!messengerRealtimeEnabled() || ns.sockets.size > 200) { socket.disconnect(true); return; }
    const uid: string = socket.data.messengerUser;
    const sid: string = socket.data.messengerSession;
    const token: unknown = socket.handshake.auth.token;
    let stopped=false, busy=false, delivering=false, watched: string|null=null, generation=0;
    let lastInput=0, lastTyping=0, lastHeartbeat=Date.now();
    let pending: MessengerSignal[]=[];
    let release: (()=>void)|null=null;
    let timer: ReturnType<typeof setInterval>|undefined;
    async function fresh() {
      const a=await authenticate(token);
      if (a.principal.user.id!==uid || a.principal.session.id!==sid) throw Error('UNAUTHORIZED');
      return a;
    }
    function close() { if(stopped)return; stopped=true; generation++; watched=null; pending=[]; release?.(); clearInterval(timer); }
    function deny() { close(); socket.disconnect(true); }
    socket.once('disconnect',close);
    async function deliver() {
      if(delivering||stopped)return;
      delivering=true;
      try {
        while(!stopped && pending.length) {
          const s=pending.shift(); if(!s)break;
          const g=generation;
          if(s.kind==='typing' && watched!==s.conversationId)continue;
          const a=await fresh();
          // Recheck participant, friendship and blocking for every event. No blind room broadcast.
          try { await getDirectConversation(a,{conversationId:s.conversationId}); } catch { if(
            process.env.NODE_ENV === "production" ||
            s.kind !== "changed" ||
            process.env.MESSENGER_GROUP_ENABLED !== "true"
          ) continue;try{const {authorizeGroupSignal}=await import('./messenger-group.service.js');await authorizeGroupSignal(a,s.conversationId);}catch{continue;} }
          if(stopped||!socket.connected||!messengerRealtimeEnabled())break;
          if(s.kind==='changed')socket.emit('messenger:changed');
          else if(g===generation && watched===s.conversationId)socket.emit('messenger:typing',{conversationId:s.conversationId,typing:s.typing===true});
        }
      }catch{deny();}finally{delivering=false;}
    }
    release=subscribeMessengerUser(uid,s=>{
      if(stopped || (s.kind==='typing' && watched!==s.conversationId))return;
      // Coalesce per conversation/kind. Bounded best-effort queue; periodic REST refresh recovers drops.
      pending=pending.filter(x=>x.conversationId!==s.conversationId||x.kind!==s.kind);
      if(pending.length>=16)pending.shift();
      pending.push(s); void deliver();
    });
    if(!release){deny();return;}
    function acknowledge(ack: unknown, ok: boolean) { if(typeof ack==='function') { try { ack({ok}); } catch { /* disconnected client */ } } }
    function handle(payload: unknown,ack: unknown,kind:'watch'|'typing') {
      const now=Date.now();
      if(stopped||busy||now-lastInput<250){acknowledge(ack,false);return;}
      lastInput=now;
      if(!object(payload)){acknowledge(ack,false);return;}
      if(kind==='watch' && Object.keys(payload).length===1 && payload.conversationId===null){generation++;watched=null;acknowledge(ack,true);return;}
      const id=payload.conversationId;
      if(!validId(id)||Object.keys(payload).length!==(kind==='watch'?1:2)||
        (kind==='typing' && (typeof payload.typing!=='boolean'||watched!==id||now-lastTyping<1500))){acknowledge(ack,false);return;}
      const typing=payload.typing===true;
      if(kind==='watch'){generation++;watched=null;}
      else lastTyping=now;
      const g=generation;
      busy=true;
      void (async()=>{
        try {
          const a=await fresh();
          const c=await getDirectConversation(a,{conversationId:id});
          if(stopped||g!==generation||!messengerRealtimeEnabled()){acknowledge(ack,false);return;}
          if(kind==='watch')watched=id;
          else publishMessengerSignal([c.peer.userId],{kind:'typing',conversationId:id,typing});
          acknowledge(ack,true);
        }catch{acknowledge(ack,false);}finally{busy=false;}
      })();
    }
    socket.on('messenger:watch',(payload:unknown,ack:unknown)=>handle(payload,ack,'watch'));
    socket.on('messenger:typing',(payload:unknown,ack:unknown)=>handle(payload,ack,'typing'));
    timer=setInterval(()=>{
      if(stopped||busy||delivering)return;
      if(Date.now()-lastHeartbeat<15000)return;
      lastHeartbeat=Date.now(); busy=true;
      void (async()=>{try{const a=await fresh(); if(watched){const id=watched;try{await getDirectConversation(a,{conversationId:id});}catch{if(watched===id){generation++;watched=null;socket.emit('messenger:changed');}}}}catch{deny();}finally{busy=false;}})();
    },15000);
  });
}
