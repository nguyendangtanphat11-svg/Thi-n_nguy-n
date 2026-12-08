import { isId } from '../community/workspace-api';
import { createInvalidResponseError } from '../../services/api-error';
export const reportStates=['PENDING','RESOLVED','DISMISSED'] as const;
export type ReportStatus=typeof reportStates[number];
export type ReportDecision=Exclude<ReportStatus,'PENDING'>;
export type ReportKind='POST'|'COMMENT';
export const reportLabels:Record<ReportStatus,string>={PENDING:'Chờ xử lý',RESOLVED:'Đã chấp nhận',DISMISSED:'Đã bác'};
export const decisionLabels:Record<ReportDecision,string>={RESOLVED:'Chấp nhận báo cáo',DISMISSED:'Bác báo cáo'};
export type ReportRow={id:string;postId:string|null;commentId:string|null;sourcePostId:string;reporter:string|null;reason:string;status:ReportStatus;createdAt:string};
type History={id:string;decision:ReportDecision;note:string|null;createdAt:string};
export type ReportDetail={id:string;status:ReportStatus;revision:string;kind:ReportKind;postId:string;targetId:string;postTitle:string|null;targetStatus:string;content:string|null;reason:string;history:History[]};
export function record(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
function date(v:unknown):v is string{return typeof v==='string'&&Number.isFinite(Date.parse(v));}
function nullableText(v:unknown):v is string|null{return v===null||typeof v==='string';}
function status(v:unknown):v is ReportStatus{return reportStates.some(s=>s===v);}
function decision(v:unknown):v is ReportDecision{return v==='RESOLVED'||v==='DISMISSED';}
export function parseReportPage(v:unknown){
 if(!record(v)||!Array.isArray(v.items)||!(v.nextCursor===null||isId(v.nextCursor)))throw createInvalidResponseError();
 const items:ReportRow[]=v.items.map((r:unknown)=>{
  if(!record(r)||!isId(r.id)||!isId(r.sourcePostId)||!nullableText(r.reporter)||typeof r.reason!=='string'||!status(r.status)||!date(r.createdAt))throw createInvalidResponseError();
  if(!((isId(r.postId)&&r.commentId===null&&r.sourcePostId===r.postId)||(r.postId===null&&isId(r.commentId))))throw createInvalidResponseError();
  return {id:r.id,postId:r.postId,commentId:r.commentId,sourcePostId:r.sourcePostId,reporter:r.reporter,reason:r.reason,status:r.status,createdAt:r.createdAt};
 });
 return {items,next:v.nextCursor};
}
export function parseReportDetail(v:unknown,row:ReportRow):ReportDetail{
 if(!record(v)||v.id!==row.id||!status(v.status)||typeof v.revision!=='string'||!(/^[a-f0-9]{64}$/).test(v.revision)||v.kind!==(row.commentId?'COMMENT':'POST')||v.targetId!==(row.commentId??row.postId)||v.postId!==row.sourcePostId||!nullableText(v.postTitle)||typeof v.targetStatus!=='string'||!nullableText(v.content)||typeof v.reason!=='string'||!Array.isArray(v.history))throw createInvalidResponseError();
 const history:History[]=v.history.map((h:unknown)=>{if(!record(h)||!isId(h.id)||!decision(h.decision)||!nullableText(h.note)||!date(h.createdAt))throw createInvalidResponseError();return {id:h.id,decision:h.decision,note:h.note,createdAt:h.createdAt};});
 return {id:row.id,status:v.status,revision:v.revision,kind:row.commentId?'COMMENT':'POST',postId:row.sourcePostId,targetId:row.commentId??row.sourcePostId,postTitle:v.postTitle,targetStatus:v.targetStatus,content:v.content,reason:v.reason,history};
}
