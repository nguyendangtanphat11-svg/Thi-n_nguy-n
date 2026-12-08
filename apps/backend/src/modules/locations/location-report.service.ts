import {z} from 'zod';

import {getPrismaClient}
 from '../../config/prisma.js';

import {CommunityError}
 from '../../errors/community.error.js';

import type {Prisma}
 from '../../generated/prisma/client.js';

import type {CommunityActor}
 from '../community/community.types.js';

import {
 requireCommunityActionSession,
 requireCommunityActionIdentity
} from '../community/community-action-session.repository.js';

import {
 mapInteractionDatabaseError
} from '../interactions/interaction-error.policy.js';

import {
 mutualAidIdSchema
} from '../mutual-aid/validator.js';

import {
 locationCategoriesEnabled
} from './location-foundation.service.js';

import {
 reviewTransaction
} from './location-moderation.service.js';

import {
 requireReportableLocation
} from './location-publication.service.js';

export const LOCATION_REPORT_REASONS=[
 'OUTDATED',
 'INCORRECT_INFORMATION',
 'PRIVACY_CONCERN',
 'FRAUD',
 'OTHER'
] as const;

const reportSchema=z.strictObject({

 reason:z.enum(LOCATION_REPORT_REASONS)

});

const pageSchema=z.strictObject({

 cursor:mutualAidIdSchema.optional()

});

const decisionSchema=z.strictObject({

 decision:z.enum([
  'UPHELD',
  'DISMISSED'
 ]),

 reason:z.string().trim().min(5).max(500),

 expectedCreatedAt:z.string().min(20).max(35)

});

const ownSelection={

 id:true,

 location_id:true,

 reason:true,

 status:true,

 created_at:true

} as const;

const adminSelection={

 ...ownSelection,

 locations:{

  select:{

   name:true,

   area_id:true,

   status:true,

   administrative_areas:{

    select:{name:true}

   }

  }

 }

} as const;

type ReportRow=
 Prisma.location_reportsGetPayload<{
  select:typeof ownSelection
 }>;

function enabled(){

 if(!locationCategoriesEnabled()){

  throw new CommunityError('NOT_FOUND');

 }

}

function dto(row:ReportRow){

 return {

  id:String(row.id),

  locationId:String(row.location_id),

  reason:row.reason,

  status:row.status,

  createdAt:row.created_at.toISOString()

 };

}

