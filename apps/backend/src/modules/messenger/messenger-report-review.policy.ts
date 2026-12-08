import {createHash} from 'node:crypto';
export const REPORT_REASONS=['SPAM','HARASSMENT','THREAT','FRAUD','OTHER'] as const;
export type ReportReason=typeof REPORT_REASONS[number];
export interface ReviewRow {id:bigint;reason:ReportReason;created_at:Date;message_id:bigint;conversation_id:bigint;reporter_id:bigint;sender_id:bigint;message_type:'TEXT'|'MEDIA';content:string|null;edited_at:Date|null;deleted_at:Date|null}
// There is no immutable content snapshot in the existing database. Fail closed
// if a message was edited in the same second as the report or afterwards.
export function evidenceStatus(r:ReviewRow):'AVAILABLE'|'CHANGED'|'MEDIA_UNAVAILABLE'{
 if(r.deleted_at||(r.edited_at&&r.edited_at>=r.created_at))return 'CHANGED';
 return r.message_type==='TEXT'&&typeof r.content==='string'&&r.content.trim()!==''?'AVAILABLE':'MEDIA_UNAVAILABLE';
}
export function reviewRevision(r:ReviewRow){return createHash('sha256').update(JSON.stringify([r.id.toString(),r.message_id.toString(),r.conversation_id.toString(),r.reporter_id.toString(),r.sender_id.toString(),r.reason,r.created_at.toISOString(),r.edited_at?.toISOString()??null,r.deleted_at?.toISOString()??null,r.message_type,r.content])).digest('hex');}
export function reviewDto(r:ReviewRow){const evidence=evidenceStatus(r);return {id:r.id.toString(),reason:r.reason,createdAt:r.created_at.toISOString(),evidence,content:evidence==='AVAILABLE'?r.content:null,revision:reviewRevision(r)};}
