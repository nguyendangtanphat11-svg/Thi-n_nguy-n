import { CAMPAIGN_STATUSES } from './campaign.constants.js';
import type { CampaignStatus } from '../organizations/foundation.types.js';
export interface CampaignCategoryRow { id:bigint; name:string; description:string|null; is_active:boolean }
export function campaignCategoryDto(row:CampaignCategoryRow) {
  return {id:String(row.id),name:row.name,description:row.description};
}
export interface CampaignDraftRow { id:bigint; organization_id:bigint; category_id:bigint; area_id:bigint|null; title:string; description:string; goal:string|null; starts_at:Date; ends_at:Date; status:string; created_at:Date; updated_at:Date }
// Only for authorized managers. Not a public projection.
export function campaignDraftDto(row:CampaignDraftRow) {
  if(!CAMPAIGN_STATUSES.some(s=>s===row.status)) throw new Error('Unknown campaign status');
  return {id:String(row.id),organizationId:String(row.organization_id),categoryId:String(row.category_id),areaId:row.area_id===null?null:String(row.area_id),title:row.title,description:row.description,goal:row.goal,startsAt:row.starts_at.toISOString(),endsAt:row.ends_at.toISOString(),status:row.status as CampaignStatus,createdAt:row.created_at.toISOString(),updatedAt:row.updated_at.toISOString()};
}
