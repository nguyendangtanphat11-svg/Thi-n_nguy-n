import {hasAdminSession,isAdminId,isAdminTimestamp,type AdminSessionFacts} from './administration.policy.js';

export class VerificationAdministrationError extends Error {
  constructor(readonly code: 'FORBIDDEN'|'INVALID_REQUEST_BODY'|'COMMUNITY_SERVICE_UNAVAILABLE') {super(code);}
}
const unavailable=():never=>{throw new VerificationAdministrationError('COMMUNITY_SERVICE_UNAVAILABLE');};
const forbidden=():never=>{throw new VerificationAdministrationError('FORBIDDEN');};
export function requireVerificationAdmin(f:AdminSessionFacts,now:Date):void {
  if(!hasAdminSession(f,now)||!f.permissions.includes('verification.review')) forbidden();
}
export function parseVerificationSummaryQuery(raw:unknown):7|30 {
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||![Object.prototype,null].includes(Object.getPrototypeOf(raw))) throw new VerificationAdministrationError('INVALID_REQUEST_BODY');
  const q=raw as Record<string,unknown>;
  if(Reflect.ownKeys(q).some(k=>k!=='days')||(q.days!==undefined&&q.days!=='7'&&q.days!=='30')) throw new VerificationAdministrationError('INVALID_REQUEST_BODY');
  return q.days==='30'?30:7;
}
export const REVIEW_KINDS=Object.freeze(['ORGANIZATION','CAMPAIGN'] as const);
export const REVIEW_OUTCOMES=Object.freeze(['APPROVED','REJECTED'] as const);
export type ReviewKind=typeof REVIEW_KINDS[number];
export type ReviewOutcome=typeof REVIEW_OUTCOMES[number];
export interface ScopeRecord { areaId:bigint; userId:bigint; status:string; startsAt:Date; expiresAt:Date|null; areaActive:boolean; }
export interface VerificationReadTx {
  revalidate():Promise<AdminSessionFacts>;
  countOwnReviews(kind:ReviewKind,outcome:ReviewOutcome,reviewerId:bigint,from:Date,until:Date):Promise<number>;
  loadOwnActiveScopes(reviewerId:bigint,now:Date):Promise<readonly ScopeRecord[]>;
}
export type VerificationReadRunner=<T>(fn:(tx:VerificationReadTx)=>Promise<T>)=>Promise<T>;
function sameIdentity(a:AdminSessionFacts,b:AdminSessionFacts):boolean {
  return a.userId===b.userId&&a.sessionId===b.sessionId&&a.mfaVerifiedAt===b.mfaVerifiedAt&&a.roles.length===b.roles.length&&a.roles.every(r=>b.roles.includes(r))&&a.permissions.length===b.permissions.length&&a.permissions.every(p=>b.permissions.includes(p));
}
function checkedCount(value:number):number {
  if(!Number.isSafeInteger(value)||value<0) return unavailable();
  return value;
}
export function projectOwnScopes(rows:readonly ScopeRecord[],actor:AdminSessionFacts,now:Date) {
  requireVerificationAdmin(actor,now);
  if(!Array.isArray(rows)||rows.length>100) return unavailable();
  const seen=new Set<string>();
  return rows.map(row=>{
    if(typeof row.areaId!=='bigint'||!isAdminId(String(row.areaId))||typeof row.userId!=='bigint'||String(row.userId)!==actor.userId||row.status!=='ACTIVE'||row.areaActive!==true||!(row.startsAt instanceof Date)||!Number.isFinite(row.startsAt.getTime())||row.startsAt>now|| (row.expiresAt!==null&&(!(row.expiresAt instanceof Date)||!Number.isFinite(row.expiresAt.getTime())||row.expiresAt<=now||row.expiresAt<=row.startsAt))) return unavailable();
    const areaId=String(row.areaId);
    if(seen.has(areaId)) return unavailable(); seen.add(areaId);
    return {areaId,startsAt:row.startsAt.toISOString(),expiresAt:row.expiresAt?.toISOString()??null};
  });
}
// Only historical rows currently carrying this reviewer and final status are counted.
// Counts are not lifetime action totals, nor evidence or permission to review a case.
export async function readVerificationAdministration(run:VerificationReadRunner,raw:unknown,clock:()=>Date=()=>new Date()) {
  const days=parseVerificationSummaryQuery(raw);
  return run(async tx=>{
    const first=await tx.revalidate();const now=clock();requireVerificationAdmin(first,now);
    const until=now.toISOString();const from=new Date(now.getTime()-days*86400000);
    if(!isAdminTimestamp(from.toISOString())||!isAdminTimestamp(until)) return unavailable();
    const reviewerId=BigInt(first.userId);
    const result={organization:{approved:0,rejected:0},campaign:{approved:0,rejected:0}};
    for(const kind of REVIEW_KINDS) for(const outcome of REVIEW_OUTCOMES) {
      const n=checkedCount(await tx.countOwnReviews(kind,outcome,reviewerId,new Date(from),new Date(now)));
      result[kind==='ORGANIZATION'?'organization':'campaign'][outcome==='APPROVED'?'approved':'rejected']=n;
    }
    const rows=await tx.loadOwnActiveScopes(reviewerId,new Date(now));
    const final=await tx.revalidate();const end=clock();requireVerificationAdmin(final,end);
    if(!sameIdentity(first,final)||end<now) return forbidden();
    const scopes=projectOwnScopes(rows,final,end);
    return {generatedAt:until,window:{days,from:from.toISOString(),until},counts:result,activeScopes:scopes,profileVerification:{available:false as const,reason:'ASSIGNMENT_AND_EVIDENCE_POLICY_REQUIRED' as const},scopeChangesEnabled:false as const};
  });
}
