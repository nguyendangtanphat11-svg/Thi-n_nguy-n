import type {
  Prisma
} from '../../generated/prisma/client.js';

import {
  CommunityError
} from '../../errors/community.error.js';

import {
  parseContribution,
  contributionData,
  canEditContribution
} from './campaign-contribution.policy.js';

type Tx=Prisma.TransactionClient;

const selection={

  campaign_id:true,

  campaign_type:true,

  target_amount:true,

  target_volunteers:true,

  requirements:true,

  created_at:true,

  updated_at:true

} as const;

type ContributionRow=
  Prisma.campaign_contribution_configGetPayload<{
    select:typeof selection
  }>;

function contributionDto(
  row:ContributionRow
){

  const parsed=parseContribution(

    row.campaign_type==='FUNDRAISING'

      ?{

        campaignType:'FUNDRAISING',

        targetAmount:
          row.target_amount?.toFixed(0)

      }

      :{

        campaignType:'VOLUNTEER',

        targetVolunteers:
          row.target_volunteers,

        requirements:
          row.requirements??''

      }
  );

  return {

    campaignId:String(row.campaign_id),

    ...parsed,

    createdAt:
      row.created_at.toISOString(),

    updatedAt:
      row.updated_at.toISOString()

  };

}

/**
 * Internal repository only.
 * The calling service must authorize the actor
 * and acquire the organization lock before use.
 */

export async function readCampaignContribution(

  tx:Tx,

  organizationId:bigint,

  campaignId:bigint

){

  const campaign=await tx.campaigns.findFirst({

    where:{

      id:campaignId,

      organization_id:organizationId

    },

    select:{id:true}

  });

  if(!campaign){

    throw new CommunityError('NOT_FOUND');

  }

  const row=await tx
    .campaign_contribution_config
    .findUnique({

      where:{
        campaign_id:campaignId
      },

      select:selection

    });

  return row?contributionDto(row):null;

}

/**
 * Must run inside the same transaction
 * as the authorized campaign creation.
 */

export async function createCampaignContribution(

  tx:Tx,

  organizationId:bigint,

  campaignId:bigint,

  input:unknown

){

  const parsed=parseContribution(input);

  const campaign=await tx.campaigns.findFirst({

    where:{

      id:campaignId,

      organization_id:organizationId

    },

    select:{

      id:true,

      status:true,

      campaign_verifications:{

        take:1,

        select:{id:true}

      }

    }

  });

  if(!campaign){

    throw new CommunityError('NOT_FOUND');

  }

  if(!canEditContribution(

    campaign.status,

    campaign.campaign_verifications.length>0

  )){

    throw new CommunityError('FORBIDDEN');

  }

  const existing=await tx
    .campaign_contribution_config
    .findUnique({

      where:{
        campaign_id:campaignId
      },

      select:{
        campaign_id:true
      }

    });

  if(existing){

    throw new CommunityError('CONFLICT');

  }

  const row=await tx
    .campaign_contribution_config
    .create({

      data:{

        campaign_id:campaignId,

        ...contributionData(parsed)

      },

      select:selection

    });

  return contributionDto(row);

}