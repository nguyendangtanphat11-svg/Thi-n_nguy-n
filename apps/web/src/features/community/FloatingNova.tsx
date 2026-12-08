import {lazy,Suspense,useState} from 'react';
import {IconButton} from '../../components/ui/Button';
import type {AuthState} from '../../routes/auth-state';
import './floating-nova.css';

const NovaChat=lazy(()=>import('../../pages/community/NovaChatWorkspace').then(module=>({default:module.ChatWorkspace})));

export function FloatingNova({auth,routeId}:{auth:AuthState;routeId:string}){
 if(!import.meta.env.DEV||import.meta.env.VITE_NOVA_CHAT_ENABLED!=='true'||auth.status!=='authenticated'||
  auth.roles.includes('ADMIN')||['nova','messages','conversation'].includes(routeId))return null;
 return <Launcher key={auth.sessionId} scope={auth.sessionId}/>;
}

function Launcher({scope}:{scope:string}){
 const [state,setState]=useState<'closed'|'open'|'minimized'>('closed');
 return <>
  {state!=='open'&&<button type="button" className="ccw-button ccw-primary cc-floating-nova"
   aria-expanded={false} onClick={()=>setState('open')}>{state==='minimized'?'Mở lại Nova':'Hỏi Nova'}</button>}
  {state!=='closed'&&<section className="cc-floating-nova-panel" aria-label="Trợ lý Nova" hidden={state==='minimized'}>
   <header className="cc-floating-nova-header">
    <strong>Trợ lý Nova</strong>
    <button type="button" className="ccw-button ccw-outline" onClick={()=>setState('minimized')}>Thu nhỏ</button>
    <IconButton label="Đóng Nova" icon="close" onClick={()=>setState('closed')}/>
   </header>
   <Suspense fallback={<p role="status">Đang mở Nova…</p>}><NovaChat scope={scope}/></Suspense>
  </section>}
 </>;
}
