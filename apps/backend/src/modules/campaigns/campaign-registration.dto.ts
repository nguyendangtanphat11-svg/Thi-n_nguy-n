import {CAMPAIGN_MEMBER_STATUSES} from './campaign.constants.js';
import type {CampaignMemberStatus} from '../organizations/foundation.types.js';
export interface CampaignRegistrationRow {
 readonly id:bigint;
 readonly campaign_id:bigint;
 readonly user_id:bigint;
 readonly status:string;
 readonly created_at:Date;
}
function project(row:CampaignRegistrationRow) {
 if(row.id<=0n || row.campaign_id<=0n || row.user_id<=0n || !CAMPAIGN_MEMBER_STATUSES.some(s=>s===row.status) || !Number.isFinite(row.created_at.getTime())) return null;
 return {registrationId:String(row.id),campaignId:String(row.campaign_id),status:row.status as CampaignMemberStatus,createdAt:row.created_at.toISOString()};
}
export function ownCampaignRegistrationDto(row:CampaignRegistrationRow,viewerId:bigint){
 return viewerId>0n && row.user_id===viewerId ? project(row) : null;
}
// Only after service authorization; never expose user IDs, contacts, profiles or private locations.
export function managedCampaignRegistrationDto(row:CampaignRegistrationRow,authorizedCampaignId:bigint){
 return authorizedCampaignId>0n && row.campaign_id===authorizedCampaignId ? project(row) : null;
}
