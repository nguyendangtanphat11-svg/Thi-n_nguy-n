import { isId } from '../community/workspace-api';
import { createInvalidResponseError } from '../../services/api-error';
export const actions: Record<string,string> = {
  COMMUNITY_MODERATION_APPROVE:'Phê duyệt nội dung', COMMUNITY_MODERATION_REJECT:'Từ chối nội dung', COMMUNITY_MODERATION_HIDE:'Ẩn nội dung',
  COMMUNITY_ADMIN_POST_EDIT:'Sửa bài viết', COMMUNITY_ADMIN_POST_HIDE:'Ẩn bài viết', COMMUNITY_ADMIN_POST_DELETE:'Xóa mềm bài viết', COMMUNITY_ADMIN_POST_REQUEUE:'Đưa bài về hàng đợi',
  COMMUNITY_ADMIN_MEDIA_HIDE:'Ẩn media', COMMUNITY_ADMIN_MEDIA_DELETE:'Xóa mềm media', COMMUNITY_ADMIN_MEDIA_REQUEUE:'Đưa media về chờ duyệt',
  COMMUNITY_ADMIN_COMMENT_EDIT:'Sửa bình luận', COMMUNITY_ADMIN_COMMENT_REQUEUE:'Đưa bình luận về chờ duyệt', COMMUNITY_ADMIN_COMMENT_HIDE:'Ẩn bình luận', COMMUNITY_ADMIN_COMMENT_DELETE:'Xóa mềm bình luận', COMMUNITY_REPORT_RESOLVED:'Chấp nhận báo cáo', COMMUNITY_REPORT_DISMISSED:'Bác báo cáo',
};

export const targetLabels: Record<string,string> = {POST:'Bài viết',COMMENT:'Bình luận',MEDIA_FILE:'Media',REPORT:'Báo cáo'};
export type AuditRow = {id:string;actorId:string;targetId:string;targetType:string;action:string;createdAt:string};
export function parseAuditPage(value:unknown) {
  if (!value || typeof value !== 'object' || !('items' in value) || !Array.isArray(value.items) || value.items.length > 20 || !('nextCursor' in value) || !(value.nextCursor === null || isId(value.nextCursor))) throw createInvalidResponseError();
  const rows:AuditRow[] = value.items.map((v:unknown) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw createInvalidResponseError();
    const r = v as Record<string,unknown>;
    if (!isId(r.id) || !isId(r.actorId) || !isId(r.targetId) || typeof r.targetType !== 'string' || !Object.hasOwn(targetLabels,r.targetType) || typeof r.action !== 'string' || !Object.hasOwn(actions,r.action) || typeof r.createdAt !== 'string' || !Number.isFinite(Date.parse(r.createdAt))) throw createInvalidResponseError();
    return {id:r.id,actorId:r.actorId,targetId:r.targetId,targetType:r.targetType,action:r.action,createdAt:r.createdAt};
  });
  for (let i=1;i<rows.length;i++) if (BigInt(rows[i]!.id)>=BigInt(rows[i-1]!.id)) throw createInvalidResponseError();
  if (value.nextCursor !== null && (rows.length !== 20 || value.nextCursor !== rows.at(-1)?.id)) throw createInvalidResponseError();
  return {rows,next:value.nextCursor};
}
export function auditFilters(form:FormData):URLSearchParams {
  const params = new URLSearchParams();
  const q=String(form.get('q')??'').trim(), action=String(form.get('action')??'');
  if(q){if(!isId(q))throw new Error('ID không hợp lệ.');params.set('q',q);}
  if(action){if(!Object.hasOwn(actions,action))throw new Error('Hành động không hợp lệ.');params.set('action',action);}
  for(const field of ['from','until']) {
    const v=String(form.get(field)??'').trim();
    if(v){const d=new Date(v);if(!Number.isFinite(d.getTime()))throw new Error('Thời gian không hợp lệ.');params.set(field,d.toISOString());}
  }
  const from=params.get('from'),until=params.get('until');
  if(from&&until&&Date.parse(from)>=Date.parse(until))throw new Error('Thời điểm kết thúc phải sau thời điểm bắt đầu.');
  return params;
}
