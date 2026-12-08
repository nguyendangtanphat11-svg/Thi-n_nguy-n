import {isId,request} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import {parseHistory} from './message-api';
export interface ReadState {conversationId:string;myReadAt:string|null;peerReadAt:string|null}
const validDate=(v:unknown):v is string|null=>v===null||typeof v==='string'&&Number.isFinite(Date.parse(v));
export function parseReadState(v:unknown,id:string):ReadState{
 if(!v||typeof v!=='object'||!('conversationId' in v)||v.conversationId!==id||!('myReadAt' in v)||!validDate(v.myReadAt)||!('peerReadAt' in v)||!validDate(v.peerReadAt))throw createInvalidResponseError();
 return {conversationId:id,myReadAt:v.myReadAt,peerReadAt:v.peerReadAt};
}
function path(id:string){if(!isId(id))throw createInvalidResponseError();return '/messenger/conversations/'+id;}
export const readingApi={
 async state(scope:string,id:string,signal:AbortSignal){return parseReadState(await request(path(id)+'/read-state',scope,'GET',undefined,signal),id);},
 async mark(scope:string,id:string,messageId:string,signal:AbortSignal){if(!isId(messageId))throw createInvalidResponseError();return parseReadState(await request(path(id)+'/read-state',scope,'POST',{messageId},signal),id);},
 async search(scope:string,id:string,q:string,cursor:string|null,signal:AbortSignal){const term=q.trim();if([...term].length<2||[...term].length>100||/[\u0000\uD800-\uDFFF]/u.test(term)||cursor!==null&&!isId(cursor))throw createInvalidResponseError();const p=new URLSearchParams({q:term,limit:'30'});if(cursor)p.set('cursor',cursor);return parseHistory(await request(path(id)+'/search?'+p,scope,'GET',undefined,signal),id,cursor);}
};
