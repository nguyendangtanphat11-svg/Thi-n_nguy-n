import {RequestChatButton} from '../messenger/MessengerRequests';
import {StartChatButton} from '../messenger/StartChatButton';
import { useEffect,useRef,useState } from 'react';
import { friendApi,actionsFor, type FriendAction,type FriendState } from './friend-api';
import { CommunityUiIcon } from '../community/CommunityUiIcon';
import { getApiErrorMessage } from '../../services/api-error';
import './friends.css';
const labels:Record<FriendAction,string>={SEND:'Thêm bạn bè',ACCEPT:'Xác nhận',REJECT:'Từ chối',CANCEL:'Hủy lời mời',REMOVE:'Hủy kết bạn'};
export function FriendButtons({state,busy,onAction}:{state:FriendState;busy:boolean;onAction:(action:FriendAction)=>void}){
 return <div className="ccfr-actions">{actionsFor(state.relationship).map(action=><button key={action} type="button" disabled={busy} className={'ccfr-btn '+(['SEND','ACCEPT'].includes(action)?'ccfr-primary':'ccfr-secondary')} onClick={()=>onAction(action)}>{action==='SEND'&&<CommunityUiIcon name="groups"/>}{labels[action]}</button>)}</div>;
}
export function ProfileFriendControls({scope,userId,onChanged}:{scope:string;userId:string;onChanged:()=>void}){
 const [state,setState]=useState<FriendState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const lock=useRef(false),live=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 useEffect(()=>{const a=new AbortController();setState(null);setError('');void friendApi.state(scope,userId,a.signal).then(v=>{if(!a.signal.aborted)setState(v);}).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));});return()=>a.abort();},[scope,userId,revision]);
 async function act(action:FriendAction){if(!state||lock.current)return;if(['REMOVE','REJECT','CANCEL'].includes(action)&&!window.confirm(labels[action]+'?'))return;lock.current=true;setBusy(true);setError('');try{const next=await friendApi.act(scope,state,action);if(live.current){setState(next);onChanged();}}catch(e){if(live.current){setError(getApiErrorMessage(e));setState(null);}}finally{lock.current=false;if(live.current)setBusy(false);}}
 return <div className="ccfr-profile-actions">{state&&<>{state.relationship==='FRIENDS'&&<><span className="ccfr-friend-label">✓ Bạn bè</span><StartChatButton scope={scope} userId={userId} disabled={busy}/></>}{state.relationship!=='FRIENDS'&&<RequestChatButton scope={scope} userId={userId}/>}<FriendButtons state={state} busy={busy} onAction={a=>void act(a)}/></>}{error&&<div role="alert" className="ccfr-error">{error} <button type="button" className="ccfr-link" onClick={()=>setRevision(v=>v+1)}>Thử lại</button></div>}{!state&&!error&&<small>Đang tải quan hệ bạn bè…</small>}</div>;
}
