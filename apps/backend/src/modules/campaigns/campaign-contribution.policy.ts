import {z} from 'zod';

export const CAMPAIGN_TYPES=[
  'FUNDRAISING',
  'VOLUNTEER'
] as const;

export type CampaignType=
  typeof CAMPAIGN_TYPES[number];

export const fundraisingSchema=z.strictObject({

  campaignType:z.literal('FUNDRAISING'),

  targetAmount:z.string()
    .regex(/^[1-9][0-9]{0,17}$/),

});

export const volunteerSchema=z.strictObject({

  campaignType:z.literal('VOLUNTEER'),

  targetVolunteers:z.number()
    .int()
    .min(1)
    .max(100000),

  requirements:z.string()
    .trim()
    .max(4000)
    .optional()
    .default(''),

});

export const contributionSchema=
  z.discriminatedUnion(
    'campaignType',
    [
      fundraisingSchema,
      volunteerSchema
    ]
  );

export type ContributionInput=
  z.infer<typeof contributionSchema>;

export function parseContribution(
  input:unknown
):ContributionInput{

  return contributionSchema.parse(input);

}

export function isFundraising(
  type:CampaignType
):boolean{

  return type==='FUNDRAISING';

}

export function isVolunteer(
  type:CampaignType
):boolean{

  return type==='VOLUNTEER';

}

export function canEditContribution(
  campaignStatus:string,
  hasVerification:boolean
):boolean{

  return (
    campaignStatus==='PENDING'&&
    !hasVerification
  );

}

export function contributionData(
  input:ContributionInput
){

  if(input.campaignType==='FUNDRAISING'){

    return {

      campaign_type:input.campaignType,

      target_amount:input.targetAmount,

      target_volunteers:null,

      requirements:null

    };

  }

  return {

    campaign_type:input.campaignType,

    target_amount:null,

    target_volunteers:input.targetVolunteers,

    requirements:input.requirements||null

  };

}