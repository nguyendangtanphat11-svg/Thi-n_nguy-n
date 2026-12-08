import {useEffect,useRef,useState,type RefObject} from 'react';
import {readingApi,type ReadState} from './reading-api';
import type {ChatMessage} from './message-api';
const at=(v:string|null|undefined)=>v?Date.parse(v):-Infinity;
function later(a:string|null,b:string|null){return at(a)>=at(b)?a:b;}
export function useReadReceipt(scope:string,id:string,revision:number,messages:ChatMessage[],ready:boolean,scroll:RefObject<HTMLDivElement|null>){
 const [state,setState]=useState<ReadState|null>(null);
 const last=useRef<ReadState|null>(null);
 function accept(v:ReadState){const old=last.current;const next=old?.conversationId===v.conversationId?{...v,myReadAt:later(old.myReadAt,v.myReadAt),peerReadAt:later(old.peerReadAt,v.peerReadAt)}:v;last.current=next;setState(next);}
 useEffect(()=>{last.current=null;setState(null);},[scope,id]);
 useEffect(()=>{if(!ready){last.current=null;setState(null);return;}const c=new AbortController();void readingApi.state(scope,id,c.signal).then(v=>{if(!c.signal.aborted)accept(v);}).catch(()=>{if(!c.signal.aborted){last.current=null;setState(null);}});return()=>c.abort();},[scope,id,revision,ready]);
 useEffect(()=>{
  if(!ready||state?.conversationId!==id)return;
  const el=scroll.current;if(!el)return;
  const c=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined,busy=false;
  function schedule(){clearTimeout(timer);if(busy||c.signal.aborted)return;timer=setTimeout(()=>{
   if(c.signal.aborted||busy||document.visibilityState!=='visible'||!document.hasFocus()||!el?.isConnected)return;
   const box=el.getBoundingClientRect();if(!box.width||!box.height)return;
   const latest=[...messages].reverse().find(m=>!m.isMine&&!m.deletedAt);if(!latest||at(latest.createdAt)<=at(last.current?.myReadAt))return;
   const node=el.querySelector<HTMLElement>(`[data-message-id="${latest.id}"]`);if(!node)return;
   const rect=node.getBoundingClientRect();if(rect.bottom>box.bottom+1||rect.bottom<=box.top||rect.top>=box.bottom||rect.bottom>window.innerHeight||rect.top<0)return;
   busy=true;void readingApi.mark(scope,id,latest.id,c.signal).then(v=>{if(!c.signal.aborted)accept(v);}).catch(()=>{/* Next revision can retry. Never report a failed read as success. */}).finally(()=>{busy=false;});
  },600);}
  el.addEventListener('scroll',schedule,{passive:true});document.addEventListener('visibilitychange',schedule);window.addEventListener('focus',schedule);schedule();
  return()=>{c.abort();clearTimeout(timer);el.removeEventListener('scroll',schedule);document.removeEventListener('visibilitychange',schedule);window.removeEventListener('focus',schedule);};
 },[scope,id,revision,messages,ready,state?.conversationId,scroll]);
 const seen=ready&&state?.conversationId===id?[...messages].reverse().find(m=>m.isMine&&!m.deletedAt&&at(m.createdAt)<=at(state.peerReadAt)):undefined;
 return seen?.id??null;
}
