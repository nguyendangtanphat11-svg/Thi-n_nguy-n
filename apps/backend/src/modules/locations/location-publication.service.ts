import {z} from 'zod';
import {createHash} from 'node:crypto';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import {mutualAidIdSchema} from '../mutual-aid/validator.js';
import {isCurrentVerification} from '../organizations/foundation.policy.js';
import {locationCategoriesEnabled,publicLocationDirectoryEnabled} from './location-foundation.service.js';
import {reviewTransaction} from './location-moderation.service.js';

const pageSchema=z.strictObject({
 cursor:mutualAidIdSchema.optional()
});

const publicQuerySchema=pageSchema.extend({
 areaId:mutualAidIdSchema.optional(),
 categoryId:mutualAidIdSchema.optional(),
 q:z.string().trim().min(1).max(100).optional()
});

const publishSchema=z.strictObject({

 expectedUpdatedAt:z.string().min(20).max(35),

 reason:z.string().trim().min(10).max(500),

 publicationSafetyReviewed:z.literal(true),

 publicDirectoryConsentConfirmed:z.literal(true)

});

const selection={

 id:true,

 category_id:true,

 area_id:true,

 organization_id:true,

 created_by:true,

 name:true,

 address:true,

 latitude:true,

 longitude:true,

 status:true,

 updated_at:true,

 location_categories:{
  select:{name:true,is_active:true}
 },

 administrative_areas:{
  select:{name:true,is_active:true}
 },

 organizations:{
  select:{

   id:true,

   name:true,

   status:true,

   area_id:true,

   organization_verifications:{

    orderBy:{id:'desc' as const},

    take:1,

    select:{

     id:true,

     status:true,

     reviewed_by:true,

     reviewed_at:true,

     expires_at:true,

     review_note:true

    }

   }

  }
 },

 location_verifications:{

  orderBy:{id:'desc' as const},

  take:1,

  select:{

   id:true,

   status:true,

   reviewed_by:true,

   reviewed_at:true,

   expires_at:true

  }

 },

 location_suggestions:{

  take:2,

  select:{

   id:true,

   submitted_by:true,

   category_id:true,

   reviewed_by:true,

   status:true,

   proposed_data:true

  }

 },

 location_reports:{

  where:{status:{not:'DISMISSED'}},

  take:1,

  select:{id:true}

 }

} satisfies Prisma.locationsSelect;

type LocationRow=Prisma.locationsGetPayload<{
 select:typeof selection
}>;

const verificationEvidence=z.object({

 suggestionId:mutualAidIdSchema,

 verificationId:mutualAidIdSchema,

 organizationId:mutualAidIdSchema,

 organizationVerificationId:mutualAidIdSchema,

 publicInstitutionConfirmed:z.literal(true),

 organizationAssociationReviewed:z.literal(true),

 officialSourceReviewed:z.literal(true),

 noResidentialOrSensitiveLocation:z.literal(true),

 snapshot:z.string().regex(/^[0-9a-f]{64}$/),

 expiresAt:z.string(),

 publicationStatus:z.literal('NOT_PUBLISHED')

});

const publicationEvidence=z.object({

 verificationAuditId:mutualAidIdSchema,

 verificationId:mutualAidIdSchema,

 verifiedUpdatedAt:z.string(),

 snapshot:z.string().regex(/^[0-9a-f]{64}$/),

 publicationSafetyReviewed:z.literal(true),

 publicDirectoryConsentConfirmed:z.literal(true)

});

function enabled(){

 if(!locationCategoriesEnabled()){
  throw new CommunityError('NOT_FOUND');
 }

}

function snapshot(
 row:LocationRow,
 organizationVerificationId:bigint,
 updatedAt:string
){

 return createHash('sha256')
  .update(JSON.stringify({

   locationId:String(row.id),

   organizationId:String(row.organization_id),

   organizationVerificationId:
    String(organizationVerificationId),

   categoryId:String(row.category_id),

   areaId:String(row.area_id),

   name:row.name,

   address:row.address,

   latitude:row.latitude.toFixed(6),

   longitude:row.longitude.toFixed(6),

   updatedAt

  }))
  .digest('hex');

}

