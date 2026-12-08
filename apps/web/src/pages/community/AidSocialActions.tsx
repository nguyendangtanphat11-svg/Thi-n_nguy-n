import {useEffect,useRef,useState,type ReactNode} from 'react';
import {request} from '../../features/community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';
type State={liked:boolean;saved:boolean;likeCount:number};
function parse(value:unknown):State{
 if(!value||typeof value!=='object'||!('liked' in value)||typeof value.liked!=='boolean'||!('saved' in value)||typeof value.saved!=='boolean'||!('likeCount' in value)||typeof value.likeCount!=='number'||!Number.isSafeInteger(value.likeCount)||value.likeCount<0)throw new Error('Phản hồi tương tác không hợp lệ.');
 return {liked:value.liked,saved:value.saved,likeCount:value.likeCount};
}
export function AidSocialActions({scope,kind,id,children}:{scope:string|null;kind:'support'|'resource';id:string;children:ReactNode}){
 const path='/mutual-aid/'+kind+'/'+id+'/interactions';
 const [state,setState]=useState<State>();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 useEffect(()=>{
  setState(undefined);setError('');setBusy(false);lock.current=false;
  if(!scope)return;
  const controller=new AbortController();
  void request(path,scope,'GET',undefined,controller.signal).then(value=>{if(!controller.signal.aborted)setState(parse(value));}).catch(e=>{if(!controller.signal.aborted)setError(getApiErrorMessage(e));});
  return()=>controller.abort();
 },[scope,path]);
 async function change(action:'LIKE'|'SAVE'){
  if(!scope||!state||lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{setState(parse(await request(path,scope,'POST',{action,active:action==='LIKE'?!state.liked:!state.saved})));}
  catch(e){setError(getApiErrorMessage(e));}
  finally{setBusy(false);lock.current=false;}
 }
 return <>
  {state&&<div className="aidv53-count" aria-live="polite">{state.likeCount} lượt thích</div>}
  <footer className="aidv53-actions">
   {scope&&<button data-cc-aid-like="true" type="button" disabled={!state||busy} aria-pressed={state?.liked??false} onClick={()=>void change('LIKE')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v11H3V10h4Zm0 10h11a2 2 0 0 0 2-1.6l1.3-7A2 2 0 0 0 19.3 9H15V5a2 2 0 0 0-4-.6L7 10Z"/></svg>Thích</button>}
   {children}
   {scope&&<button type="button" disabled={!state||busy} aria-pressed={state?.saved??false} onClick={()=>void change('SAVE')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>{state?.saved?'Đã lưu':'Lưu'}</button>}
  </footer>
  {error&&<small className="aidv53-error" role="status">{error}</small>}
 </>;
}
