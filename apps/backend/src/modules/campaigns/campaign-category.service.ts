import type {CommunityActor} from '../community/community.types.js';
import {profileTransaction} from '../organizations/profile.repository.js';
import {CAMPAIGN_CATEGORY_NAMES,CAMPAIGN_CATEGORY_PAGE_SIZE} from './campaign.constants.js';
import {campaignCategoryQuerySchema} from './campaign.validator.js';
import {isCampaignCategoryEligible} from './campaign.policy.js';
import {campaignCategoryDto} from './campaign.dto.js';
// Authenticated, private catalog only. Router deliberately unmounted in 10.5.1.
export function listCampaignCategories(actor:CommunityActor,input:unknown) {
  campaignCategoryQuerySchema.parse(input);
  return profileTransaction(actor,async tx=>{
    const rows=await tx.campaign_categories.findMany({where:{is_active:true,name:{in:[...CAMPAIGN_CATEGORY_NAMES]}},select:{id:true,name:true,description:true,is_active:true},orderBy:[{name:'asc'},{id:'asc'}],take:CAMPAIGN_CATEGORY_PAGE_SIZE});
    return {items:rows.filter(isCampaignCategoryEligible).map(campaignCategoryDto)};
  });
}