async function eligibility(
 tx:Prisma.TransactionClient,
 row:LocationRow,
 now:Date
){

 const org=row.organizations;
 const area=row.administrative_areas;
 const ov=org?.organization_verifications[0];
 const lv=row.location_verifications[0];

 if(

  row.area_id===null||

  row.organization_id===null||

  !row.location_categories.is_active||

  !area?.is_active||

  /\bDEV\b/i.test(area.name)||

  !org||

  org.status!=='APPROVED'||

  org.area_id!==row.area_id||

  !ov||

  (process.env.NODE_ENV==='production'&&ov.review_note!=='PRODUCTION_INDEPENDENT_REVIEW')||

  ov.reviewed_by===null||

  ov.expires_at===null||

  !isCurrentVerification({

   status:ov.status,

   reviewedAt:ov.reviewed_at,

   expiresAt:ov.expires_at

  },now)||

  !lv||

  lv.status!=='VERIFIED'||

  lv.reviewed_by===null||

  lv.reviewed_at===null||

  lv.reviewed_at>now||

  lv.expires_at===null||

  lv.expires_at<=now||

  lv.expires_at>ov.expires_at||

  row.location_reports.length>0||

  row.location_suggestions.length!==1

 )return null;

 const suggestion=row.location_suggestions[0]!;

 if(

  suggestion.status!=='APPROVED'||

  suggestion.reviewed_by===null||

  suggestion.submitted_by!==row.created_by||

  suggestion.category_id!==row.category_id

 )return null;

 const proposed=suggestion.proposed_data;

 if(

  !proposed||

  typeof proposed!=='object'||

  Array.isArray(proposed)||

  proposed.name!==row.name||

  proposed.areaId!==String(row.area_id)||

  proposed.publicInstitution!==true

 )return null;

 const audit=await tx.audit_logs.findFirst({

  where:{

   entity_type:'LOCATION',

   entity_id:row.id,

   action:'LOCATION_VERIFIED'

  },

  orderBy:{id:'desc'},

  select:{

   id:true,

   actor_id:true,

   details:true

  }

 });

 if(!audit||audit.actor_id!==lv.reviewed_by){

  return null;

 }

 const parsed=verificationEvidence.safeParse(
  audit.details
 );

 if(!parsed.success)return null;

 const proof=parsed.data;

 if(

  proof.suggestionId!==String(suggestion.id)||

  proof.verificationId!==String(lv.id)||

  proof.organizationId!==String(org.id)||

  proof.organizationVerificationId!==String(ov.id)||

  proof.expiresAt!==lv.expires_at.toISOString()

 )return null;

 return {

  organizationVerification:ov,

  locationVerification:lv,

  verificationAudit:audit,

  proof

 };

}

async function publicLocation(
 tx:Prisma.TransactionClient,
 row:LocationRow,
 now:Date
){

 if(row.status!=='VERIFIED')return null;

 const result=await eligibility(tx,row,now);

 if(!result)return null;

 const published=await tx.audit_logs.findFirst({

  where:{

   entity_type:'LOCATION',

   entity_id:row.id,

   action:'LOCATION_PUBLISHED'

  },

  orderBy:{id:'desc'},

  select:{details:true,actor_id:true}

 });

 if(!published||published.actor_id===null){

  return null;

 }

 const parsed=publicationEvidence.safeParse(
  published.details
 );

 if(!parsed.success)return null;

 const proof=parsed.data;

 if(

  proof.verificationAuditId!==
   String(result.verificationAudit.id)||

  proof.verificationId!==
   String(result.locationVerification.id)||

  result.proof.snapshot!==snapshot(

   row,

   result.organizationVerification.id,

   proof.verifiedUpdatedAt

  )||

  proof.snapshot!==snapshot(

   row,

   result.organizationVerification.id,

   row.updated_at.toISOString()

  )

 )return null;

 // Restricted public projection.
 // No address, personal contact or precise coordinates.

 return {

  id:String(row.id),

  name:row.name,

  categoryId:String(row.category_id),

  categoryName:row.location_categories.name,

  areaId:String(row.area_id),

  areaName:row.administrative_areas!.name,

  organizationId:String(row.organization_id),

  organizationName:row.organizations!.name,

  status:'VERIFIED' as const,

  verifiedUntil:
   result.locationVerification.expires_at!
    .toISOString(),

  locationPrecision:'AREA_ONLY' as const

 };

}

// Public directory queries.

export function listPublicLocations(
 input:unknown
){

 if(!publicLocationDirectoryEnabled())throw new CommunityError('NOT_FOUND');

 const q=publicQuerySchema.parse(input);

 return getPrismaClient().$transaction(
  async tx=>{

   const rows=await tx.locations.findMany({

    where:{

     status:'VERIFIED',

     location_categories:{is_active:true},

     administrative_areas:{is_active:true},

     organizations:{status:'APPROVED'},

     ...(q.areaId&&{
      area_id:BigInt(q.areaId)
     }),

     ...(q.categoryId&&{
      category_id:BigInt(q.categoryId)
     }),

     ...(q.q&&{
      name:{contains:q.q.replace(/[\\%_]/g,char=>'\\'+char)}
     }),

     ...(q.cursor&&{
      id:{lt:BigInt(q.cursor)}
     })

    },

    select:selection,

    orderBy:{id:'desc'},

    take:21

   });

   const scanned=rows.slice(0,20);

   const items=[];

   for(const row of scanned){

    const item=await publicLocation(
     tx,row,new Date()
    );

    if(item)items.push(item);

   }

   return {

    items,

    nextCursor:rows.length>20
     ?String(scanned.at(-1)!.id)
     :null

   };

  },
  {isolationLevel:process.env.NODE_ENV==='production'?'RepeatableRead':'Serializable'}
 );

}

