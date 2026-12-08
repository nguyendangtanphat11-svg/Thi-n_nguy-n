import {isId,request} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
export interface ConversationPreference {conversationId:string;archived:boolean;version:string}
const validVersion=(v:unknown):v is string=>typeof v==='string'&&/^(0|[1-9][0-9]{0,19})(?![\s\S])/.test(v)&&BigInt(v)<=18446744073709551615n;
export function parsePreference(v:unknown,id:string):ConversationPreference{
 if(!v||typeof v!=='object'||!('conversationId' in v)||v.conversationId!==id||!('archived' in v)||typeof v.archived!=='boolean'||!('version' in v)||!validVersion(v.version)||(v.archived&&v.version==='0'))throw createInvalidResponseError();
 return {conversationId:id,archived:v.archived,version:v.version};
}
function endpoint(id:string){if(!isId(id))throw createInvalidResponseError();return '/messenger/conversations/'+id+'/preferences';}
export const preferencesApi={
 async get(scope:string,id:string,signal:AbortSignal){return parsePreference(await request(endpoint(id),scope,'GET',undefined,signal),id);},
 async save(scope:string,id:string,archived:boolean,expectedVersion:string,signal:AbortSignal){if(!validVersion(expectedVersion))throw createInvalidResponseError();const data=parsePreference(await request(endpoint(id),scope,'POST',{archived,expectedVersion},signal),id);if(data.archived!==archived)throw createInvalidResponseError();return data;},
};
