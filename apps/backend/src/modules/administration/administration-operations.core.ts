import {hasAdminSession, isAdminId, type AdminSessionFacts} from './administration.policy.js';
import {ownAdminAuditPairs, parseOwnAdminAuditQuery, toOwnAdminAuditDto, type OwnAdminAuditRecord, type AdminAuditAction} from './administration-audit.dto.js';
import {PERMISSIONS as P} from '../../constants/permissions.js';
export class OperationsError extends Error {
  constructor(readonly code:'FORBIDDEN'|'INVALID_REQUEST_BODY'|'COMMUNITY_SERVICE_UNAVAILABLE'){super(code);this.name='OperationsError';}
}
const fail=(code:OperationsError['code']):never=>{throw new OperationsError(code);};
function time(clock:()=>Date):Date{const d=clock();if(!(d instanceof Date)||!Number.isFinite(d.getTime()))return fail('COMMUNITY_SERVICE_UNAVAILABLE');return new Date(d);}
function authorize(f:AdminSessionFacts, now:Date):void{if(!hasAdminSession(f,now))fail('FORBIDDEN');}
function same(a:AdminSessionFacts,b:AdminSessionFacts,now:Date):void{
  authorize(b,now);
  if(a.userId!==b.userId||a.sessionId!==b.sessionId||a.mfaVerifiedAt!==b.mfaVerifiedAt||a.roles.length!==b.roles.length||!a.roles.every(x=>b.roles.includes(x))||a.permissions.length!==b.permissions.length||!a.permissions.every(x=>b.permissions.includes(x)))fail('FORBIDDEN');
}
export interface AuditSelector {actorId:bigint; pairs:readonly {action:AdminAuditAction;targetType:string}[]; before:bigint|null; from:Date; until:Date; take:number}
export interface OperationsReadTx {revalidate():Promise<AdminSessionFacts>;listAudit(input:AuditSelector):Promise<readonly OwnAdminAuditRecord[]>;}
export type OperationsTransaction=<T>(fn:(tx:OperationsReadTx)=>Promise<T>)=>Promise<T>;
export async function readOwnAdministrationAudit(run:OperationsTransaction, raw:unknown, clock:()=>Date=()=>new Date()){
  return run(async tx=>{
    const first=await tx.revalidate(),now=time(clock);authorize(first,now);
    let q;try{q=parseOwnAdminAuditQuery(raw,now);}catch{return fail('INVALID_REQUEST_BODY');}
    const pairs=ownAdminAuditPairs(first,now).filter(p=>q.action===null||p.action===q.action);
    if(!pairs.length)return fail('FORBIDDEN');
    const before=q.cursor===null?null:BigInt(q.cursor),from=new Date(q.from),until=new Date(q.until);
    const rows=await tx.listAudit({actorId:BigInt(first.userId),pairs,before,from,until,take:q.limit+1});
    if(!Array.isArray(rows)||rows.length>q.limit+1)return fail('COMMUNITY_SERVICE_UNAVAILABLE');
    const final=await tx.revalidate(),end=time(clock);same(first,final,end);if(end<now)return fail('COMMUNITY_SERVICE_UNAVAILABLE');
    let previous=before;const items=[];
    for(const row of rows){
      const dto=toOwnAdminAuditDto(row,final,end);
      if(!dto||!pairs.some(p=>p.action===row.action&&p.targetType===row.entity_type)||!isAdminId(dto.id)||row.created_at<from||row.created_at>=until||(previous!==null&&row.id>=previous))return fail('COMMUNITY_SERVICE_UNAVAILABLE');
      previous=row.id;items.push(dto);
    }
    const page=items.slice(0,q.limit);
    return {items:page,nextCursor:items.length>q.limit?page[page.length-1]!.id:null,window:{from:q.from,until:q.until},scope:'OWN' as const};
  });
}
// Only these keys are read. Values are reduced to a finite status vocabulary.
export const FLAG_GROUPS=Object.freeze({
 COMMUNITY:Object.freeze(['MEDIA_UPLOAD_ENABLED','POST_WRITE_ENABLED','PUBLIC_POST_READ_ENABLED','BLOCK_WRITE_ENABLED','FOLLOW_WRITE_ENABLED','INTERACTION_WRITE_ENABLED','REPORT_WRITE_ENABLED','VIDEO_UPLOAD_ENABLED','MODERATION_REVIEW_ENABLED','MODERATION_WRITE_ENABLED','POST_DIRECT_PUBLISH_ENABLED','GROUP_MANAGEMENT_ENABLED','GROUP_POST_ENABLED','GROUP_MODERATION_ENABLED']),
 MUTUAL_AID:Object.freeze(['SUPPORT_MANAGEMENT_ENABLED','RESOURCE_MANAGEMENT_ENABLED','VOLUNTEER_MANAGEMENT_ENABLED','HANDOVER_MANAGEMENT_ENABLED','MUTUAL_AID_MEDIA_ENABLED']),
 ORGANIZATION:Object.freeze(['ORGANIZATION_MANAGEMENT_ENABLED','ORGANIZATION_MEMBERSHIP_ENABLED','CAMPAIGN_MANAGEMENT_ENABLED','CAMPAIGN_REGISTRATION_ENABLED','ORGANIZATION_RESOURCE_ENABLED','CAMPAIGN_PROGRESS_ENABLED','ORGANIZATION_COORDINATION_ENABLED']),
 ADVANCED:Object.freeze(['CONVERSATION_MANAGEMENT_ENABLED','MESSAGE_MANAGEMENT_ENABLED','MESSAGING_REALTIME_ENABLED','MESSAGE_REPORT_ENABLED','MESSAGE_ATTACHMENT_ENABLED','LOCATION_MANAGEMENT_ENABLED','LOCATION_REVIEW_ENABLED','INCIDENT_MANAGEMENT_ENABLED','INCIDENT_REVIEW_ENABLED','NOVA_ENABLED','NOVA_SUGGESTION_ENABLED','NOVA_CLASSIFICATION_ENABLED','NOVA_RUNTIME_GUIDE_ENABLED']),
 ADMINISTRATION:Object.freeze(['ADMIN_MFA_ENABLED','ADMIN_ROLE_REVOCATION_ENABLED','ADMIN_VERIFICATION_SUMMARY_ENABLED','ADMIN_ANALYTICS_ENABLED','ADMIN_OWN_AUDIT_ENABLED','ADMIN_OPERATIONS_STATUS_ENABLED'])
});
export type OperationsEnv=Readonly<Record<string,string|undefined>>;
export function flagState(v:string|undefined){return v==='true'?'ENABLED' as const:v==='false'?'DISABLED' as const:v===undefined?'UNSET' as const:'INVALID' as const;}
// Configuration presence, not runtime connectivity. Never output model URL, keys or raw values.
export function summarizeOperations(env:OperationsEnv){
  const groups=Object.entries(FLAG_GROUPS).map(([group,keys])=>({group,flags:keys.map(key=>({key,state:flagState(env[key])}))}));
  const timeout=env.NOVA_REQUEST_TIMEOUT_MS??'120000';
  const nova=env.NOVA_RUNTIME_GUIDE_ENABLED!=='true'?'DISABLED':env.NODE_ENV==='development'&&env.NOVA_PROVIDER==='OLLAMA'&&env.OLLAMA_BASE_URL==='http://127.0.0.1:11434'&&env.OLLAMA_MODEL==='qwen3:8b'&&/^[0-9]{4,6}$/.test(timeout)&&Number(timeout)>=1000&&Number(timeout)<=120000?'CONFIG_MATCH':'CONFIG_MISMATCH';
  return {groups,integrations:{ollama:{configuration:nova,connectivity:'NOT_CHECKED'},googleMaps:{configuration:'FRONTEND_ONLY',connectivity:'NOT_CHECKED'},gemini:{configuration:'NOT_SUPPORTED',connectivity:'NOT_CHECKED'}},settingsWritable:false,globalAuditAvailable:false};
}
function authorizeOperations(f:AdminSessionFacts,now:Date){authorize(f,now);if(!f.permissions.includes(P.ROLE_MANAGE)||!f.permissions.includes(P.PERMISSION_MANAGE))fail('FORBIDDEN');}
export async function readOperationsStatus(run:OperationsTransaction, raw:unknown, env:OperationsEnv, clock:()=>Date=()=>new Date()){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||![Object.prototype,null].includes(Object.getPrototypeOf(raw))||Reflect.ownKeys(raw).length!==0)return fail('INVALID_REQUEST_BODY');
  return run(async tx=>{
    const first=await tx.revalidate(),now=time(clock);authorizeOperations(first,now);
    const snapshot=summarizeOperations(env);
    const final=await tx.revalidate(),end=time(clock);same(first,final,end);authorizeOperations(final,end);
    if(end<now)return fail('COMMUNITY_SERVICE_UNAVAILABLE');
    return {...snapshot,generatedAt:now.toISOString(),database:'SESSION_READ_SUCCEEDED' as const};
  });
}
