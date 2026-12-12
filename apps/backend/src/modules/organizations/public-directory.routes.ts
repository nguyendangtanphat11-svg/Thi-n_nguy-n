import {managedContext as directCampaignContext}
 from '../campaigns/campaign.repository.js';

import {canDraftCampaign as canDirectPublish}
 from './foundation.policy.js';

import {organizationEvidenceDevelopmentEnabled as directCampaignDevelopmentEnabled}
 from './organization-http.config.js';

// FIX-ORG-013

// ORG-SIMPLE.04.2.14.4B.3

import {
  insertNotification as insertCampaignReferralNotice
} from '../notifications/notification.repository.js';

// ORG-SIMPLE.04.2.14.4B.1

import {
  insertNotification as insertCampaignNotice
} from '../notifications/notification.repository.js';

import type {
  Prisma as CampaignNoticePrisma
} from '../../generated/prisma/client.js';

// ORG-SIMPLE.04.2.13E-FINAL.1
import {randomUUID as demoReferralUUID} from 'node:crypto';
import type {
  Request as DemoDonationRequest
} from 'express';

import {
  communityWriteMiddleware as demoDonationWriteMiddleware
} from '../../middlewares/community-http.middleware.js';

// ORG-FIX.01
import {profileTransaction} from './profile.repository.js';
import {getCommunityActor} from '../../middlewares/authentication.middleware.js';

import {createMediaReadRepository} from '../media/media.repository.js';
import {sameMediaAccessSnapshot} from '../media/media-access.policy.js';
import {readVerifiedCommunityBytes} from '../media/media-storage.service.js';

import {z} from 'zod';
import type {Prisma} from '../../generated/prisma/client.js';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import {createCommunityRouter} from '../community/community-router.js';
import {communityReadMiddleware} from '../../middlewares/community-http.middleware.js';
import {mutualAidIdSchema} from '../mutual-aid/validator.js';
import {action,id} from '../support/controller.js';
import {isCurrentVerification} from './foundation.policy.js';

const latest={orderBy:{id:'desc'},take:1,select:{status:true,reviewed_at:true,expires_at:true,review_note:true}} as const;
type Verification={status:string;reviewed_at:Date|null;expires_at:Date|null;review_note:string|null};
function isLocalTest(row:Verification|undefined){
 return row?.review_note==='LOCAL_DEVELOPMENT_TEST';
}

function current(row:Verification|undefined,now:Date){
 if(isLocalTest(row)&&process.env.NODE_ENV!=='development')return false;
 return isCurrentVerification(row?{status:row.status,reviewedAt:row.reviewed_at,expiresAt:row.expires_at}:null,now);
}

const brandingSelect={
 status:true,
 visibility:true,
 deleted_at:true
} as const;

const organizationFields={
 id:true,
 name:true,description:true,created_at:true,
 area_id:true,
 logo_id:true,
 cover_id:true,
 organization_verifications:latest,
 media_files_organizations_logo_idTomedia_files:{
   select:brandingSelect
 },
 media_files_organizations_cover_idTomedia_files:{
   select:brandingSelect
 }
} as const;

function publicImage(
 row:{status:string;visibility:string;deleted_at:Date|null}|null
){
 return !!row&&
   row.status==='APPROVED'&&
   row.visibility==='PUBLIC'&&
   row.deleted_at===null;
}

function publicBranding(
 row:Prisma.organizationsGetPayload<{select:typeof organizationFields}>,
 now:Date
){
 const canRead=current(row.organization_verifications[0],now);
 return {
  hasLogo:canRead&&publicImage(row.media_files_organizations_logo_idTomedia_files),
  hasCover:canRead&&publicImage(row.media_files_organizations_cover_idTomedia_files)
 };
}
const campaignFields={

 description:true,

 goal:true,

 campaign_contribution_config:{
   select:{
     campaign_type:true,
     target_amount:true,
     target_volunteers:true
   }
 },
status:true,id:true,title:true,organization_id:true,area_id:true,starts_at:true,ends_at:true,campaign_categories:{select:{name:true}},campaign_verifications:latest} as const;
type PublicCampaignRow = Prisma.campaignsGetPayload<{
 select: typeof campaignFields
}>;

// ORG-SIMPLE.04.2.1

function publicCampaignContribution(
  row:PublicCampaignRow
){

  const config=row.campaign_contribution_config;

  if(!config)return null;

  if(config.campaign_type==='FUNDRAISING'){

    const amount=config.target_amount;

    if(amount===null||!amount.gt(0)){
      return null;
    }

    return {
      campaignType:'FUNDRAISING' as const,
      targetAmount:amount.toFixed(0),
      targetVolunteers:null
    };

  }

  if(config.campaign_type==='VOLUNTEER'){

    const count=config.target_volunteers;

    if(
      count===null||
      !Number.isSafeInteger(count)||
      count<=0
    ){
      return null;
    }

    return {
      campaignType:'VOLUNTEER' as const,
      targetAmount:null,
      targetVolunteers:count
    };

  }

  return null;

}

// FIX-PROD-02.8E.1
function isProductionPublished(row: PublicCampaignRow): boolean {
  const verification = row.campaign_verifications[0];

  return (
    process.env.NODE_ENV === "production" &&
    row.status === "ACTIVE" &&
    verification?.review_note === "ORGANIZATION_DIRECT_PRODUCTION" &&
    current(verification, new Date())
  );
}

const campaignDto=(row:PublicCampaignRow,organizationVerification:Verification|undefined)=>({

 description:
   (
     isProductionPublished(row) ||
     (
       process.env.NODE_ENV === "development" &&
       ["PENDING", "APPROVED"].includes(row.status)
     )
   )
     ? row.description
     : null,

 goal:
   (
     isProductionPublished(row) ||
     (
       process.env.NODE_ENV === "development" &&
       ["PENDING", "APPROVED"].includes(row.status)
     )
   )
     ? row.goal
     : null,

 contribution:publicCampaignContribution(row),

 isTest:row.status!=='ACTIVE'||isLocalTest(row.campaign_verifications[0])||isLocalTest(organizationVerification),id:String(row.id),name:row.title,organizationId:String(row.organization_id),areaId:row.area_id?.toString()??null,
 startsAt:row.starts_at.toISOString(),endsAt:row.ends_at.toISOString(),categoryName:row.campaign_categories?.name??null,
});
const activeCampaign=(now:Date)=>({
  status:'ACTIVE',
  ...(process.env.NODE_ENV === "production"
    ? {}
    : {starts_at:{lte:now}}),
  ends_at:{gt:now},
 administrative_areas:{is_active:true},campaign_categories:{is_active:true}});
// ORG-SIMPLE.04.2-FIX-V3

// ORG-SIMPLE.04.2.13A
// Local preview is scoped to the existing demo organization.

// Publication uses an explicit owner decision.

function localCampaignPreview(
  remote:string|undefined,
  hostname:string
){

  return process.env.NODE_ENV==='development'&&
    [
      '127.0.0.1',
      '::1',
      '::ffff:127.0.0.1'
    ].includes(remote??'')&&
    [
      'localhost',
      '127.0.0.1',
      '::1',
      '[::1]'
    ].includes(hostname);

}

async function visibleCampaign(
  now:Date,
  allowLocalDemo:boolean
):Promise<Prisma.campaignsWhereInput>{

  if(!allowLocalDemo){
    return activeCampaign(now);
  }

  const rows=await getPrismaClient().$queryRaw<
    {id:bigint;updated_at:Date;details:unknown}[]
  >`
    SELECT c.id,c.updated_at,a.details
    FROM campaigns c
    JOIN audit_logs a
      ON a.entity_id=c.id
      AND a.entity_type='CAMPAIGN'
      AND a.action='CAMPAIGN_DEMO_PUBLISH'
    WHERE c.status IN ('PENDING','APPROVED')
      AND c.ends_at>${now}
    ORDER BY a.id DESC
    LIMIT 1000
  `;

  // FIX-ORG-013.2-V2

  const ids=new Set<bigint>();

  // Direct publication is independent of
  // the campaign content version.

  if(directCampaignDevelopmentEnabled(process.env)){

    const published=await getPrismaClient().$queryRaw<
      {id:bigint}[]
    >`
      SELECT DISTINCT c.id
      FROM campaigns c
      INNER JOIN audit_logs a
        ON a.entity_id=c.id
        AND a.entity_type='CAMPAIGN'
        AND a.action='CAMPAIGN_DEMO_PUBLISH'
      WHERE c.status IN ('PENDING','APPROVED')
        AND c.ends_at>${now}

        AND JSON_UNQUOTE(
          JSON_EXTRACT(a.details,'$.publicationMode')
        )='ORGANIZATION_DIRECT'

        AND JSON_TYPE(
          JSON_EXTRACT(a.details,'$.simulation')
        )='BOOLEAN'

        AND JSON_UNQUOTE(
          JSON_EXTRACT(a.details,'$.simulation')
        )='true'

        AND BINARY JSON_UNQUOTE(
          JSON_EXTRACT(a.details,'$.organizationId')
        )=BINARY CAST(c.organization_id AS CHAR)
    `;

    for(const campaign of published){

      ids.add(campaign.id);

    }

  }

  for(const row of rows){

    try{

      const details=(
        typeof row.details==='string'
          ?JSON.parse(row.details)
          :row.details
      ) as {
        version?:unknown;
        publicationMode?:unknown;
      }|null;

      if(details?.publicationMode==='ORGANIZATION_DIRECT'){
        continue;
      }

      if(
        details?.version===
          row.updated_at.toISOString()
      ){
        ids.add(row.id);
      }

    }catch{
      // Ignore invalid audit metadata.
    }

  }

  return {
    administrative_areas:{is_active:true},
    campaign_categories:{is_active:true},
    OR:[
      activeCampaign(now),
      {
        id:{in:[...ids]},
        status:{in:['PENDING','APPROVED']},
        ends_at:{gt:now}
      }
    ]
  };

}

