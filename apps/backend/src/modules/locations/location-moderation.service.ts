import {z} from 'zod';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import {
 requireCommunityActionSession,
 requireCommunityActionIdentity
} from '../community/community-action-session.repository.js';
import {
 mapInteractionDatabaseError
} from '../interactions/interaction-error.policy.js';
import {
 locationCategoriesEnabled
} from './location-foundation.service.js';

type Identity=ReturnType<
 typeof requireCommunityActionIdentity
>;

const idSchema=z.string()
 .regex(/^[1-9]\d{0,19}$/)
 .refine(value=>
  BigInt(value)<=18446744073709551615n
 );

const pageSchema=z.strictObject({

 cursor:idSchema.optional()

});

const proposalSchema=z.strictObject({

 version:z.literal(1),

 name:z.string().trim().min(3).max(200),

 areaId:idSchema,

 officialSource:z.string().max(500)
  .refine(value=>{

   try{

    const url=new URL(value);

    return url.protocol==='https:'&&
     !url.username&&
     !url.password&&
     !url.search&&
     !url.hash&&
     !url.port&&
     url.hostname.includes('.');

   }catch{

    return false;

   }

  }),

 publicInstitution:z.literal(true)

});

const decisionSchema=z.strictObject({

 decision:z.enum([
  'APPROVED',
  'REJECTED'
 ]),

 reason:z.string()
  .trim()
  .min(5)
  .max(500),

 expectedCreatedAt:z.string()
  .min(20)
  .max(35),

 sourceReviewed:z.boolean()

}).refine(
 data=>data.decision==='REJECTED'||
       data.sourceReviewed,
 {message:'Source review is required.'}
);

const selection={

 id:true,

 category_id:true,

 proposed_data:true,

 status:true,

 created_at:true,

 location_categories:{
  select:{name:true}
 }

} as const;

type ReviewRow=
 Prisma.location_suggestionsGetPayload<{
  select:typeof selection
 }>;

function enabled(){

 if(!locationCategoriesEnabled()){

  throw new CommunityError('NOT_FOUND');

 }

}

async function reviewerScope(
 tx:Prisma.TransactionClient,
 identity:Identity
){

 const {principal,userId}=identity;

 const mfa=Date.parse(
  principal.mfaVerifiedAt??''
 );

 if(

  !principal.user.roles.includes('ADMIN')||

  !principal.permissions.includes(
   'community.moderate'
  )||

  !principal.permissions.includes(
   'verification.review'
  )||

  !Number.isFinite(mfa)||

  mfa>Date.now()

 ){

  throw new CommunityError('FORBIDDEN');

 }

 const now=new Date();

 const assignments=
  await tx.area_coordinators.findMany({

   where:{

    user_id:userId,

    status:'ACTIVE',

    starts_at:{lte:now},

    OR:[
     {expires_at:null},
     {expires_at:{gt:now}}
    ],

    administrative_areas:{
     is_active:true
    }

   },

   select:{

    area_id:true,

    administrative_areas:{
     select:{
      name:true
     }
    }

   }

  });

 return assignments
  .filter(row=>
   !/\bDEV\b/i.test(
    row.administrative_areas.name
   )
  )
  .map(row=>String(row.area_id));

}

export function scopedPending(
 userId:bigint,
 areas:string[]
):Prisma.location_suggestionsWhereInput{

 return {

  status:'PENDING',

  reviewed_by:null,

  location_id:null,

  submitted_by:{not:userId},

  location_categories:{
   is_active:true
  },

  OR:areas.map(areaId=>({

   proposed_data:{
    path:'$.areaId',
    equals:areaId
   }

  }))

 };

}

function proposal(row:ReviewRow){

 const data=proposalSchema.safeParse(
  row.proposed_data
 );

 if(!data.success){

  throw new CommunityError('CONFLICT');

 }

 return data.data;

}

export function dto(
 row:ReviewRow,
 areas:string[]
){

 const data=proposal(row);

 if(!areas.includes(data.areaId)){

  throw new CommunityError('NOT_FOUND');

 }

 return {

  id:String(row.id),

  name:data.name,

  areaId:data.areaId,

  categoryId:String(row.category_id),

  categoryName:row.location_categories.name,

  officialSource:data.officialSource,

  publicInstitution:true,

  status:row.status,

  createdAt:row.created_at.toISOString(),

  publicationStatus:'NOT_PUBLISHED'

 };

}