export function getPublicLocation(
 rawId:unknown
){

 if(!publicLocationDirectoryEnabled())throw new CommunityError('NOT_FOUND');

 const id=BigInt(
  mutualAidIdSchema.parse(rawId)
 );

 return getPrismaClient().$transaction(
  async tx=>{

   const row=await tx.locations.findFirst({

    where:{id,status:'VERIFIED'},

    select:selection

   });

   if(!row){

    throw new CommunityError('NOT_FOUND');

   }

   const item=await publicLocation(
    tx,row,new Date()
   );

   if(!item){

    throw new CommunityError('NOT_FOUND');

   }

   return item;

  },
  {isolationLevel:process.env.NODE_ENV==='production'?'RepeatableRead':'Serializable'}
 );

}

export function listPublicationQueue(
 actor:CommunityActor,
 input:unknown
){

 const q=pageSchema.parse(input);

 return reviewTransaction(
  actor,
  async(tx,identity,areas)=>{

   if(!areas.length){

    return {
     items:[],
     nextCursor:null
    };

   }

   const rows=await tx.locations.findMany({

    where:{

     status:'PENDING',

     created_by:{not:identity.userId},

     area_id:{
      in:areas.map(value=>BigInt(value))
     },

     ...(q.cursor&&{
      id:{lt:BigInt(q.cursor)}
     })

    },

    select:selection,

    orderBy:{id:'desc'},

    take:21

   });

   const scanned=rows.slice(0,20);

   const items=[];

   for(const row of scanned){

    const result=await eligibility(
     tx,row,new Date()
    );

    if(!result)continue;

    if(result.proof.snapshot!==snapshot(

     row,

     result.organizationVerification.id,

     row.updated_at.toISOString()

    ))continue;

    items.push({

     id:String(row.id),

     name:row.name,

     categoryName:row.location_categories.name,

     areaId:String(row.area_id),

     areaName:row.administrative_areas!.name,

     organizationName:row.organizations!.name,

     updatedAt:row.updated_at.toISOString(),

     verifiedUntil:
      result.locationVerification.expires_at!
       .toISOString(),

     status:'READY_FOR_PUBLICATION'

    });

   }

   return {

    items,

    nextCursor:rows.length>20
     ?String(scanned.at(-1)!.id)
     :null

   };

  }
 );

}

export function publishVerifiedLocation(

 actor:CommunityActor,

 rawId:unknown,

 rawInput:unknown

){

 const id=BigInt(
  mutualAidIdSchema.parse(rawId)
 );

 const input=publishSchema.parse(rawInput);

 return reviewTransaction(

  actor,

  async(tx,identity,areas)=>{

   if(!areas.length){

    throw new CommunityError('FORBIDDEN');

   }

   const where={

    id,

    status:'PENDING',

    created_by:{not:identity.userId},

    area_id:{
     in:areas.map(value=>BigInt(value))
    }

   };

   const row=await tx.locations.findFirst({

    where,

    select:selection

   });

   if(!row){

    throw new CommunityError('NOT_FOUND');

   }

   const verifiedUpdatedAt=
    row.updated_at.toISOString();

   if(

    verifiedUpdatedAt!==input.expectedUpdatedAt

   ){

    throw new CommunityError('CONFLICT');

   }

   const result=await eligibility(
    tx,row,new Date()
   );

   if(

    !result||

    result.proof.snapshot!==snapshot(

     row,

     result.organizationVerification.id,

     verifiedUpdatedAt

    )

   ){

    throw new CommunityError('CONFLICT');

   }

   const changed=await tx.locations.updateMany({

    where:{

     ...where,

     updated_at:row.updated_at

    },

    data:{

     status:'VERIFIED',

     updated_at:new Date()

    }

   });

   if(changed.count!==1){

    throw new CommunityError('CONFLICT');

   }

   const updated=await tx.locations.findUnique({

    where:{id},

    select:selection

   });

   if(!updated){

    throw new CommunityError('CONFLICT');

   }

   await tx.audit_logs.create({

    data:{

     actor_id:identity.userId,

     entity_type:'LOCATION',

     entity_id:id,

     action:'LOCATION_PUBLISHED',

     details:{

      reason:input.reason,

      verificationAuditId:
       String(result.verificationAudit.id),

      verificationId:
       String(result.locationVerification.id),

      verifiedUpdatedAt,

      snapshot:snapshot(

       updated,

       result.organizationVerification.id,

       updated.updated_at.toISOString()

      ),

      publicationSafetyReviewed:true,

      publicDirectoryConsentConfirmed:true

     }

    },

    select:{id:true}

   });

   const published=await publicLocation(
    tx,updated,new Date()
   );

   if(!published){

    throw new CommunityError('CONFLICT');

   }

   return published;

  }

 );

}

export async function requireReportableLocation(
 tx:Prisma.TransactionClient,
 locationId:bigint,
 reporterId:bigint
){

 enabled();

 const row=await tx.locations.findFirst({

  where:{

   id:locationId,

   status:'VERIFIED',

   created_by:{not:reporterId}

  },

  select:selection

 });

 if(!row){

  throw new CommunityError('NOT_FOUND');

 }

 const visible=await publicLocation(
  tx,row,new Date()
 );

 if(!visible){

  throw new CommunityError('NOT_FOUND');

 }

 return {

  id:row.id,

  areaId:row.area_id

 };

}
