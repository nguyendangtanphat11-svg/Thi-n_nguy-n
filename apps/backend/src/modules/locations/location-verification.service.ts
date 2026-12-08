import {z} from 'zod';
import {createHash} from 'node:crypto';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {
 mutualAidIdSchema
} from '../mutual-aid/validator.js';
import {
 isCurrentVerification
} from '../organizations/foundation.policy.js';
import {
 reviewTransaction,
 scopedPending,
 dto
} from './location-moderation.service.js';

const REVIEW_DAYS=30;

const pageSchema=z.strictObject({
 cursor:mutualAidIdSchema.optional()
});

const verificationSchema=z.strictObject({

 organizationId:mutualAidIdSchema,

 expectedCreatedAt:z.string()
  .min(20)
  .max(35),

 publicAddress:z.string()
  .trim()
  .min(5)
  .max(500),

 latitude:z.number()
  .finite()
  .min(-90)
  .max(90),

 longitude:z.number()
  .finite()
  .min(-180)
  .max(180),

 reason:z.string()
  .trim()
  .min(10)
  .max(500),

 officialSourceReviewed:z.literal(true),

 organizationAssociationReviewed:z.literal(true),

 publicInstitutionConfirmed:z.literal(true),

 noResidentialOrSensitiveLocation:z.literal(true)

});

const selection={

 id:true,

 submitted_by:true,

 category_id:true,

 proposed_data:true,

 status:true,

 created_at:true,

 location_categories:{
  select:{name:true}
 }

} as const;

function approvedScope(
 userId:bigint,
 areas:string[]
){

 return {

  ...scopedPending(userId,areas),

  status:'APPROVED',

  reviewed_by:{not:null},

  location_id:null

 };

}

export function listLocationVerificationQueue(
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
     nextCursor:null,
     scopeCount:0
    };

   }

   const rows=
    await tx.location_suggestions.findMany({

     where:{

      ...approvedScope(
       identity.userId,
       areas
      ),

      ...(q.cursor&&{
       id:{lt:BigInt(q.cursor)}
      })

     },

     select:selection,

     orderBy:{id:'desc'},

     take:21

    });

   const items=rows.slice(0,20).map(row=>({

    ...dto(row,areas),

    verificationStatus:'AWAITING_VERIFICATION'

   }));

   return {

    items,

    nextCursor:rows.length>20
     ?items.at(-1)!.id
     :null,

    scopeCount:new Set(areas).size

   };

  }
 );

}