function visibleVerification(
  row:PublicCampaignRow,
  now:Date,
  organizationVerification:Verification|undefined,
  allowLocalDemo:boolean
){

  const verification=
    row.campaign_verifications[0];

  if (row.status === "ACTIVE") {

    if (
      process.env.NODE_ENV === "production" &&
      (
        organizationVerification?.review_note !==
          "PRODUCTION_INDEPENDENT_REVIEW" ||
        verification?.review_note !==
          "ORGANIZATION_DIRECT_PRODUCTION"
      )
    ) {
      return false;
    }

    return current(verification, now);
  }

  return allowLocalDemo&&
    process.env.NODE_ENV==='development'&&
    ['PENDING','APPROVED'].includes(row.status)&&
    row.ends_at>now&&
    isLocalTest(organizationVerification)&&
    current(organizationVerification,now)&&
    (
      !verification||
      verification.status==='PENDING'||
      current(verification,now)
    );

}

const directoryQuery=z.strictObject({q:z.string().trim().max(100).optional(),areaId:mutualAidIdSchema.optional(),cursor:mutualAidIdSchema.optional()});
const campaignDirectoryQuery=directoryQuery.extend({campaignType:z.enum(['FUNDRAISING','VOLUNTEER']).optional(),organizationId:mutualAidIdSchema.optional(),phase:z.enum(['UPCOMING','RUNNING']).optional()});
const organizationVisibility={status:'APPROVED',administrative_areas:{is_active:true}};

async function takeVisibleDirectoryRows<T extends {id:bigint}>(
 load:(before:bigint|undefined,take:number)=>Promise<T[]>,
 isVisible:(row:T)=>boolean,
 limit:number,
 initialBefore?:bigint
):Promise<T[]>{
 const batchSize=60;
 const visible:T[]=[];
 let before:bigint|undefined=initialBefore;
 do{
  const rows=await load(before,batchSize);
  visible.push(...rows.filter(isVisible));
  if(visible.length>=limit||rows.length<batchSize)break;
  before=rows.at(-1)?.id;
 }while(before!==undefined);
 return visible.slice(0,limit);
}

async function loadPublicBranding(
 organizationId:bigint,
 slot:'logo'|'cover'
){
 return getPrismaClient().$transaction(async tx=>{
   const row=await tx.organizations.findFirst({
     where:{id:organizationId,...organizationVisibility},
     select:organizationFields
   });

   if(!row||
      !current(row.organization_verifications[0],new Date())){
     throw new CommunityError('NOT_FOUND');
   }

   const mediaId=slot==='logo'?row.logo_id:row.cover_id;

   if(mediaId===null){
     throw new CommunityError('NOT_FOUND');
   }

   const candidate=await createMediaReadRepository(tx)
     .findOrganizationBrandingCandidate(
       mediaId,
       organizationId,
       slot==='logo'?'AVATAR':'COVER',
       'public'
     );

   if(!candidate){
     throw new CommunityError('NOT_FOUND');
   }

   return candidate;
 },{isolationLevel:'RepeatableRead'});
}


// ORG-SIMPLE.04.2.2A

async function loadPublicCampaignImages(
  campaignId:bigint,
  allowLocalDemo:boolean,
  slot?:number
){

  const now=new Date();

  const visibility=await visibleCampaign(
    now,
    allowLocalDemo
  );

  return getPrismaClient().$transaction(
    async tx=>{

      const campaign=await tx.campaigns.findFirst({

        where:{
          ...visibility,
          id:campaignId,
          organizations:organizationVisibility
        },

        select:{
          ...campaignFields,

          organizations:{
            select:{
              area_id:true,
              organization_verifications:latest
            }
          }

        }

      });

      if(!campaign){
        throw new CommunityError('NOT_FOUND');
      }

      const orgVerification=
        campaign.organizations
          .organization_verifications[0];

      if(

        campaign.area_id!==
          campaign.organizations.area_id||

        !current(orgVerification,now)||

        !visibleVerification(
          campaign,
          now,
          orgVerification,
          allowLocalDemo
        )

      ){
        throw new CommunityError('NOT_FOUND');
      }

      const links=await tx.campaign_media.findMany({

        where:{

          campaign_id:campaignId,

          sort_order:slot===undefined
            ?{gte:0,lte:8}
            :slot

        },

        select:{
          media_id:true,
          sort_order:true
        },

        orderBy:{
          sort_order:'asc'
        },

        take:9

      });

      const repository=createMediaReadRepository(tx);

      const items=[];

      for(const link of links){

        const candidate=
          await repository.findPublicCampaignImageCandidate(
            link.media_id,
            campaignId,
            link.sort_order
          );

        if(candidate){

          items.push({
            slot:link.sort_order,
            candidate
          });

        }

      }

      return items;

    },
    {
      isolationLevel:'RepeatableRead'
    }
  );

}

async function directCampaignPublication(
 req:DemoDonationRequest,
 publish:boolean
){

 if(
  !directCampaignDevelopmentEnabled(process.env)||
  !localCampaignPreview(
   req.socket.remoteAddress,
   req.hostname
  )
 ){
  throw new CommunityError('FORBIDDEN');
 }

 const orgId=id(req,'organizationId');
 const campaignId=id(req,'campaignId');

 const input=publish
  ?z.strictObject({
    expectedUpdatedAt:z.iso.datetime({precision:3}),
    simulation:z.literal(true)
   }).parse(req.body)
  :null;

 return profileTransaction(
  getCommunityActor(req),
  async(tx,p)=>{

   const databases=await tx.$queryRaw<
    {database_name:string|null}[]
   >`SELECT DATABASE() AS database_name`;

   if(databases[0]?.database_name!=='community_connect'){
    throw new CommunityError('FORBIDDEN');
   }

   const context=await directCampaignContext(tx,p,orgId);
   const org=context.row;
   const now=new Date();

   const verification=
    await tx.organization_verifications.findFirst({
     where:{organization_id:orgId},
     orderBy:{id:'desc'},
     select:latest.select
    });

   if(
    p.roles.includes('ADMIN')||
    !p.permissions.includes('verification.submit')||
    !verification||
    !isLocalTest(verification)||
    !canDirectPublish(
     p,
     context.o,
     context.m,
     {
      status:verification.status,
      reviewedAt:verification.reviewed_at,
      expiresAt:verification.expires_at
     },
     now
    )
   ){
    throw new CommunityError('FORBIDDEN');
   }

   const locked=await tx.$queryRaw<{id:bigint}[]>`
    SELECT id
    FROM campaigns
    WHERE id=${campaignId}
     AND organization_id=${orgId}
    FOR UPDATE
   `;

   if(locked.length!==1){
    throw new CommunityError('NOT_FOUND');
   }

   const row=await tx.campaigns.findFirst({
    where:{
     id:campaignId,
     organization_id:orgId,
     status:{in:['PENDING','APPROVED']},
     administrative_areas:{is_active:true},
     campaign_categories:{is_active:true}
    },
    select:{
     ...campaignFields,
     updated_at:true
    }
   });

   if(
    !row||
    row.area_id===null||
    row.area_id!==org.area_id||
    row.ends_at<=now||
    row.ends_at<=row.starts_at||
    !publicCampaignContribution(row)||
    !visibleVerification(row,now,verification,true)
   ){
    throw new CommunityError('CONFLICT');
   }

   const version=row.updated_at.toISOString();

   if(input&&input.expectedUpdatedAt!==version){
    throw new CommunityError('CONFLICT');
   }

   const priorRows=await tx.$queryRaw<
    {id:bigint}[]
   >`
    SELECT id
    FROM audit_logs
    WHERE entity_type='CAMPAIGN'
      AND entity_id=${campaignId}
      AND action='CAMPAIGN_DEMO_PUBLISH'

      AND (

        (
          JSON_UNQUOTE(
            JSON_EXTRACT(details,'$.publicationMode')
          )='ORGANIZATION_DIRECT'

          AND JSON_TYPE(
            JSON_EXTRACT(details,'$.simulation')
          )='BOOLEAN'

          AND JSON_UNQUOTE(
            JSON_EXTRACT(details,'$.simulation')
          )='true'

          AND BINARY JSON_UNQUOTE(
            JSON_EXTRACT(details,'$.organizationId')
          )=BINARY ${String(orgId)}
        )

        OR

        (
          COALESCE(
            JSON_UNQUOTE(
              JSON_EXTRACT(details,'$.publicationMode')
            ),
            ''
          )<>'ORGANIZATION_DIRECT'

          AND JSON_UNQUOTE(
            JSON_EXTRACT(details,'$.version')
          )=${version}
        )

      )

    ORDER BY id DESC
    LIMIT 1
   `;

   const prior=priorRows[0];

   if(publish&&!prior){

    const details=JSON.stringify({
     organizationId:String(orgId),
     version,
     simulation:true,
     publicationMode:'ORGANIZATION_DIRECT'
    });

    const inserted=await tx.$executeRaw`
     INSERT INTO audit_logs
      (actor_id,entity_type,entity_id,action,details)
     VALUES
      (${p.userId},
       'CAMPAIGN',
       ${campaignId},
       'CAMPAIGN_DEMO_PUBLISH',
       ${details})
    `;

    if(inserted!==1){
     throw new CommunityError('CONFLICT');
    }

   }

   return {
    campaignId:String(campaignId),
    version,
    published:publish||!!prior,
    simulation:true,
    phase:row.starts_at>now?'UPCOMING':'RUNNING'
   };

  }
 );

}

