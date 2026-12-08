import { useEffect, useRef, useCallback } from 'react';
import { io, type Socket } from 'socket.io-client';
import { sessionManager } from '../auth/session-manager';

export interface MessengerRealtimeCallbacks {
  onChanged: () => void;
  onTyping: (typing: boolean) => void;
}
// One owner per workspace. REST remains authoritative; callers should abort stale REST requests.
export function useMessengerRealtime(scope: string, conversationId: string|null, callbacks: MessengerRealtimeCallbacks) {
  const callbacksRef=useRef(callbacks); callbacksRef.current=callbacks;
  const watchedRef=useRef(conversationId); watchedRef.current=conversationId;
  const watchRef=useRef<()=>void>(()=>{});
  const sendRef=useRef<(typing:boolean)=>void>(()=>{});
  useEffect(()=>{
    if (
      import.meta.env.VITE_MESSENGER_REALTIME_ENABLED !== "true" ||
      !scope
    ) return;

    const realtimeOrigin = productionRealtimeOrigin();
    let disposed=false, generation=0, socket:Socket|undefined, tokenValue:string|undefined;
    let retry:ReturnType<typeof setTimeout>|undefined, watchRetry:ReturnType<typeof setTimeout>|undefined;
    let typingExpiry:ReturnType<typeof setTimeout>|undefined, changeTimer:ReturnType<typeof setTimeout>|undefined;
    let confirmedWatch:string|null=null, watchGeneration=0, lastTyping=0;
    const active=()=>{const a=sessionManager.getSnapshot().auth;return !disposed && a.status==='authenticated' && a.sessionId===scope;};
    const resetTyping=()=>{clearTimeout(typingExpiry);callbacksRef.current.onTyping(false);};
    const changed=()=>{if(!active()||changeTimer!==undefined)return;changeTimer=setTimeout(()=>{changeTimer=undefined;if(active())callbacksRef.current.onChanged();},250);};
    const close=()=>{watchGeneration++;confirmedWatch=null;clearTimeout(watchRetry);watchRetry=undefined;socket?.removeAllListeners();socket?.disconnect();socket=undefined;tokenValue=undefined;resetTyping();};
    const watch=()=>{
      const g=++watchGeneration;const id=watchedRef.current;confirmedWatch=null;clearTimeout(watchRetry);watchRetry=undefined;resetTyping();
      const s=socket;if(!s?.connected||!active())return;
      s.timeout(5000).emit('messenger:watch',{conversationId:id},(error:unknown,result:unknown)=>{
        if(!active()||socket!==s||g!==watchGeneration)return;
        if(!error && result && typeof result==='object' && 'ok' in result && result.ok===true){confirmedWatch=id;return;}
        watchRetry=setTimeout(watch,10000);
      });
    };
    watchRef.current=watch;
    sendRef.current=(typing)=>{const id=watchedRef.current;const now=Date.now();if(!active()||!socket?.connected||!id||confirmedWatch!==id||now-lastTyping<1600)return;lastTyping=now;socket.emit('messenger:typing',{conversationId:id,typing});};
    const schedule=()=>{if(!active()||retry!==undefined)return;retry=setTimeout(()=>{retry=undefined;void connect();},10000);};
    async function connect(){

      if (realtimeOrigin === null) return;

      const g=++generation;if(!active()){close();return;}
      try{
        const token=await sessionManager.getAccessToken();if(!active()||g!==generation)return;
        if(socket&&tokenValue===token&&(socket.connected||socket.active))return;
        close();tokenValue=token;
        const s=io(`${realtimeOrigin}/messenger`,{auth:{token},autoConnect:false,reconnection:false});socket=s;
        s.on('connect',()=>{if(socket!==s||!active())return;watch();changed();});
        s.on('messenger:changed',()=>{if(socket===s)changed();});
        s.on('messenger:typing',(payload:unknown)=>{
          if(socket!==s||!active()||!payload||typeof payload!=='object'||!('conversationId' in payload)||!('typing' in payload)||payload.conversationId!==watchedRef.current||typeof payload.typing!=='boolean')return;
          clearTimeout(typingExpiry);callbacksRef.current.onTyping(payload.typing);if(payload.typing)typingExpiry=setTimeout(resetTyping,4500);
        });
        s.on('disconnect',()=>{if(socket===s){watchGeneration++;confirmedWatch=null;clearTimeout(watchRetry);watchRetry=undefined;resetTyping();schedule();}});s.on('connect_error',schedule);s.connect();
      }catch{schedule();}
    }
    const unsubscribe=sessionManager.subscribe(()=>{void connect();});void connect();
    // Recover missed events and reconnect gaps, even if realtime server is unavailable.
    const poll=setInterval(changed,20000);
    return()=>{disposed=true;generation++;unsubscribe();clearInterval(poll);clearTimeout(retry);clearTimeout(changeTimer);close();watchRef.current=()=>{};sendRef.current=()=>{};};
  },[scope]);
  useEffect(()=>{watchRef.current();},[conversationId]);
  return useCallback((typing:boolean)=>sendRef.current(typing),[]);
}


// FIX-PROD-02.10C.1
function productionRealtimeOrigin(): string | null {

  if (!import.meta.env.PROD) return "";

  if (
    import.meta.env.VITE_PROD_REALTIME_ENABLED !== "true"
  ) return null;

  const configured =
    import.meta.env.VITE_PROD_REALTIME_ORIGIN;

  if (typeof configured !== "string") return null;

  try {

    const url = new URL(configured.trim());

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== "/"
    ) return null;

    return url.origin;

  } catch {

    return null;
  }
}
