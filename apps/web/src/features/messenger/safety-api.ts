import {isId,request} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
export const reportReasons={SPAM:'Spam hoặc quảng cáo',HARASSMENT:'Quấy rối',THREAT:'Đe dọa',FRAUD:'Lừa đảo',OTHER:'Lý do khác'} as const;
export type ReportReason=keyof typeof reportReasons;
export interface MuteState {conversationId:string;mutedUntil:string|null}
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function endpoint(id:string){if(!isId(id))throw createInvalidResponseError();return '/messenger/conversations/'+id;}
export function parseMuteState(v:unknown,id:string):MuteState{
 if(!obj(v)||v.conversationId!==id||!(v.mutedUntil===null||typeof v.mutedUntil==='string'&&Number.isFinite(Date.parse(v.mutedUntil))&&new Date(v.mutedUntil).toISOString()===v.mutedUntil))throw createInvalidResponseError();
 return {conversationId:id,mutedUntil:v.mutedUntil};
}
export interface PinState {conversationId:string;pinned:boolean;version:string}
function parsePinState(v:unknown,id:string):PinState{
 if(!obj(v)||v.conversationId!==id||typeof v.pinned!=='boolean'||typeof v.version!=='string'||!/^(0|[1-9][0-9]{0,19})(?![\s\S])/.test(v.version)||BigInt(v.version)>18446744073709551615n||(v.pinned&&v.version==='0'))throw createInvalidResponseError();return {conversationId:id,pinned:v.pinned,version:v.version};
}
export const safetyApi={
 async pin(scope:string,id:string,signal:AbortSignal){return parsePinState(await request(endpoint(id)+'/pin',scope,'GET',undefined,signal),id);},
 async setPin(scope:string,id:string,pinned:boolean,expectedVersion:string,signal:AbortSignal){const result=parsePinState(await request(endpoint(id)+'/pin',scope,'POST',{pinned,expectedVersion},signal),id);if(result.pinned!==pinned)throw createInvalidResponseError();return result;},
 async mute(scope:string,id:string,signal:AbortSignal){return parseMuteState(await request(endpoint(id)+'/mute',scope,'GET',undefined,signal),id);},
 async setMute(scope:string,id:string,hours:number,expected:string|null,signal:AbortSignal){if(![0,1,8,24,168].includes(hours))throw createInvalidResponseError();return parseMuteState(await request(endpoint(id)+'/mute',scope,'POST',{hours,expected},signal),id);},
 async report(scope:string,id:string,mid:string,reason:ReportReason,signal:AbortSignal){if(!isId(mid)||!Object.prototype.hasOwnProperty.call(reportReasons,reason))throw createInvalidResponseError();const v=await request(endpoint(id)+'/messages/'+mid+'/report',scope,'POST',{reason},signal);if(!obj(v)||v.messageId!==mid||!isId(v.reportId)||typeof v.created!=='boolean')throw createInvalidResponseError();return {reportId:v.reportId,created:v.created};},
};