export function verifyApprovedLocation(

 actor:CommunityActor,

 rawId:unknown,

 rawInput:unknown

){

 const suggestionId=BigInt(
  mutualAidIdSchema.parse(rawId)
 );

 const input=
  verificationSchema.parse(rawInput);

 return reviewTransaction(

  actor,

  async(tx,identity,areas)=>{

   if(!areas.length){

    throw new CommunityError('FORBIDDEN');

   }

   const where={

    ...approvedScope(
     identity.userId,areas
    ),

    id:suggestionId

   };

   const suggestion=
    await tx.location_suggestions.findFirst({

     where,

     select:selection

    });

   if(!suggestion){

    throw new CommunityError('NOT_FOUND');

   }

   const reviewed=dto(suggestion,areas);

   if(
    reviewed.createdAt!==input.expectedCreatedAt
   ){

    throw new CommunityError('CONFLICT');

   }

   const areaId=BigInt(reviewed.areaId);

   const organizationId=BigInt(
    input.organizationId
   );

   // Only approved organizations in the same area.

   const organization=
    await tx.organizations.findFirst({

     where:{

      id:organizationId,

      status:'APPROVED',

      area_id:areaId,

      created_by:{not:identity.userId}

     },

     select:{

      id:true,

      name:true

     }

    });

   if(!organization){

    throw new CommunityError('NOT_FOUND');

   }

   const verification=
    await tx.organization_verifications
     .findFirst({

      where:{
       organization_id:organization.id
      },

      orderBy:{id:'desc'},

      select:{

       id:true,

       status:true,

       reviewed_by:true,

       reviewed_at:true,

       expires_at:true

      }

     });

   const now=new Date();

   if(

    !verification||

    verification.reviewed_by===null||

    verification.expires_at===null||

    !isCurrentVerification({

     status:verification.status,

     reviewedAt:verification.reviewed_at,

     expiresAt:verification.expires_at

    },now)

   ){

    throw new CommunityError('CONFLICT');

   }

   const expiresAt=new Date(

    Math.min(

     now.getTime()+
      REVIEW_DAYS*24*60*60*1000,

     verification.expires_at.getTime()

    )

   );

   if(expiresAt<=now){

    throw new CommunityError('CONFLICT');

   }

   const duplicate=
    await tx.locations.findFirst({

     where:{

      organization_id:organization.id,

      area_id:areaId,

      name:reviewed.name

     },

     select:{id:true}

    });

   if(duplicate){

    throw new CommunityError('CONFLICT');

   }

   const latitude=input.latitude.toFixed(6);

   const longitude=input.longitude.toFixed(6);

   // Store only the reviewed public institution.
   // Do not derive coordinates from user GPS.
   // Do not publish during this transaction.

   const location=await tx.locations.create({

    data:{

     category_id:suggestion.category_id,

     area_id:areaId,

     organization_id:organization.id,

     created_by:suggestion.submitted_by,

     name:reviewed.name,

     address:input.publicAddress,

     latitude,

     longitude,

     status:'PENDING'

    },

    select:{

     id:true,

     name:true,

     updated_at:true

    }

   });

   const locationVerification=
    await tx.location_verifications.create({

     data:{

      location_id:location.id,

      reviewed_by:identity.userId,

      status:'VERIFIED',

      review_note:input.reason,

      reviewed_at:now,

      expires_at:expiresAt

     },

     select:{id:true}

    });

   const linked=
    await tx.location_suggestions.updateMany({

     where,

     data:{
      location_id:location.id
     }

    });

   if(linked.count!==1){

    throw new CommunityError('CONFLICT');

   }

   // Bind the reviewed data to an audit snapshot.
   // Future public reads must validate this evidence.

   const snapshot=createHash('sha256')
    .update(JSON.stringify({

     locationId:String(location.id),

     organizationId:String(organization.id),

     organizationVerificationId:
      String(verification.id),

     categoryId:String(suggestion.category_id),

     areaId:String(areaId),

     name:reviewed.name,

     address:input.publicAddress,

     latitude,

     longitude,

     updatedAt:location.updated_at.toISOString()

    }))
    .digest('hex');

   await tx.audit_logs.create({

    data:{

     actor_id:identity.userId,

     entity_type:'LOCATION',

     entity_id:location.id,

     action:'LOCATION_VERIFIED',

     details:{

      suggestionId:String(suggestionId),

      verificationId:
       String(locationVerification.id),

      organizationId:String(organization.id),

      organizationVerificationId:
       String(verification.id),

      publicInstitutionConfirmed:true,

      organizationAssociationReviewed:true,

      officialSourceReviewed:true,

      noResidentialOrSensitiveLocation:true,

      snapshot,

      expiresAt:expiresAt.toISOString(),

      publicationStatus:'NOT_PUBLISHED'

     }

    },

    select:{id:true}

   });

   return {

    id:String(location.id),

    suggestionId:String(suggestionId),

    verificationId:
     String(locationVerification.id),

    locationStatus:'PENDING',

    verificationStatus:'VERIFIED',

    expiresAt:expiresAt.toISOString(),

    publicationStatus:'NOT_PUBLISHED'

   };

  }

 );

}

export function listEligibleLocationOrganizations(
 actor:CommunityActor,
 rawId:unknown,
 input:unknown
){

 const suggestionId=BigInt(
  mutualAidIdSchema.parse(rawId)
 );

 const q=pageSchema.parse(input);

 return reviewTransaction(
  actor,
  async(tx,identity,areas)=>{

   if(!areas.length){
    throw new CommunityError('FORBIDDEN');
   }

   const suggestion=
    await tx.location_suggestions.findFirst({

     where:{
      ...approvedScope(identity.userId,areas),
      id:suggestionId
     },

     select:selection

    });

   if(!suggestion){
    throw new CommunityError('NOT_FOUND');
   }

   const reviewed=dto(suggestion,areas);

   const rows=await tx.organizations.findMany({

    where:{

     status:'APPROVED',

     area_id:BigInt(reviewed.areaId),

     created_by:{not:identity.userId},

     ...(q.cursor&&{
      id:{lt:BigInt(q.cursor)}
     })

    },

    select:{

     id:true,

     name:true,

     organization_verifications:{

      orderBy:{id:'desc'},

      take:1,

      select:{

       status:true,

       reviewed_by:true,

       reviewed_at:true,

       expires_at:true

      }

     }

    },

    orderBy:{id:'desc'},

    take:51

   });

   const now=new Date();

   const scanned=rows.slice(0,50);

   const items=scanned.flatMap(row=>{

    const v=row.organization_verifications[0];

    if(

     !v||

     v.reviewed_by===null||

     v.expires_at===null||

     !isCurrentVerification({

      status:v.status,

      reviewedAt:v.reviewed_at,

      expiresAt:v.expires_at

     },now)

    )return [];

    return [{

     id:String(row.id),

     name:row.name,

     expiresAt:v.expires_at.toISOString()

    }];

   });

   return {

    items,

    nextCursor:rows.length>50
     ?String(scanned.at(-1)!.id)
     :null

   };

  }
 );

}
