import {sessionManager} from '../auth/session-manager';
import {isId} from '../community/workspace-api';
export interface FloatingChatState {scope:string;id:string;minimized:boolean}
let current:FloatingChatState|null=null;
const listeners=new Set<()=>void>();
function set(next:FloatingChatState|null){current=next;for(const listener of listeners)listener();}
export const floatingChat={
 getSnapshot:()=>current,
 subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};},
 open(scope:string,id:string){const auth=sessionManager.getSnapshot().auth;if(auth.status!=='authenticated'||auth.sessionId!==scope||auth.roles.includes('ADMIN')||!auth.permissions.includes('message.use')||!isId(id))return false;set({scope,id,minimized:false});return true;},
 minimize(scope:string,id:string,value:boolean){if(current?.scope===scope&&current.id===id)set({...current,minimized:value});},
 close(scope:string,id:string){if(current?.scope===scope&&current.id===id)set(null);}
};
sessionManager.subscribe(()=>{const auth=sessionManager.getSnapshot().auth;if(current&&(auth.status!=='authenticated'||auth.sessionId!==current.scope||auth.roles.includes('ADMIN')||!auth.permissions.includes('message.use')))set(null);});
