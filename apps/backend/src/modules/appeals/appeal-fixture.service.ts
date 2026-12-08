import { PERMISSIONS, isValidPermissionCode } from '../../constants/permissions.js';
import { isValidRoleCode } from '../../constants/roles.js';
import { type AdminSessionFacts, isAdminId, isAdminTimestamp, meetsAssignedReviewConditions, hasAdminSession } from '../administration/administration.policy.js';

// Offline synthetic prototype. No HTTP mount, database adapter or real account data.
export type AppealStatus = 'PENDING'|'IN_REVIEW'|'UPHELD'|'REJECTED'|'WITHDRAWN';
export type AppealDecision = 'UPHOLD_APPEAL'|'REJECT_APPEAL';
export class AppealFixtureError extends Error {
  constructor(readonly code: 'INVALID_REQUEST_BODY'|'FORBIDDEN'|'NOT_FOUND'|'CONFLICT'|'COMMUNITY_SERVICE_UNAVAILABLE') { super(code); }
}
function deny(code: AppealFixtureError['code']): never { throw new AppealFixtureError(code); }
const reasons = Object.freeze({ REVIEW_AGAIN:'Đề nghị xem xét lại quyết định mẫu.', CONTEXT_MISSING:'Đề nghị đối chiếu bối cảnh mẫu.' });
const notes = Object.freeze({ UPHOLD_APPEAL:'Chấp nhận khiếu nại mẫu.', REJECT_APPEAL:'Không chấp nhận khiếu nại mẫu.' });
const sources: readonly Readonly<{id:string;owner:string;reviewer:string;assigned:string;area:string}>[] = Object.freeze([
  Object.freeze({id:'101',owner:'11',reviewer:'21',assigned:'22',area:'31'}),
  Object.freeze({id:'102',owner:'11',reviewer:'21',assigned:'22',area:'31'}),
  Object.freeze({id:'103',owner:'12',reviewer:'21',assigned:'23',area:'32'}),
]);
const reviewers: Readonly<Record<string,string>> = Object.freeze({'22':'31','23':'32'});
interface Row { id:string; sourceId:string; owner:string; reasonCode:keyof typeof reasons; status:AppealStatus; createdAt:string; updatedAt:string; version:number; }
interface Review { appealId:string; reviewerId:string; action:AppealDecision; note:string; createdAt:string; }
interface Audit { appealId:string; actorId:string; action:'APPEAL_SUBMITTED'|'APPEAL_WITHDRAWN'|AppealDecision; createdAt:string; }
const revision = (r:Row):string => BigInt(r.version).toString(16).padStart(64,'0');
const source = (id:string) => sources.find(s=>s.id===id) ?? deny('NOT_FOUND');
function strict(raw:unknown, required:readonly string[], optional:readonly string[]=[]):Record<string,unknown> {
  if (!raw || typeof raw!=='object' || (Object.getPrototypeOf(raw)!==Object.prototype && Object.getPrototypeOf(raw)!==null)) return deny('INVALID_REQUEST_BODY');
  const v=raw as Record<string,unknown>;
  if (Reflect.ownKeys(v).some(k=>typeof k!=='string'||![...required,...optional].includes(k))||required.some(k=>!Object.hasOwn(v,k))) return deny('INVALID_REQUEST_BODY');
  return v;
}
function id(raw:unknown):string { return isAdminId(raw)?raw:deny('INVALID_REQUEST_BODY'); }
function version(raw:unknown):string { return typeof raw==='string'&&/^[0-9a-f]{64}$/.test(raw)?raw:deny('INVALID_REQUEST_BODY'); }
function validMember(f:AdminSessionFacts, now:Date):boolean {
  return isAdminId(f.userId)&&isAdminId(f.sessionId)&&f.status==='ACTIVE'&&f.emailVerified===true&&f.revoked===false&&
    isAdminTimestamp(f.expiresAt)&&Date.parse(f.expiresAt)>now.getTime()&&Array.isArray(f.roles)&&f.roles.every(isValidRoleCode)&&
    new Set(f.roles).size===f.roles.length&&f.roles.length>0&&!f.roles.includes('ADMIN')&&Array.isArray(f.permissions)&&
    f.permissions.every(isValidPermissionCode)&&new Set(f.permissions).size===f.permissions.length&&f.permissions.includes(PERMISSIONS.APPEAL_SUBMIT)&&['11','12'].includes(f.userId);
}
function ownDto(r:Row) { return {id:r.id,moderationLogId:r.sourceId,reason:reasons[r.reasonCode],status:r.status,createdAt:r.createdAt,updatedAt:r.updatedAt,revision:revision(r),previewOnly:true as const}; }
function reviewDto(r:Row) { return {id:r.id,moderationLogId:r.sourceId,status:r.status,reason:reasons[r.reasonCode],createdAt:r.createdAt,updatedAt:r.updatedAt,revision:revision(r),previewOnly:true as const}; }
function page<T>(rows:Row[], raw:unknown, mapper:(r:Row)=>T) {
  const q=strict(raw,[],['cursor','limit']);
  const limit=q.limit===undefined?20:typeof q.limit==='string'&&/^(?:[1-9]|[12][0-9]|30)$/.test(q.limit)?Number(q.limit):deny('INVALID_REQUEST_BODY');
  const cursor=q.cursor===undefined?null:id(q.cursor);
  if(cursor!==null&&!rows.some(r=>r.id===cursor)) return deny('NOT_FOUND');
  const filtered=rows.filter(r=>cursor===null||BigInt(r.id)<BigInt(cursor)).sort((a,b)=>BigInt(a.id)>BigInt(b.id)?-1:1);
  const items=filtered.slice(0,limit);
  return {items:items.map(mapper),nextCursor:filtered.length>limit?items.at(-1)!.id:null};
}
export function createAppealFixtureService(mode:string, clock:()=>Date=()=>new Date()) {
  if(mode!=='test') return deny('COMMUNITY_SERVICE_UNAVAILABLE');
  let rows:Row[]=[]; const reviews:Review[]=[]; const audit:Audit[]=[];
  function now() {const t=clock();if(!Number.isFinite(t.getTime()))return deny('COMMUNITY_SERVICE_UNAVAILABLE');return t;}
  function member(f:AdminSessionFacts,t:Date) {if(!validMember(f,t))deny('FORBIDDEN');}
  function reviewer(f:AdminSessionFacts,t:Date) {if(!hasAdminSession(f,t)||!f.permissions.includes(PERMISSIONS.APPEAL_REVIEW)||!Object.hasOwn(reviewers,f.userId))deny('FORBIDDEN');}
  function find(raw:unknown) {return rows.find(r=>r.id===id(raw))??deny('NOT_FOUND');}
  function owned(f:AdminSessionFacts,raw:unknown) {const r=find(raw);if(r.owner!==f.userId)return deny('NOT_FOUND');return r;}
  function assigned(f:AdminSessionFacts,r:Row) {const s=source(r.sourceId);return s.assigned===f.userId&&s.reviewer!==f.userId&&s.owner===r.owner&&reviewers[f.userId]===s.area;}
  function transition(r:Row,status:AppealStatus,t:Date) {return {...r,status,updatedAt:new Date(Math.max(t.getTime(),Date.parse(r.updatedAt)+1)).toISOString(),version:r.version+1};}
  return Object.freeze({
    submit(f:AdminSessionFacts,raw:unknown) {
      const t=now();member(f,t);const q=strict(raw,['moderationLogId','reasonCode']);const s=source(id(q.moderationLogId));
      if(s.owner!==f.userId) return deny('NOT_FOUND');
      if(typeof q.reasonCode!=='string'||!Object.hasOwn(reasons,q.reasonCode))return deny('INVALID_REQUEST_BODY');
      if(rows.some(r=>r.owner===f.userId&&r.sourceId===s.id))return deny('CONFLICT');
      const r:Row={id:String(rows.length+1),sourceId:s.id,owner:f.userId,reasonCode:q.reasonCode as keyof typeof reasons,status:'PENDING',createdAt:t.toISOString(),updatedAt:t.toISOString(),version:1};
      rows.push(r);audit.push({appealId:r.id,actorId:f.userId,action:'APPEAL_SUBMITTED',createdAt:r.createdAt});return ownDto(r);
    },
    list(f:AdminSessionFacts,q:unknown={}) {member(f,now());return page(rows.filter(r=>r.owner===f.userId),q,ownDto);},
    detail(f:AdminSessionFacts,raw:unknown) {member(f,now());return ownDto(owned(f,raw));},
    withdraw(f:AdminSessionFacts,raw:unknown,body:unknown) {const t=now();member(f,t);const q=strict(body,['revision']);const r=owned(f,raw);if(r.status!=='PENDING'||revision(r)!==version(q.revision))return deny('CONFLICT');const updated=transition(r,'WITHDRAWN',t);rows=rows.map(x=>x.id===r.id?updated:x);audit.push({appealId:r.id,actorId:f.userId,action:'APPEAL_WITHDRAWN',createdAt:updated.updatedAt});return ownDto(updated);},
    queue(f:AdminSessionFacts,q:unknown={}) {reviewer(f,now());return page(rows.filter(r=>r.status==='PENDING'&&assigned(f,r)),q,reviewDto);},
    reviewDetail(f:AdminSessionFacts,raw:unknown) {reviewer(f,now());const r=find(raw);if(!assigned(f,r))return deny('NOT_FOUND');return reviewDto(r);},
    decide(f:AdminSessionFacts,raw:unknown,body:unknown) {
      const t=now();reviewer(f,t);const q=strict(body,['revision','decision']);const expected=version(q.revision);
      if(q.decision!=='UPHOLD_APPEAL'&&q.decision!=='REJECT_APPEAL')return deny('INVALID_REQUEST_BODY');
      const r=find(raw);if(!assigned(f,r))return deny('NOT_FOUND');const s=source(r.sourceId);
      if(r.status!=='PENDING'||revision(r)!==expected)return deny('CONFLICT');
      if(!meetsAssignedReviewConditions(f,'APPEAL',{caseId:r.id,subjectUserId:r.owner,assignedReviewerId:s.assigned,areaId:s.area,activeAreaIds:[reviewers[f.userId]!],status:r.status,revision:revision(r),independentEvidenceVerified:true},expected,t))return deny('FORBIDDEN');
      const updated=transition(r,q.decision==='UPHOLD_APPEAL'?'UPHELD':'REJECTED',t);
      rows=rows.map(x=>x.id===r.id?updated:x);reviews.push({appealId:r.id,reviewerId:f.userId,action:q.decision,note:notes[q.decision],createdAt:updated.updatedAt});audit.push({appealId:r.id,actorId:f.userId,action:q.decision,createdAt:updated.updatedAt});return reviewDto(updated);
    },
    // Count-only diagnostic for test acceptance; no raw audit log export.
    diagnostics() {return {appeals:rows.length,reviews:reviews.length,auditEntries:audit.length,previewOnly:true as const};}
  });
}
