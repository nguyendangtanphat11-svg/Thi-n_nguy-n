import { createHash } from 'node:crypto';
export const reportStatuses=['PENDING','RESOLVED','DISMISSED'] as const;
export type ReportDecision='RESOLVED'|'DISMISSED';
export function reportDecisionAllowed(status:string,decision:unknown):decision is ReportDecision {
  return status==='PENDING'&&(decision==='RESOLVED'||decision==='DISMISSED');
}
export function reportRevision(value:unknown):string {
  return createHash('sha256').update(JSON.stringify(value,(_key,v:unknown)=>typeof v==='bigint'?String(v):v)).digest('hex');
}
export function reportDecisionNote(decision:ReportDecision,note:string|undefined):string {
  return note?.trim()||(decision==='RESOLVED'?'ADMIN chấp nhận báo cáo':'ADMIN bác báo cáo');
}
export function ownReportNote(details:unknown):string|null {
  if (!details||typeof details!=='object'||Array.isArray(details)) return null;
  const note=(details as Record<string,unknown>).reason;
  return typeof note==='string'&&note.length<=2000?note:null;
}