export async function reviewTransaction<T>(
 actor:CommunityActor,
 work:(
  tx:Prisma.TransactionClient,
  identity:Identity,
  areas:string[]
 )=>Promise<T>
){

 enabled();

 try{

  return await getPrismaClient()
   .$transaction(async tx=>{

    const fresh=
     await requireCommunityActionSession(
      tx,actor
     );

    const identity=
     requireCommunityActionIdentity(fresh);

    const areas=await reviewerScope(
     tx,identity
    );

    const result=await work(
     tx,identity,areas
    );

    await requireCommunityActionSession(
     tx,fresh
    );

    enabled();

    return result;

   },{
    isolationLevel:'Serializable'
   });

 }catch(error){

  throw mapInteractionDatabaseError(error);

 }

}

export function listLocationReviewQueue(
 actor:CommunityActor,
 input:unknown
){

 const query=pageSchema.parse(input);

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

      ...scopedPending(
       identity.userId,areas
      ),

      ...(query.cursor&&{

       id:{lt:BigInt(query.cursor)}

      })

     },

     select:selection,

     orderBy:{id:'desc'},

     take:21

    });

   const items=rows.slice(0,20)
    .map(row=>dto(row,areas));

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

export function getLocationReviewDetail(
 actor:CommunityActor,
 inputId:unknown
){

 const id=BigInt(
  idSchema.parse(inputId)
 );

 return reviewTransaction(
  actor,
  async(tx,identity,areas)=>{

   if(!areas.length){

    throw new CommunityError('FORBIDDEN');

   }

   const row=
    await tx.location_suggestions.findFirst({

     where:{

      ...scopedPending(
       identity.userId,areas
      ),

      id

     },

     select:selection

    });

   if(!row){

    throw new CommunityError('NOT_FOUND');

   }

   return dto(row,areas);

  }
 );

}

export function decideLocationSuggestion(
 actor:CommunityActor,
 inputId:unknown,
 input:unknown
){

 const id=BigInt(
  idSchema.parse(inputId)
 );

 const data=decisionSchema.parse(input);

 return reviewTransaction(
  actor,
  async(tx,identity,areas)=>{

   if(!areas.length){

    throw new CommunityError('FORBIDDEN');

   }

   const where={

    ...scopedPending(
     identity.userId,areas
    ),

    id

   };

   const row=
    await tx.location_suggestions.findFirst({

     where,

     select:selection

    });

   if(!row){

    throw new CommunityError('NOT_FOUND');

   }

   const reviewed=dto(row,areas);

   if(
    row.created_at.toISOString()!==
    data.expectedCreatedAt
   ){

    throw new CommunityError('CONFLICT');

   }

   const currentAreas=
    await reviewerScope(tx,identity);

   if(!currentAreas.includes(
    reviewed.areaId
   )){

    throw new CommunityError('FORBIDDEN');

   }

   const changed=
    await tx.location_suggestions.updateMany({

     where,

     data:{

      status:data.decision,

      reviewed_by:identity.userId

     }

    });

   if(changed.count!==1){

    throw new CommunityError('CONFLICT');

   }

   await tx.audit_logs.create({

    data:{

     actor_id:identity.userId,

     entity_type:'LOCATION_SUGGESTION',

     entity_id:id,

     action:
      'LOCATION_SUGGESTION_'+data.decision,

     details:{

      previousStatus:'PENDING',

      newStatus:data.decision,

      areaId:reviewed.areaId,

      reason:data.reason,

      sourceReviewed:data.sourceReviewed,

      publicationStatus:'NOT_PUBLISHED'

     }

    },

    select:{id:true}

   });

   // Approval of a suggestion is NOT publication.
   // No locations or verification rows are created.

   return {

    id:String(id),

    status:data.decision,

    locationId:null,

    publicationStatus:'NOT_PUBLISHED'

   };

  }
 );

}