export const publicOrganizationRouter=createCommunityRouter(router=>{
 if(process.env.ORGANIZATION_PUBLIC_DIRECTORY_ENABLED!=='true')return;
 const read=communityReadMiddleware('read','optional');
 const root='/public/organizations';

 // ORG-SIMPLE.04.2.7B

 const donationPath=
   '/campaigns/:campaignId/demo-donations';

 const donationRead=
   communityReadMiddleware('read','required');

 const donationWrite=
   demoDonationWriteMiddleware('profileWrite','json');

 const directPublicationPath=
  '/me/organizations/:organizationId/campaigns/:campaignId/direct-publication';

 router.get(
  directPublicationPath,
  ...donationRead,
  (_req,res,next)=>{
   res.setHeader('Cache-Control','no-store');
   next();
  },
  action(req=>directCampaignPublication(req,false))
 );

 router.post(
  directPublicationPath,
  ...donationWrite,
  (_req,res,next)=>{
   res.setHeader('Cache-Control','no-store');
   next();
  },
  action(req=>directCampaignPublication(req,true))
 );


// ORG-SIMPLE.04.2.13B-FIX-V2


// QA-MA-004

router.get(
  '/me/campaign-volunteer-registrations',

  ...donationRead,

  (_req,res,next)=>{

    res.setHeader('Cache-Control','no-store');
    res.vary('Authorization');

    next();

  },

  action(async req=>{

    const local=localCampaignPreview(
      req.socket.remoteAddress,
      req.hostname
    );

    if(!local||
       process.env.NODE_ENV!=='development'){
      throw new CommunityError('NOT_FOUND');
    }

    const query=z.strictObject({

      status:z.enum([
        'ALL',
        'REGISTERED',
        'CANCELLED'
      ]).optional(),

      page:z.string()
        .regex(/^[1-9][0-9]{0,3}$/)
        .optional()

    }).parse(req.query);

    const status=query.status??'ALL';
    const page=Number(query.page??'1');
    const offset=(page-1)*20;

    const now=new Date();

    const visibility=await visibleCampaign(
      now,true
    );

    return profileTransaction(
      getCommunityActor(req),

      async(tx,p)=>{

        if(
          p.roles.includes('ADMIN')||
          !p.permissions.includes('profile.read')
        ){
          throw new CommunityError('FORBIDDEN');
        }

        // The authenticated account is the only
        // permitted registration owner.

        const rows=await tx.$queryRaw<
          {
            campaign_id:bigint;
            status:string;
            created_at:Date;
            updated_at:Date;
          }[]
        >`

          SELECT
            campaign_id,
            status,
            created_at,
            updated_at

          FROM campaign_demo_volunteers

          WHERE user_id=${p.userId}

          AND status IN (
            'REGISTERED','CANCELLED'
          )

          AND (
            ${status}='ALL'
            OR status=${status}
          )

          ORDER BY
            updated_at DESC,
            campaign_id DESC

          LIMIT 21 OFFSET ${offset}

        `;

        const selected=rows.slice(0,20);

        const ids=selected.map(
          row=>row.campaign_id
        );

        const campaigns=ids.length
          ?await tx.campaigns.findMany({

            where:{
              ...visibility,
              id:{in:ids},
              organizations:organizationVisibility
            },

            select:{
              ...campaignFields,

              organizations:{
                select:{
                  area_id:true,
                  organization_verifications:latest
                }
              }
            }

          })
          :[];

        // Campaign metadata is exposed only
        // when its current visibility permits it.

        const visible=new Map(

          campaigns.filter(campaign=>{

            const verification=
              campaign.organizations
                .organization_verifications[0];

            return (
              campaign.area_id===
                campaign.organizations.area_id&&

              visibleVerification(
                campaign,
                now,
                verification,
                local
              )&&

              publicCampaignContribution(
                campaign
              )?.campaignType==='VOLUNTEER'
            );

          }).map(campaign=>[

            String(campaign.id),

            campaign.title

          ])

        );

        return {

          page,

          hasMore:rows.length>20,

          items:selected.map(row=>{

            const campaignId=String(
              row.campaign_id
            );

            const title=visible.get(
              campaignId
            );

            return {

              campaignId,

              title:title??null,

              canView:typeof title==='string',

              status:row.status,

              simulation:true,

              createdAt:
                row.created_at.toISOString(),

              updatedAt:
                row.updated_at.toISOString()

            };

          })

        };

      }

    );

  },{query:true})

);

const volunteerPath=
  '/campaigns/:campaignId/demo-volunteers';


type CampaignDemoNoticeKind=
  'DONATION'|
  'VOLUNTEER_REGISTERED'|
  'VOLUNTEER_CANCELLED';

async function notifyDemoCampaignOwner(
  tx:CampaignNoticePrisma.TransactionClient,
  campaignId:bigint,
  organizationId:bigint,
  actorId:bigint,
  kind:CampaignDemoNoticeKind
){

  const organization=await tx.organizations.findFirst({

    where:{
      id:organizationId,
      status:'APPROVED'
    },

    select:{
      created_by:true
    }

  });

  if(!organization)return;

  const recipient=organization.created_by;

  if(recipient===actorId)return;

  const membership=await tx.organization_members.findFirst({

    where:{
      organization_id:organizationId,
      user_id:recipient,
      member_role:'OWNER',
      status:'ACTIVE'
    },

    select:{id:true}

  });

  if(!membership)return;

  const blocked=await tx.user_blocks.findFirst({

    where:{
      OR:[
        {
          blocker_id:recipient,
          blocked_id:actorId
        },
        {
          blocker_id:actorId,
          blocked_id:recipient
        }
      ]
    },

    select:{blocker_id:true}

  });

  if(blocked)return;

  const messages={

    DONATION:{
      type:'CAMPAIGN_DEMO_DONATION_RECEIVED',
      title:'Có lượt ủng hộ mới',
      body:'Chiến dịch của bạn vừa nhận một khoản ủng hộ mô phỏng.'
    },

    VOLUNTEER_REGISTERED:{
      type:'CAMPAIGN_DEMO_VOLUNTEER_REGISTERED',
      title:'Tình nguyện viên mới',
      body:'Có thành viên đăng ký tham gia chiến dịch mô phỏng của bạn.'
    },

    VOLUNTEER_CANCELLED:{
      type:'CAMPAIGN_DEMO_VOLUNTEER_CANCELLED',
      title:'Hủy đăng ký tình nguyện',
      body:'Một thành viên đã hủy đăng ký tham gia chiến dịch mô phỏng.'
    }

  } as const;

  const message=messages[kind];

  await insertCampaignNotice(tx,{

    userId:recipient,
    type:message.type,
    title:message.title,
    body:message.body,

    payload:{
      campaignId:String(campaignId),
      organizationId:String(organizationId),
      simulation:true
    }

  });

}

async function demoVolunteer(
  req:DemoDonationRequest,write:boolean,participants=false){

  if(!localCampaignPreview(
    req.socket.remoteAddress,
    req.hostname
  )||process.env.NODE_ENV!=='development'){
    throw new CommunityError('NOT_FOUND');
  }

  const campaignId=id(req,'campaignId');

  const input=write&&!participants?z.strictObject({
        action:z.enum(['REGISTER','CANCEL'])
      }).parse(req.body)
    :null;

  const now=new Date();

  const visibility=await visibleCampaign(now,true);

  return profileTransaction(
    getCommunityActor(req),

    async(tx,p)=>{

      if(
        p.roles.includes('ADMIN')||
        !p.permissions.includes('profile.read')
      ){
        throw new CommunityError('FORBIDDEN');
      }

      if(write){

        const locked=await tx.$queryRaw<
          {id:bigint}[]
        >`
          SELECT id FROM campaigns
          WHERE id=${campaignId}
          FOR UPDATE
        `;

        if(locked.length!==1){
          throw new CommunityError('NOT_FOUND');
        }

      }

      const campaign=await tx.campaigns.findFirst({

        where:{
          ...visibility,
          id:campaignId,
          organizations:organizationVisibility
        },

        select:{
          ...campaignFields,
          organizations:{
            select:{
              area_id:true,
              organization_verifications:latest
            }
          }
        }

      });

      if(!campaign){
        throw new CommunityError('NOT_FOUND');
      }

      const verification=
        campaign.organizations
          .organization_verifications[0];

      if(
        !['PENDING','APPROVED'].includes(
          campaign.status
        )||
        campaign.area_id!==
          campaign.organizations.area_id||
        campaign.ends_at<=new Date()||
        !isLocalTest(verification)||
        !current(verification,new Date())||
        !visibleVerification(
          campaign,now,verification,true
        )
      ){
        throw new CommunityError('NOT_FOUND');
      }

      const config=publicCampaignContribution(
        campaign
      );

      if(config?.campaignType!=='VOLUNTEER'){
        throw new CommunityError('NOT_FOUND');
      }

      const target=config.targetVolunteers;

      if(
        typeof target!=='number'||
        !Number.isSafeInteger(target)||
        target<=0
      ){
        throw new CommunityError('CONFLICT');
      }


// ORG-SIMPLE.04.2.13E-FINAL

if(participants){

  const query=z.strictObject({
    page:z.string()
      .regex(/^[1-9][0-9]{0,3}$/)
      .optional()
  }).parse(req.query);

  const page=Number(query.page??'1');
  const offset=(page-1)*20;

  const ownRows=await tx.$queryRaw<
    {consent:string|null}[]
  >`
    SELECT (
      SELECT a.action
      FROM audit_logs a
      WHERE a.actor_id=v.user_id
        AND a.entity_type='CAMPAIGN'
        AND a.entity_id=v.campaign_id
        AND a.action IN (
          'CAMPAIGN_VOLUNTEER_PUBLIC',
          'CAMPAIGN_VOLUNTEER_PRIVATE'
        )
        AND a.created_at>=v.updated_at
      ORDER BY a.id DESC
      LIMIT 1
    ) AS consent
    FROM campaign_demo_volunteers v
    WHERE v.campaign_id=${campaignId}
      AND v.user_id=${p.userId}
      AND v.status='REGISTERED'
    LIMIT 1
  `;

  const registered=ownRows.length===1;

  const publicIdentity=
    ownRows[0]?.consent==='CAMPAIGN_VOLUNTEER_PUBLIC';

  if(write){

    const body=z.strictObject({
      publicIdentity:z.boolean()
    }).parse(req.body);

    if(!registered){
      throw new CommunityError('FORBIDDEN');
    }

    if(body.publicIdentity!==publicIdentity){

      const event=body.publicIdentity
        ?'CAMPAIGN_VOLUNTEER_PUBLIC'
        :'CAMPAIGN_VOLUNTEER_PRIVATE';

      const saved=await tx.$executeRaw`
        INSERT INTO audit_logs (
          actor_id,
          entity_type,
          entity_id,
          action,
          details,
          created_at
        )
        VALUES (
          ${p.userId},
          'CAMPAIGN',
          ${campaignId},
          ${event},
          JSON_OBJECT(
            'publicIdentity',
            ${body.publicIdentity}
          ),
          UTC_TIMESTAMP(3)
        )
      `;

      if(saved!==1){
        throw new CommunityError('CONFLICT');
      }
    }

    return {
      campaignId:String(campaignId),
      saved:true
    };
  }

  const rows=await tx.$queryRaw<
    {
      user_id:bigint;
      consent:string|null;
    }[]
  >`
    SELECT v.user_id,
      (
        SELECT a.action
        FROM audit_logs a
        WHERE a.actor_id=v.user_id
          AND a.entity_type='CAMPAIGN'
          AND a.entity_id=v.campaign_id
          AND a.action IN (
            'CAMPAIGN_VOLUNTEER_PUBLIC',
            'CAMPAIGN_VOLUNTEER_PRIVATE'
          )
          AND a.created_at>=v.updated_at
        ORDER BY a.id DESC
        LIMIT 1
      ) AS consent
    FROM campaign_demo_volunteers v
    WHERE v.campaign_id=${campaignId}
      AND v.status='REGISTERED'
    ORDER BY v.updated_at DESC,v.user_id DESC
    LIMIT 21 OFFSET ${offset}
  `;

  const participantPage=rows.slice(0,20);

  const visibleIds=participantPage
    .filter(row=>
      row.user_id===p.userId||
      row.consent!=='CAMPAIGN_VOLUNTEER_PRIVATE'
    )
    .map(row=>row.user_id);

  const accounts=visibleIds.length
    ?await tx.users.findMany({
      where:{
        id:{in:visibleIds},
        status:'ACTIVE',
        deleted_at:null,

        OR:[
          {id:p.userId},
          {
            user_profiles:{
              is:{profile_visibility:'PUBLIC'}
            }
          }
        ],

        user_blocks_user_blocks_blocker_idTousers:{
          none:{blocked_id:p.userId}
        },

        user_blocks_user_blocks_blocked_idTousers:{
          none:{blocker_id:p.userId}
        }
      },

      select:{
        id:true,
        user_profiles:{
          select:{
            display_name:true,
            full_name:true
          }
        }
      }
    })
    :[];

  const names=new Map(
    accounts.flatMap(user=>{

      const name=(
        user.user_profiles?.display_name?.trim()||
        (
          user.id===p.userId
            ?user.user_profiles?.full_name?.trim()
            :undefined
        )
      )?.slice(0,100);

      return name
        ?[[String(user.id),name] as const]
        :[];
    })
  );

  return {

    campaignId:String(campaignId),
    simulation:true,
    page,
    registered,
    publicIdentity,
    hasMore:rows.length>20,

    items:participantPage.map((row,index)=>{

      const accountId=String(row.user_id);
      const name=names.get(accountId);

      return {
        number:offset+index+1,
        displayName:name??null,
        userId:name?accountId:null,
        isOwn:row.user_id===p.userId
      };

    })
  };

}

async function countRegistered(){

        const rows=await tx.$queryRaw<
          {total:bigint}[]
        >`
          SELECT COUNT(*) AS total
          FROM campaign_demo_volunteers
          WHERE campaign_id=${campaignId}
            AND status='REGISTERED'
        `;

        const count=Number(rows[0]?.total??0n);

        if(!Number.isSafeInteger(count)||count<0){
          throw new CommunityError('CONFLICT');
        }

        return count;

      }

      const rows=await tx.$queryRaw<
        {status:string}[]
      >`
        SELECT status
        FROM campaign_demo_volunteers
        WHERE campaign_id=${campaignId}
          AND user_id=${p.userId}
        LIMIT 1
      `;

      const previous=rows[0]?.status;

      let registered=previous==='REGISTERED';

      if(input?.action==='REGISTER'&&!registered){

        if(await countRegistered()>=target){
          throw new CommunityError('CONFLICT');
        }

        if(previous==='CANCELLED'){

          const changed=await tx.$executeRaw`
            UPDATE campaign_demo_volunteers
            SET status='REGISTERED',
                updated_at=UTC_TIMESTAMP(3)
            WHERE campaign_id=${campaignId}
              AND user_id=${p.userId}
              AND status='CANCELLED'
          `;

          if(changed!==1){
            throw new CommunityError('CONFLICT');
          }

        }else{

          const inserted=await tx.$executeRaw`
            INSERT INTO campaign_demo_volunteers
              (
                campaign_id,user_id,status,
                created_at,updated_at
              )
            VALUES (
              ${campaignId},
              ${p.userId},
              'REGISTERED',
              UTC_TIMESTAMP(3),
              UTC_TIMESTAMP(3)
            )
          `;

          if(inserted!==1){
            throw new CommunityError('CONFLICT');
          }

        }

        registered=true;

        await notifyDemoCampaignOwner(
          tx,
          campaignId,
          campaign.organization_id,
          p.userId,
          'VOLUNTEER_REGISTERED'
        );

      }

      if(input?.action==='CANCEL'&&registered){

        const changed=await tx.$executeRaw`
          UPDATE campaign_demo_volunteers
          SET status='CANCELLED',
              updated_at=UTC_TIMESTAMP(3)
          WHERE campaign_id=${campaignId}
            AND user_id=${p.userId}
            AND status='REGISTERED'
        `;

        if(changed!==1){
          throw new CommunityError('CONFLICT');
        }

        registered=false;

        await notifyDemoCampaignOwner(
          tx,
          campaignId,
          campaign.organization_id,
          p.userId,
          'VOLUNTEER_CANCELLED'
        );

      }

      return {
        campaignId:String(campaignId),
        simulation:true,
        targetVolunteers:target,
        registeredCount:await countRegistered(),
        registered
      };

    }
  );

}

router.get(
  volunteerPath,
  ...donationRead,
  (_req,res,next)=>{
    res.setHeader('Cache-Control','no-store');
    next();
  },
  action(req=>demoVolunteer(req,false))
);

router.post(
  volunteerPath,
  ...donationWrite,
  (_req,res,next)=>{
    res.setHeader('Cache-Control','no-store');
    next();
  },
  action(req=>demoVolunteer(req,true))
);



router.get(
  volunteerPath+'/participants',
  ...donationRead,
  (_req,res,next)=>{
    res.setHeader('Cache-Control','no-store');
    res.vary('Authorization');
    next();
  },
  action(
    req=>demoVolunteer(req,false,true),
    {query:true}
  )
);

router.post(
  volunteerPath+'/participants',
  ...donationWrite,
  (_req,res,next)=>{
    res.setHeader('Cache-Control','no-store');
    res.vary('Authorization');
    next();
  },
  action(req=>demoVolunteer(req,true,true))
);

// ORG-SIMPLE.04.2.13C

router.get(

  '/me/organizations/:organizationId/campaigns/:campaignId/demo-volunteer-management',

  ...donationRead,

  (_req,res,next)=>{
    res.setHeader('Cache-Control','no-store');
    res.vary('Authorization');
    next();
  },

  action(async req=>{

    if(!localCampaignPreview(
      req.socket.remoteAddress,
      req.hostname
    )||process.env.NODE_ENV!=='development'){
      throw new CommunityError('NOT_FOUND');
    }

    const orgId=id(req,'organizationId');
    const campaignId=id(req,'campaignId');

    const query=z.strictObject({

      status:z.enum([
        'ALL','REGISTERED','CANCELLED'
      ]).optional(),

      page:z.string()
        .regex(/^[1-9][0-9]{0,3}$/)
        .optional()

    }).parse(req.query);

    const status=query.status??'ALL';
    const page=Number(query.page??'1');
    const offset=(page-1)*20;

    return profileTransaction(
      getCommunityActor(req),

      async(tx,p)=>{

        if(
          p.roles.includes('ADMIN')||
          !p.permissions.includes('profile.read')
        ){
          throw new CommunityError('FORBIDDEN');
        }

        const owner=await tx.organizations.findFirst({

          where:{
            id:orgId,
            created_by:p.userId,
            ...organizationVisibility
          },

          select:{
            id:true,
            area_id:true,
            organization_verifications:latest
          }

        });

        if(!owner){
          throw new CommunityError('NOT_FOUND');
        }

        const membership=
          await tx.organization_members.findFirst({

            where:{
              organization_id:orgId,
              user_id:p.userId,
              member_role:'OWNER',
              status:'ACTIVE'
            },

            select:{user_id:true}

          });

        if(!membership){
          throw new CommunityError('FORBIDDEN');
        }

        const campaign=await tx.campaigns.findFirst({

          where:{
            id:campaignId,
            organization_id:orgId,
            administrative_areas:{is_active:true},
            campaign_categories:{is_active:true}
          },

          select:campaignFields

        });

        if(!campaign||campaign.area_id!==owner.area_id){
          throw new CommunityError('NOT_FOUND');
        }

        const config=publicCampaignContribution(campaign);

        if(config?.campaignType!=='VOLUNTEER'){

          return {
            campaignId:String(campaignId),
            applicable:false,
            simulation:true
          };

        }

        const verification=
          owner.organization_verifications[0];

        const now=new Date();

        if(
          !isLocalTest(verification)||
          !current(verification,now)||
          !['PENDING','APPROVED'].includes(campaign.status)||
          !visibleVerification(
            campaign,now,verification,true
          )
        ){
          throw new CommunityError('FORBIDDEN');
        }

        const target=config.targetVolunteers;

        if(
          typeof target!=='number'||
          !Number.isSafeInteger(target)||
          target<=0
        ){
          throw new CommunityError('CONFLICT');
        }

        const counts=await tx.$queryRaw<
          {registered:bigint;cancelled:bigint}[]
        >`
          SELECT

            COUNT(
              CASE WHEN status='REGISTERED' THEN 1 END
            ) AS registered,

            COUNT(
              CASE WHEN status='CANCELLED' THEN 1 END
            ) AS cancelled

          FROM campaign_demo_volunteers

          WHERE campaign_id=${campaignId}
        `;

        const registered=Number(
          counts[0]?.registered??0n
        );

        const cancelled=Number(
          counts[0]?.cancelled??0n
        );

        if(
          !Number.isSafeInteger(registered)||
          !Number.isSafeInteger(cancelled)||
          registered<0||cancelled<0
        ){
          throw new CommunityError('CONFLICT');
        }

        const rows=await tx.$queryRaw<
          {status:string;updated_at:Date;user_id:bigint}[]
        >`
          SELECT status,updated_at,user_id
          FROM campaign_demo_volunteers

          WHERE campaign_id=${campaignId}

            AND (
              ${status}='ALL'
              OR status=${status}
            )

          ORDER BY updated_at DESC,user_id DESC

          LIMIT 21 OFFSET ${offset}
        `;

        // ORG-SIMPLE.04.2.13E-FIX.05

        const volunteerPage=rows.slice(0,20);

        const volunteerIds=Array.from(
          new Set(volunteerPage.map(row=>row.user_id))
        );

        const volunteerAccounts=volunteerIds.length
          ?await tx.users.findMany({
            where:{
              id:{in:volunteerIds},
              status:'ACTIVE',
              deleted_at:null,

              OR:[
                {id:p.userId},
                {
                  user_profiles:{
                    is:{profile_visibility:'PUBLIC'}
                  }
                }
              ],

              user_blocks_user_blocks_blocker_idTousers:{
                none:{blocked_id:p.userId}
              },

              user_blocks_user_blocks_blocked_idTousers:{
                none:{blocker_id:p.userId}
              }
            },

            select:{
              id:true,
              user_profiles:{
                select:{
                  display_name:true,
                  full_name:true
                }
              }
            }
          })
          :[];

        const volunteerIdentities=new Map(
          volunteerAccounts.flatMap(user=>{

            const displayName=(
              user.user_profiles?.display_name?.trim()||
              (
                user.id===p.userId
                  ?user.user_profiles?.full_name?.trim()
                  :undefined
              )
            )?.slice(0,100);

            return displayName
              ?[[
                String(user.id),
                {
                  displayName,
                  userId:String(user.id)
                }
              ] as const]
              :[];
          })
        );

        return {

          campaignId:String(campaignId),

          applicable:true,

          simulation:true,

          target,

          registered,

          cancelled,

          remaining:Math.max(0,target-registered),

          page,

          hasMore:rows.length>20,

          items:rows.slice(0,20).map((row,index)=>({

            number:offset+index+1,

            displayName:volunteerIdentities
              .get(String(row.user_id))
              ?.displayName??null,

            userId:volunteerIdentities
              .get(String(row.user_id))
              ?.userId??null,

            status:row.status,

            updatedAt:row.updated_at.toISOString()

          }))

        };

      }
    );

  },{query:true})

);


// ORG-SIMPLE.04.2.13D

router.get(

  '/campaigns/:campaignId/demo-activity',

  ...donationRead,

  (_req,res,next)=>{
    res.setHeader('Cache-Control','no-store');
    res.vary('Authorization');
    next();
  },

  action(async req=>{

    if(!localCampaignPreview(
      req.socket.remoteAddress,
      req.hostname
    )||process.env.NODE_ENV!=='development'){
      throw new CommunityError('NOT_FOUND');
    }

    const campaignId=id(req,'campaignId');

    const now=new Date();

    const visibility=await visibleCampaign(now,true);

    return profileTransaction(
      getCommunityActor(req),

      async(tx,p)=>{

        if(!p.permissions.includes('profile.read')){
          throw new CommunityError('FORBIDDEN');
        }

        const campaign=await tx.campaigns.findFirst({

          where:{
            ...visibility,
            id:campaignId,
            organizations:organizationVisibility
          },

          select:{
            ...campaignFields,
            organizations:{
              select:{
                created_by:true,
                name:true,
                area_id:true,
                organization_verifications:latest
              }
            }
          }

        });

        if(!campaign){
          throw new CommunityError('NOT_FOUND');
        }

        const organization=campaign.organizations;

        const verification=
          organization.organization_verifications[0];

        if(
          !['PENDING','APPROVED'].includes(campaign.status)||
          campaign.area_id!==organization.area_id||
          !isLocalTest(verification)||
          !current(verification,now)||
          !visibleVerification(
            campaign,now,verification,true
          )
        ){
          throw new CommunityError('NOT_FOUND');
        }

        const owner=await tx.organization_members.findFirst({

          where:{
            organization_id:campaign.organization_id,
            user_id:organization.created_by,
            member_role:'OWNER',
            status:'ACTIVE',
            users:{
              status:'ACTIVE',
              deleted_at:null
            }
          },

          select:{user_id:true}

        });

        if(!owner){
          throw new CommunityError('NOT_FOUND');
        }

        const common={
          campaign_id:campaignId,
          author_id:owner.user_id,
          media_id:null
        };

        const select={
          id:true,
          content:true,
          created_at:true
        } as const;

        const updates=await tx.campaign_updates.findMany({

          where:{
            ...common,
            content:{
              startsWith:'{"version":2,"kind":"DEMO_PUBLIC_ACTIVITY",'
            }
          },

          select,
          orderBy:{id:'desc'},
          take:20

        });

        const reports=await tx.campaign_reports.findMany({

          where:{
            ...common,
            content:{
              startsWith:'{"version":2,"kind":"DEMO_PUBLIC_REPORT",'
            }
          },

          select,
          orderBy:{id:'desc'},
          take:20

        });

        const schema=z.strictObject({
          version:z.literal(2),
          kind:z.enum([
            'DEMO_PUBLIC_ACTIVITY',
            'DEMO_PUBLIC_REPORT'
          ]),
          type:z.enum([
            'ANNOUNCEMENT',
            'PROGRESS',
            'REPORT'
          ]),
          title:z.string().trim().min(1).max(200),
          body:z.string().trim().min(1).max(2000),
          publishDemo:z.literal(true)
        });

        function parse(
          row:{
            id:bigint;
            content:string;
            created_at:Date;
          },
          report:boolean
        ){

          try{

            const entry=schema.parse(
              JSON.parse(row.content)
            );

            if(
              report!==(entry.type==='REPORT')||
              report!==(entry.kind==='DEMO_PUBLIC_REPORT')
            ){
              return [];
            }

            return [{

              id:(report?'R-':'A-')+String(row.id),

              type:entry.type,

              title:entry.title,

              body:entry.body,

              createdAt:row.created_at.toISOString()

            }];

          }catch{
            return [];
          }

        }

        const items=[

          ...updates.flatMap(row=>parse(row,false)),

          ...reports.flatMap(row=>parse(row,true))

        ].sort((a,b)=>
          b.createdAt.localeCompare(a.createdAt)
        ).slice(0,20);

        return {
          campaignId:String(campaignId),
          organizationName:organization.name,
          simulation:true,
          items
        };

      }
    );

  })

);

// ORG-SIMPLE.04.2.13E-B
const donationInput=z.strictObject({

  publicIdentity:z.boolean().optional().default(false),


  amount:z.string()
    .regex(/^[1-9][0-9]{0,7}$/)
    .transform(Number)
    .refine(n=>n>=1000&&n<=10000000),

  requestId:z.string()
    .uuid()
    .transform(v=>v.toLowerCase()),

  referralCode:z.string()
    .uuid()
    .transform(v=>v.toLowerCase())
    .optional()

});

 async function demoDonation(
   req:DemoDonationRequest,
   create:boolean,history=false,referral=false,ledger=false
 ){

   const local=localCampaignPreview(
     req.socket.remoteAddress,
     req.hostname
   );

   if(!local||process.env.NODE_ENV!=='development'){
     throw new CommunityError('NOT_FOUND');
   }

   const campaignId=id(req,'campaignId');

   const input=create
     ?donationInput.parse(req.body)
     :null;

   const now=new Date();

   const visibility=await visibleCampaign(
     now,true
   );

   return profileTransaction(
     getCommunityActor(req),

     async(tx,p)=>{

       if(
         p.roles.includes('ADMIN')||
         !p.permissions.includes('profile.read')
       ){
         throw new CommunityError('FORBIDDEN');
       }

       // Serialize writes for the same campaign.

       if(create||((referral||ledger)&&req.method==='POST')){

         const locked=await tx.$queryRaw<
           {id:bigint}[]
         >`
           SELECT id
           FROM campaigns
           WHERE id=${campaignId}
           FOR UPDATE
         `;

         if(locked.length!==1){
           throw new CommunityError('NOT_FOUND');
         }

       }

       const campaign=await tx.campaigns.findFirst({

         where:{
           ...visibility,
           id:campaignId,
           organizations:organizationVisibility
         },

         select:{
           ...campaignFields,

           organizations:{
             select:{
               area_id:true,
               organization_verifications:latest
             }
           }
         }

       });

       if(!campaign){
         throw new CommunityError('NOT_FOUND');
       }

       const verification=
         campaign.organizations
           .organization_verifications[0];

       if(
         !['PENDING','APPROVED'].includes(
           campaign.status
         )||

         campaign.area_id!==
           campaign.organizations.area_id||

         campaign.ends_at<=new Date()||

         !isLocalTest(verification)||

         !current(verification,new Date())||

         !visibleVerification(
           campaign,
           now,
           verification,
           local
         )
       ){
         throw new CommunityError('NOT_FOUND');
       }

       // Only fundraising campaigns are eligible.

       const configs=await tx.$queryRaw<
         {target:string}[]
       >`
         SELECT CAST(target_amount AS CHAR) AS target
         FROM campaign_contribution_config
         WHERE campaign_id=${campaignId}
           AND campaign_type='FUNDRAISING'
           AND target_amount>0
         LIMIT 1
       `;

       const target=configs[0]?.target;

       if(
         typeof target!=='string'||
         !/^[1-9][0-9]{0,17}$/.test(target)
       ){
         throw new CommunityError('NOT_FOUND');
       }


       // ORG-SIMPLE.04.2.8


       // ORG-SIMPLE.04.2.9


       // ORG-SIMPLE.04.2.11

       if(ledger){

         const owner=await tx.organizations.findFirst({
           where:{
             id:campaign.organization_id,
             created_by:p.userId,
             status:'APPROVED'
           },
           select:{id:true}
         });

         const membership=owner
           ?await tx.organization_members.findFirst({
             where:{
               organization_id:campaign.organization_id,
               user_id:p.userId,
               member_role:'OWNER',
               status:'ACTIVE'
             },
             select:{user_id:true}
           })
           :null;

         const canWrite=Boolean(owner&&membership);

         const expenseSchema=z.strictObject({
           purpose:z.string().trim().min(1).max(200),
           amount:z.string()
             .regex(/^[1-9][0-9]{0,7}$/)
             .transform(Number)
             .refine(n=>n>=1000&&n<=10000000),
           requestId:z.string().uuid()
             .transform(v=>v.toLowerCase())
         });

         const body=req.method==='POST'
           ?expenseSchema.parse(req.body)
           :null;

         if(body){

           if(!canWrite){
             throw new CommunityError('FORBIDDEN');
           }

           const previous=await tx.$queryRaw<
             {amount:number;purpose:string}[]
           >`
             SELECT amount,purpose
             FROM campaign_demo_expenses
             WHERE campaign_id=${campaignId}
               AND created_by=${p.userId}
               AND request_id=${body.requestId}
             LIMIT 1
           `;

           if(previous.length){

             if(
               Number(previous[0]!.amount)!==body.amount||
               previous[0]!.purpose!==body.purpose
             ){
               throw new CommunityError('CONFLICT');
             }

           }else{

             const income=await tx.$queryRaw<
               {total:string;count:bigint}[]
             >`
               SELECT
                 CAST(COALESCE(SUM(amount),0) AS CHAR) AS total,
                 COUNT(*) AS count
               FROM campaign_demo_donations
               WHERE campaign_id=${campaignId}
             `;

             const expenses=await tx.$queryRaw<
               {total:string;count:bigint}[]
             >`
               SELECT
                 CAST(COALESCE(SUM(amount),0) AS CHAR) AS total,
                 COUNT(*) AS count
               FROM campaign_demo_expenses
               WHERE campaign_id=${campaignId}
             `;

             const available=
               BigInt(income[0]?.total??'0')-
               BigInt(expenses[0]?.total??'0');

             if(BigInt(body.amount)>available){
               throw new CommunityError('CONFLICT');
             }

             if(
               (income[0]?.count??0n)+
               (expenses[0]?.count??0n)>=5000n
             ){
               throw new CommunityError('CONFLICT');
             }

             const inserted=await tx.$executeRaw`
               INSERT INTO campaign_demo_expenses
               (
                 campaign_id,
                 created_by,
                 purpose,
                 amount,
                 request_id,
                 created_at
               )
               VALUES (
                 ${campaignId},
                 ${p.userId},
                 ${body.purpose},
                 ${body.amount},
                 ${body.requestId},
                 UTC_TIMESTAMP(3)
               )
             `;

             if(inserted!==1){
               throw new CommunityError('CONFLICT');
             }

           }

         }

         // Read both sides inside the same transaction.

         const incomeRows=await tx.$queryRaw<
           {id:string;amount:string;created_at:Date}[]
         >`
           SELECT
             CAST(id AS CHAR) AS id,
             CAST(amount AS CHAR) AS amount,
             created_at
           FROM campaign_demo_donations
           WHERE campaign_id=${campaignId}
           ORDER BY id DESC
           LIMIT 5001
         `;

         const expenseRows=await tx.$queryRaw<
           {
             id:string;
             amount:string;
             purpose:string;
             created_at:Date;
           }[]
         >`
           SELECT
             CAST(id AS CHAR) AS id,
             CAST(amount AS CHAR) AS amount,
             purpose,
             created_at
           FROM campaign_demo_expenses
           WHERE campaign_id=${campaignId}
           ORDER BY id DESC
           LIMIT 5001
         `;

         if(incomeRows.length+expenseRows.length>5000){
           throw new CommunityError('CONFLICT');
         }

         const totalIncome=incomeRows.reduce(
           (sum,row)=>sum+BigInt(row.amount),0n
         );

         const totalExpense=expenseRows.reduce(
           (sum,row)=>sum+BigInt(row.amount),0n
         );

         const balance=totalIncome-totalExpense;

         if(balance<0n){
           throw new CommunityError('CONFLICT');
         }

         const items=[
           ...incomeRows.map(row=>({
             id:'IN-'+row.id,
             kind:'INCOME' as const,
             purpose:'Ủng hộ chiến dịch',
             amount:row.amount,
             createdAt:row.created_at.toISOString()
           })),

           ...expenseRows.map(row=>({
             id:'OUT-'+row.id,
             kind:'EXPENSE' as const,
             purpose:row.purpose,
             amount:row.amount,
             createdAt:row.created_at.toISOString()
           }))
         ].sort((a,b)=>
           b.createdAt.localeCompare(a.createdAt)||
           b.id.localeCompare(a.id)
         );

         return {
           campaignId:String(campaignId),
           simulation:true,
           canWrite,
           saved:body!==null,
           totalIncome:totalIncome.toString(),
           totalExpense:totalExpense.toString(),
           balance:balance.toString(),
           items
         };

       }

       if(referral){

         if(req.method==='POST'){

           z.strictObject({}).parse(req.body);

         }

         const existing=await tx.$queryRaw<
           {id:bigint;code:string}[]
         >`
           SELECT id,code
           FROM campaign_demo_referrals
           WHERE campaign_id=${campaignId}
             AND user_id=${p.userId}
           LIMIT 1
         `;

         let record=existing[0];

         if(!record&&req.method==='POST'){

           await tx.$executeRaw`
             INSERT INTO campaign_demo_referrals
             (campaign_id,user_id,code,created_at)
             VALUES (
               ${campaignId},
               ${p.userId},
               ${demoReferralUUID()},
               UTC_TIMESTAMP(3)
             )
           `;

           const saved=await tx.$queryRaw<
             {id:bigint;code:string}[]
           >`
             SELECT id,code
             FROM campaign_demo_referrals
             WHERE campaign_id=${campaignId}
               AND user_id=${p.userId}
             LIMIT 1
           `;

           record=saved[0];

           if(!record){
             throw new CommunityError('CONFLICT');
           }

         }

         if(!record){

           return {
             campaignId:String(campaignId),
             simulation:true,
             code:null,
             totalAmount:'0',
             donationCount:0
           };

         }

         const stats=await tx.$queryRaw<
           {total:string;count:bigint}[]
         >`
           SELECT
             CAST(COALESCE(SUM(d.amount),0) AS CHAR) AS total,
             COUNT(d.id) AS count

           FROM campaign_demo_referral_credits x

           INNER JOIN campaign_demo_donations d
             ON d.id=x.donation_id

           WHERE x.referral_id=${record.id}
             AND d.campaign_id=${campaignId}
         `;

         return {
           campaignId:String(campaignId),
           simulation:true,
           code:record.code,
           totalAmount:stats[0]?.total??'0',
           donationCount:Number(stats[0]?.count??0n)
         };

       }

       // ORG-SIMPLE.04.2.13E-FIX.04
if(history){

         const query=z.strictObject({

           beforeId:z.string()
             .regex(/^[1-9][0-9]{0,19}$/)
             .refine(v=>BigInt(v)<=18446744073709551615n)
             .optional()

         }).parse(req.query);

         const before=query.beforeId
           ?BigInt(query.beforeId)
           :null;

         const records=await tx.$queryRaw<
  {
    id:string;
    amount:string;
    created_at:Date;
    donor_id:bigint|null;
  }[]
>`
  SELECT
    CAST(d.id AS CHAR) AS id,
    CAST(d.amount AS CHAR) AS amount,
    d.created_at,

    CASE WHEN d.user_id=${p.userId} OR EXISTS (
      SELECT 1
      FROM audit_logs a
      WHERE a.actor_id=d.user_id
        AND a.entity_type='CAMPAIGN'
        AND a.entity_id=d.campaign_id
        AND a.action='CAMPAIGN_DONOR_PUBLIC_CONSENT'
        AND CASE
          WHEN JSON_VALID(a.details)
          THEN JSON_UNQUOTE(
            JSON_EXTRACT(a.details,'$.donationId')
          )
          ELSE NULL
        END=CAST(d.id AS CHAR)
    )
    THEN d.user_id
    ELSE NULL
    END AS donor_id

  FROM campaign_demo_donations d

  WHERE d.campaign_id=${campaignId}

    AND (
      ${before} IS NULL
      OR d.id<${before}
    )

  ORDER BY d.id DESC

  LIMIT 21
`;


         const page=records.slice(0,20);

const donorIds=Array.from(new Set(
  page.flatMap(row=>
    row.donor_id===null?[]:[row.donor_id]
  )
));

const visibleDonors=donorIds.length
  ?await tx.users.findMany({
    where:{
      id:{in:donorIds},
      status:'ACTIVE',
      deleted_at:null,

      OR:[
  {id:p.userId},
  {
    user_profiles:{
      is:{profile_visibility:'PUBLIC'}
    }
  }
],

      user_blocks_user_blocks_blocker_idTousers:{
        none:{
          blocked_id:p.userId
        }
      },

      user_blocks_user_blocks_blocked_idTousers:{
        none:{
          blocker_id:p.userId
        }
      }
    },

    select:{
      id:true,
      user_profiles:{
        select:{
          display_name:true,full_name:true
        }
      }
    }
  })
  :[];

const donorNames=new Map(
  visibleDonors.flatMap(user=>{
    const name=(
  user.user_profiles?.display_name?.trim()||
  (
    user.id===p.userId
      ?user.user_profiles?.full_name?.trim()
      :undefined
  )
)?.slice(0,100);

    return name
      ?[[String(user.id),name] as const]
      :[];
  })
);


         return {

           campaignId:String(campaignId),

           simulation:true,

           items:page.map(row=>{
  const donorId=row.donor_id===null
    ?null
    :String(row.donor_id);

  const name=donorId
    ?donorNames.get(donorId)
    :undefined;

  return {
    id:row.id,
    amount:row.amount,
    displayName:name??'Người ủng hộ ẩn danh',
    userId:name?donorId:null,
isOwn:row.donor_id===p.userId,
    createdAt:row.created_at.toISOString()
  };
}),

           nextCursor:records.length>20
             ?page[page.length-1]!.id
             :null

         };

       }

       if(input){

         // Idempotency: a repeated request must
         // not create a second donation.

         const previous=await tx.$queryRaw<
           {id:bigint;amount:number}[]
         >`
           SELECT id,amount
           FROM campaign_demo_donations
           WHERE campaign_id=${campaignId}
             AND user_id=${p.userId}
             AND request_id=${input.requestId}
           LIMIT 1
         `;

         if(previous.length){

           if(
             previous[0]!.amount!==input.amount
           ){
             throw new CommunityError('CONFLICT');
           }

         }else{

           const inserted=await tx.$executeRaw`
             INSERT INTO campaign_demo_donations
             (
               campaign_id,
               user_id,
               amount,
               request_id,
               created_at
             )
             VALUES (
               ${campaignId},
               ${p.userId},
               ${input.amount},
               ${input.requestId},
               UTC_TIMESTAMP(3)
             )
           `;

           if(inserted!==1){
             throw new CommunityError('CONFLICT');
           }
           // ORG-SIMPLE.04.2.13E-B
           // Record consent only for a newly saved donation.
           // A retry must not alter historical consent.

           if(input.publicIdentity===true){

             const consentSaved=await tx.$executeRaw`
               INSERT INTO audit_logs
               (
                 actor_id,
                 entity_type,
                 entity_id,
                 action,
                 details
               )

               SELECT
                 d.user_id,
                 'CAMPAIGN',
                 d.campaign_id,
                 'CAMPAIGN_DONOR_PUBLIC_CONSENT',
                 JSON_OBJECT(
                   'donationId',
                   CAST(d.id AS CHAR)
                 )

               FROM campaign_demo_donations d

               WHERE d.campaign_id=${campaignId}
                 AND d.user_id=${p.userId}
                 AND d.request_id=${input.requestId}
             `;

             if(consentSaved!==1){
               throw new CommunityError('CONFLICT');
             }

           }



           await notifyDemoCampaignOwner(
             tx,
             campaignId,
             campaign.organization_id,
             p.userId,
             'DONATION'
           );

           if(input.referralCode){

  // ORG-SIMPLE.04.2.14.4B.3

  const referralInserted=await tx.$executeRaw`
               INSERT INTO campaign_demo_referral_credits
                 (donation_id,referral_id,created_at)

               SELECT
                 d.id,
                 r.id,
                 UTC_TIMESTAMP(3)

               FROM campaign_demo_donations d

               INNER JOIN campaign_demo_referrals r
                 ON r.campaign_id=d.campaign_id

               WHERE d.campaign_id=${campaignId}
                 AND d.user_id=${p.userId}
                 AND d.request_id=${input.requestId}
                 AND r.code=${input.referralCode}
                 AND r.user_id<>${p.userId}
             `;

  if(referralInserted>1){
    throw new CommunityError('CONFLICT');
  }

  if(referralInserted===1){

    const credits=await tx.$queryRaw<
      {recipient_id:bigint}[]
    >`
      SELECT r.user_id AS recipient_id

      FROM campaign_demo_referral_credits x

      INNER JOIN campaign_demo_donations d
        ON d.id=x.donation_id

      INNER JOIN campaign_demo_referrals r
        ON r.id=x.referral_id
        AND r.campaign_id=d.campaign_id

      WHERE d.campaign_id=${campaignId}
        AND d.user_id=${p.userId}
        AND d.request_id=${input.requestId}
        AND r.user_id<>${p.userId}

      LIMIT 2
    `;

    const recipient=credits[0]?.recipient_id;

    if(credits.length!==1||recipient===undefined){
      throw new CommunityError('CONFLICT');
    }

    const blocked=await tx.user_blocks.findFirst({

      where:{
        OR:[
          {
            blocker_id:recipient,
            blocked_id:p.userId
          },
          {
            blocker_id:p.userId,
            blocked_id:recipient
          }
        ]
      },

      select:{blocker_id:true}

    });

    if(!blocked&&recipient!==p.userId){

      await insertCampaignReferralNotice(tx,{

        userId:recipient,

        type:'CAMPAIGN_DEMO_REFERRAL_RECEIVED',

        title:'Đóng góp mới qua liên kết của bạn',

        body:'Chiến dịch bạn đồng hành vừa nhận một lượt ủng hộ mô phỏng qua liên kết giới thiệu.',

        payload:{
          campaignId:String(campaignId),
          simulation:true
        }

      });

    }

  }

}

         }

       }

       // The aggregate is computed, never edited.

       const rows=await tx.$queryRaw<
         {total:string;count:bigint}[]
       >`
         SELECT
           CAST(
             COALESCE(SUM(amount),0)
             AS CHAR
           ) AS total,
           COUNT(*) AS count
         FROM campaign_demo_donations
         WHERE campaign_id=${campaignId}
       `;

       const total=rows[0]?.total??'0';

       const count=Number(rows[0]?.count??0n);

       if(
         !/^[0-9]+$/.test(total)||
         !Number.isSafeInteger(count)
       ){
         throw new CommunityError('CONFLICT');
       }

       return {

         campaignId:String(campaignId),

         simulation:true,

         targetAmount:target,

         totalAmount:total,

         donationCount:count,

         saved:input!==null

       };

     }
   );

 }

 router.get(

   donationPath,

   ...donationRead,

   (_req,res,next)=>{
     res.setHeader('Cache-Control','no-store');
     res.vary('Authorization');
     next();
   },

   action(req=>demoDonation(req,false))

 );


 router.get(

   donationPath+'/history',

   ...donationRead,

   (_req,res,next)=>{

     res.setHeader('Cache-Control','no-store');

     res.vary('Authorization');

     next();

   },

   action(

     req=>demoDonation(req,false,true),

     {query:true}

   )

 );


 router.get(

   donationPath+'/referral',

   ...donationRead,

   (_req,res,next)=>{
     res.setHeader('Cache-Control','no-store');
     res.vary('Authorization');
     next();
   },

   action(req=>demoDonation(req,false,false,true))

 );

 router.post(

   donationPath+'/referral',

   ...donationWrite,

   (_req,res,next)=>{
     res.setHeader('Cache-Control','no-store');
     res.vary('Authorization');
     next();
   },

   action(req=>demoDonation(req,false,false,true))

 );


 router.get(
   donationPath+'/ledger',
   ...donationRead,
   (_req,res,next)=>{
     res.setHeader('Cache-Control','no-store');
     res.vary('Authorization');
     next();
   },
   action(req=>demoDonation(req,false,false,false,true))
 );

 router.post(
   donationPath+'/ledger',
   ...donationWrite,
   (_req,res,next)=>{
     res.setHeader('Cache-Control','no-store');
     res.vary('Authorization');
     next();
   },
   action(req=>demoDonation(req,false,false,false,true))
 );

 router.post(
   donationPath,

   ...donationWrite,

   (_req,res,next)=>{
     res.setHeader('Cache-Control','no-store');
     res.vary('Authorization');
     next();
   },

   action(req=>demoDonation(req,true))

 );


 // ORG-05.3.5 — Followed organizations

 router.get(
   '/me/followed-organizations',
   ...communityReadMiddleware('read','required'),
   (_req,res,next)=>{
     res.setHeader('Cache-Control','no-store');
     res.vary('Authorization');
     next();
   },
   action(async req=>{

     const query=z.strictObject({
       q:z.string().trim().max(100).optional(),
       cursor:mutualAidIdSchema.optional()
     }).parse(req.query);

     const q=query.q??'';

     const before=query.cursor
       ?BigInt(query.cursor)
       :null;

     return profileTransaction(
       getCommunityActor(req),
       async(tx,p)=>{

         const now=new Date();

         const allowTest=
           process.env.NODE_ENV==='development'?1:0;

         const edges=await tx.$queryRaw<
           {organization_id:bigint}[]
         >`

           SELECT f.organization_id
           FROM organization_followers f

           INNER JOIN organizations o
             ON o.id=f.organization_id

           INNER JOIN administrative_areas a
             ON a.id=o.area_id

           INNER JOIN organization_verifications v
             ON v.id=(
               SELECT MAX(v2.id)
               FROM organization_verifications v2
               WHERE v2.organization_id=o.id
             )

           WHERE f.user_id=${p.userId}

             AND o.status='APPROVED'

             AND a.is_active=1

             AND v.status='APPROVED'

             AND v.reviewed_at<=${now}

             AND (
               v.expires_at IS NULL
               OR v.expires_at>${now}
             )

             AND (
               ${allowTest}=1
               OR v.review_note IS NULL
               OR v.review_note<>'LOCAL_DEVELOPMENT_TEST'
             )

             AND (
               ${before} IS NULL
               OR o.id<${before}
             )

             AND (
               ${q}=''
               OR LOCATE(${q},o.name)>0
             )

           ORDER BY o.id DESC

           LIMIT 21
         `;

         const page=edges.slice(0,20);

         const ids=page.map(
           row=>row.organization_id
         );

         const rows=await tx.organizations.findMany({
           where:{
             ...organizationVisibility,
             id:{in:ids}
           },
           select:organizationFields,
           orderBy:{id:'desc'}
         });

         return {
           items:rows.filter(row=>
             current(
               row.organization_verifications[0],
               now
             )
           ).map(row=>({

             id:String(row.id),

             name:row.name,

             isTest:isLocalTest(
               row.organization_verifications[0]
             ),

             hasLogo:publicImage(
               row.media_files_organizations_logo_idTomedia_files
             ),

             hasCover:publicImage(
               row.media_files_organizations_cover_idTomedia_files
             )

           })),

           nextCursor:edges.length>20
             ?String(page[page.length-1]!.organization_id)
             :null

         };
       }
     );

   },{query:true})
 );


 router.get(
   root+'/:organizationId/branding/:slot',
   ...read,
   (_req,res,next)=>{
     res.setHeader('Cache-Control','no-store');
     next();
   },
   action(async req=>{
     const orgId=id(req,'organizationId');
     const slot=z.enum(['logo','cover']).parse(req.params.slot);

     const before=await loadPublicBranding(orgId,slot);
     const bytes=await readVerifiedCommunityBytes(before);
     const after=await loadPublicBranding(orgId,slot);

     if(!sameMediaAccessSnapshot(before,after)){
       throw new CommunityError('NOT_FOUND');
     }

     return {
       mediaId:String(after.facts.id),
       mimeType:after.metadata.mime_type,
       imageBase64:bytes.toString('base64')
     };
   })
 );

 router.get(root,...read,action(async req=>{
  const {q,areaId,cursor}=directoryQuery.parse(req.query),now=new Date();
  const rows=await takeVisibleDirectoryRows(
   (before,take)=>getPrismaClient().organizations.findMany({
    where:{...organizationVisibility,...(areaId&&{area_id:BigInt(areaId)}),...(q&&{name:{contains:q.replace(/[\\%_]/g,char=>'\\'+char)}}),...(before!==undefined&&{id:{lt:before}})},
    select:organizationFields,orderBy:{id:'desc'},take
   }),
   row=>current(row.organization_verifications[0],now),
   21,cursor?BigInt(cursor):undefined
  );
  return {nextCursor:rows.length>20?String(rows[19]!.id):null,items:rows.slice(0,20).map(row=>({
   id:String(row.id),
   name:row.name,
   description:isLocalTest(row.organization_verifications[0])?row.description:null,
   isTest:isLocalTest(row.organization_verifications[0]),
   ...publicBranding(row,now),
   areaId:row.area_id?.toString()??null
  }))};
 },{query:true}));
 router.get(root+'/:organizationId',...read,action(async req=>{
  const organizationId=id(req,'organizationId'),now=new Date();
  const row=await getPrismaClient().organizations.findFirst({
   where:{id:organizationId,...organizationVisibility},
   select:organizationFields
  });
  if(!row||!current(row.organization_verifications[0],now)){
    throw new CommunityError('NOT_FOUND');
  }

    const local=localCampaignPreview(req.socket.remoteAddress,req.hostname);
    const candidates=await visibleCampaign(now,local);
    const campaigns=await takeVisibleDirectoryRows(
      (before,take)=>getPrismaClient().campaigns.findMany({
        where:{...candidates,organization_id:row.id,area_id:row.area_id,...(before!==undefined&&{id:{lt:before}})},
        select:campaignFields,orderBy:{id:'desc'},take
      }),
      campaign=>visibleVerification(campaign,now,row.organization_verifications[0],local),
      30
    );
    return {
      id:String(row.id),
      name:row.name,
      description:isLocalTest(row.organization_verifications[0])?row.description:null,createdAt:row.created_at.toISOString(),isTest:isLocalTest(row.organization_verifications[0]),
      ...publicBranding(row,now),
      areaId:row.area_id?.toString()??null,
   campaigns:campaigns.map(campaign=>({...campaignDto(campaign,row.organization_verifications[0]),organizationName:row.name}))};
 }));
 router.get('/public/campaigns',...read,action(async req=>{
  const {q,areaId,cursor,campaignType,organizationId,phase}=campaignDirectoryQuery.parse(req.query),now=new Date();
  const local=localCampaignPreview(req.socket.remoteAddress,req.hostname);
  const candidates=await visibleCampaign(now,local);
  const rows=await takeVisibleDirectoryRows(
   (before,take)=>getPrismaClient().campaigns.findMany({
    where:{...candidates,organizations:organizationVisibility,...(organizationId&&{organization_id:BigInt(organizationId)}),...(phase&&{AND:[{starts_at:phase==='UPCOMING'?{gt:now}:{lte:now}}]}),...(areaId&&{area_id:BigInt(areaId)}),...(q&&{title:{contains:q.replace(/[\\%_]/g,char=>'\\'+char)}}),...(before!==undefined&&{id:{lt:before}})},
    select:{...campaignFields,organizations:{select:{name:true,area_id:true,organization_verifications:latest}}},orderBy:{id:'desc'},take
   }),
   row=>row.area_id===row.organizations.area_id&&current(row.organizations.organization_verifications[0],now)&&visibleVerification(row,now,row.organizations.organization_verifications[0],local)&&(!campaignType||publicCampaignContribution(row)?.campaignType===campaignType),
   21,cursor?BigInt(cursor):undefined
  );
  return {nextCursor:rows.length>20?String(rows[19]!.id):null,items:rows.slice(0,20).map(row=>({...campaignDto(row,row.organizations.organization_verifications[0]),organizationName:row.organizations.name}))};
 },{query:true}));

 router.get(

   '/public/campaigns/:campaignId/images',

   ...read,

   (_req,res,next)=>{
     res.setHeader('Cache-Control','no-store');
     next();
   },

   action(async req=>{

     const campaignId=id(req,'campaignId');

     const local=localCampaignPreview(
       req.socket.remoteAddress,
       req.hostname
     );

     const images=await loadPublicCampaignImages(
       campaignId,
       local
     );

     return {

       items:images.map(image=>({

         slot:image.slot,

         kind:image.slot===0
           ?'COVER'
           :'ALBUM'

       }))

     };

   })

 );

 router.get(

   '/public/campaigns/:campaignId/images/:slot',

   ...read,

   (_req,res,next)=>{
     res.setHeader('Cache-Control','no-store');
     next();
   },

   action(async req=>{

     const campaignId=id(req,'campaignId');

     const slot=Number(
       z.string().regex(/^[0-8]$/)
         .parse(req.params.slot)
     );

     const local=localCampaignPreview(
       req.socket.remoteAddress,
       req.hostname
     );

     const [before]=await loadPublicCampaignImages(
       campaignId,
       local,
       slot
     );

     if(!before){
       throw new CommunityError('NOT_FOUND');
     }

     const bytes=await readVerifiedCommunityBytes(
       before.candidate
     );

     const [after]=await loadPublicCampaignImages(
       campaignId,
       local,
       slot
     );

     if(
       !after||
       !sameMediaAccessSnapshot(
         before.candidate,
         after.candidate
       )
     ){
       throw new CommunityError('NOT_FOUND');
     }

     return {

       mediaId:String(after.candidate.facts.id),

       mimeType:after.candidate.metadata.mime_type,

       imageBase64:bytes.toString('base64')

     };

   })

 );

 router.get('/public/campaigns/:campaignId',...read,action(async req=>{
  const now=new Date(),campaignId=id(req,'campaignId');
  const row=await getPrismaClient().campaigns.findFirst({
   where:{id:campaignId,...await visibleCampaign(now,localCampaignPreview(req.socket.remoteAddress,req.hostname)),organizations:organizationVisibility},
   select:{...campaignFields,organizations:{select:{name:true,area_id:true,organization_verifications:latest}}},
  });
  if(!row||row.area_id!==row.organizations.area_id||!current(row.organizations.organization_verifications[0],now)||
   !visibleVerification(row,now,row.organizations.organization_verifications[0],localCampaignPreview(req.socket.remoteAddress,req.hostname)))throw new CommunityError('NOT_FOUND');
  return {...campaignDto(row,row.organizations.organization_verifications[0]),organizationName:row.organizations.name};
 }));
});