async function memberTransaction<T>(
 actor:CommunityActor,
 work:(
  tx:Prisma.TransactionClient,
  userId:bigint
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

    const {userId,principal}=
     requireCommunityActionIdentity(fresh);

    if(principal.user.roles.includes('ADMIN')){

     throw new CommunityError('FORBIDDEN');

    }

    const account=await tx.users.findFirst({

     where:{

      id:userId,

      status:'ACTIVE',

      deleted_at:null,

      email_verified_at:{not:null}

     },

     select:{id:true}

    });

    if(!account){

     throw new CommunityError('FORBIDDEN');

    }

    const result=await work(tx,userId);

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

// ==========================================
// CREATE REPORT
// ==========================================

export function createLocationReport(
 actor:CommunityActor,
 rawId:unknown,
 input:unknown
){

 const locationId=BigInt(
  mutualAidIdSchema.parse(rawId)
 );

 const data=reportSchema.parse(input);

 return memberTransaction(
  actor,
  async(tx,userId)=>{

   // Serialize reporting operations for this
   // location without changing its data.

   await tx.$queryRaw`
    SELECT id FROM locations
    WHERE id=${locationId}
    FOR UPDATE
   `;

   const duplicate=
    await tx.location_reports.findFirst({

     where:{

      location_id:locationId,

      reporter_id:userId

     },

     select:{id:true}

    });

   if(duplicate){

    throw new CommunityError('CONFLICT');

   }

   await requireReportableLocation(
    tx,locationId,userId
   );

   const row=await tx.location_reports.create({

    data:{

     location_id:locationId,

     reporter_id:userId,

     reason:data.reason,

     status:'PENDING'

    },

    select:ownSelection

   });

   await tx.audit_logs.create({

    data:{

     actor_id:userId,

     entity_type:'LOCATION_REPORT',

     entity_id:row.id,

     action:'LOCATION_REPORT_CREATED',

     details:{

      locationId:String(locationId),

      reason:data.reason,

      status:'PENDING'

     }

    },

    select:{id:true}

   });

   return dto(row);

  }
 );

}

// ==========================================
// OWN REPORT HISTORY
// ==========================================

export function listOwnLocationReports(
 actor:CommunityActor,
 input:unknown
){

 const q=pageSchema.parse(input);

 return memberTransaction(
  actor,
  async(tx,userId)=>{

   const rows=
    await tx.location_reports.findMany({

     where:{

      reporter_id:userId,

      ...(q.cursor&&{
       id:{lt:BigInt(q.cursor)}
      })

     },

     select:ownSelection,

     orderBy:{id:'desc'},

     take:21

    });

   const items=rows.slice(0,20).map(dto);

   return {

    items,

    nextCursor:rows.length>20
     ?items.at(-1)!.id
     :null

   };

  }
 );

}

// ==========================================
// ADMIN AREA SCOPE
// ==========================================

function reportScope(
 userId:bigint,
 areas:string[]
):Prisma.location_reportsWhereInput{

 return {

  status:'PENDING',

  reporter_id:{not:userId},

  locations:{

   created_by:{not:userId},

   area_id:{
    in:areas.map(value=>BigInt(value))
   },

   administrative_areas:{

    is_active:true

   }

  }

 };

}

// ==========================================
// ADMIN REPORT QUEUE
// ==========================================

export function listLocationReportQueue(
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
    await tx.location_reports.findMany({

     where:{

      ...reportScope(
       identity.userId,
       areas
      ),

      ...(q.cursor&&{
       id:{lt:BigInt(q.cursor)}
      })

     },

     select:adminSelection,

     orderBy:{id:'desc'},

     take:21

    });

   const items=rows.slice(0,20).map(row=>({

    ...dto(row),

    locationName:row.locations.name,

    locationStatus:row.locations.status,

    areaId:
     row.locations.area_id?.toString()??null,

    areaName:
     row.locations.administrative_areas?.name
     ??null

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

// ==========================================
// ADMIN REPORT DECISION
// ==========================================

export function decideLocationReport(
 actor:CommunityActor,
 rawId:unknown,
 input:unknown
){

 const reportId=BigInt(
  mutualAidIdSchema.parse(rawId)
 );

 const data=decisionSchema.parse(input);

 return reviewTransaction(

  actor,

  async(tx,identity,areas)=>{

   if(!areas.length){

    throw new CommunityError('FORBIDDEN');

   }

   const where={

    ...reportScope(
     identity.userId,areas
    ),

    id:reportId

   };

   const row=
    await tx.location_reports.findFirst({

     where,

     select:adminSelection

    });

   if(!row){

    throw new CommunityError('NOT_FOUND');

   }

   if(

    row.created_at.toISOString()!==
    data.expectedCreatedAt

   ){

    throw new CommunityError('CONFLICT');

   }

   const changed=
    await tx.location_reports.updateMany({

     where,

     data:{

      status:data.decision

     }

    });

   if(changed.count!==1){

    throw new CommunityError('CONFLICT');

   }

   let locationStatus=row.locations.status;

   if(data.decision==='UPHELD'){

    const hidden=await tx.locations.updateMany({

     where:{

      id:row.location_id,

      area_id:{
       in:areas.map(value=>BigInt(value))
      },

      created_by:{not:identity.userId},

      status:row.locations.status

     },

     data:{

      status:'HIDDEN',

      updated_at:new Date()

     }

    });

    if(hidden.count!==1){

     throw new CommunityError('CONFLICT');

    }

    locationStatus='HIDDEN';

   }

   await tx.audit_logs.create({

    data:{

     actor_id:identity.userId,

     entity_type:'LOCATION_REPORT',

     entity_id:reportId,

     action:'LOCATION_REPORT_'+data.decision,

     details:{

      locationId:String(row.location_id),

      previousStatus:'PENDING',

      newStatus:data.decision,

      reason:data.reason,

      locationStatus

     }

    },

    select:{id:true}

   });

   return {

    id:String(reportId),

    locationId:String(row.location_id),

    status:data.decision,

    locationStatus

   };

  }

 );

}