import type { CampaignCategory, CampaignFilter, CampaignProfile, CampaignStatus } from './organization-api.types';
export const campaignStatusLabels: Record<CampaignStatus,string> = {
 PENDING:'Chờ xét duyệt', APPROVED:'Đã phê duyệt', ACTIVE:'Đang hoạt động', COMPLETED:'Hoàn thành', CANCELLED:'Đã hủy', REJECTED:'Bị từ chối', SUSPENDED:'Đình chỉ',
};
export function filterCampaignStatus(rows:readonly CampaignProfile[], status:CampaignStatus|'ALL') {
 return rows.filter(row=>status==='ALL'||row.status===status);
}
export function campaignCategoryLabel(categories:readonly CampaignCategory[],id:string) {
 return categories.find(row=>row.id===id)?.name??`Danh mục #${id}`;
}
export function buildCampaignFilter(search:string,categoryId:string,cursor:string|null):CampaignFilter {
 const q=search.trim();
 if(q.length>100) throw new RangeError('Từ khóa tối đa 100 ký tự.');
 return {limit:20,cursor,...(q?{q}:{}),...(categoryId?{categoryId}:{})};
}
export interface CursorState { cursor:string|null; previous:(string|null)[] }
export function initialCursor():CursorState {return {cursor:null,previous:[]};}
export function nextCursor(state:CursorState,next:string|null):CursorState {
 if(!next||next===state.cursor||state.previous.includes(next))return state;
 return {cursor:next,previous:[...state.previous,state.cursor]};
}
export function previousCursor(state:CursorState):CursorState {
 if(!state.previous.length)return state;
 return {cursor:state.previous[state.previous.length-1]??null,previous:state.previous.slice(0,-1)};
}
