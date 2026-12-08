import {z} from 'zod';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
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

const idSchema=z.string()
 .regex(/^[1-9]\d{0,19}$/)
 .refine(value=>{
  try{
   return BigInt(value)<=18446744073709551615n;
  }catch{
   return false;
  }
 });

const officialSourceSchema=z.string()
 .trim()
 .max(500)
 .refine(value=>{
  try{
   const url=new URL(value);
   return url.protocol==='https:'&&
    !url.username&&
    !url.password&&
    !url.search&&
    !url.hash&&
    url.hostname.includes('.')&&
    !url.port;
  }catch{
   return false;
  }
 });

const suggestionSchema=z.strictObject({

 name:z.string().trim().min(3).max(200),

 categoryId:idSchema,

 areaId:idSchema,

 officialSource:officialSourceSchema,

 publicInstitution:z.literal(true)

});

const pageSchema=z.strictObject({

 cursor:idSchema.optional()

});

const suggestionSelect={

 id:true,

 category_id:true,

 proposed_data:true,

 status:true,

 created_at:true

} as const;

function enabled(){

 if(!locationCategoriesEnabled()){

  throw new CommunityError('NOT_FOUND');

 }

}

function normalizeName(value:string){

 return value.normalize('NFC')
  .trim()
  .replace(/\s+/g,' ')
  .toLocaleLowerCase('vi-VN');

}

export async function createLocationSuggestion(
 actor:CommunityActor,
 input:unknown
){

 enabled();

 const data=suggestionSchema.parse(input);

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

    // Serialize pending submissions per account.

    await tx.$queryRaw`
     SELECT id FROM users
     WHERE id=${userId}
     FOR UPDATE
    `;

    const category=
     await tx.location_categories.findFirst({

      where:{
       id:BigInt(data.categoryId),
       is_active:true
      },

      select:{id:true}

     });

    const area=
     await tx.administrative_areas.findFirst({

      where:{
       id:BigInt(data.areaId),
       is_active:true
      },

      select:{id:true,name:true}

     });

    if(!category||!area||
       /\bDEV\b/i.test(area.name)){

     throw new CommunityError('NOT_FOUND');

    }

    const pending=
     await tx.location_suggestions.findMany({

      where:{
       submitted_by:userId,
       status:'PENDING'
      },

      select:{proposed_data:true},

      take:5

     });

    if(pending.length>=5){

     throw new CommunityError('CONFLICT');

    }

    const duplicated=pending.some(row=>{

     const value=row.proposed_data;

     if(!value||
        typeof value!=='object'||
        Array.isArray(value))return false;

     return typeof value.name==='string'&&
      normalizeName(value.name)===
       normalizeName(data.name)&&
      value.areaId===data.areaId;

    });

    if(duplicated){

     throw new CommunityError('CONFLICT');

    }

    const row=
     await tx.location_suggestions.create({

      data:{

       submitted_by:userId,

       category_id:category.id,

       proposed_data:{

        version:1,

        name:data.name,

        areaId:data.areaId,

        officialSource:data.officialSource,

        publicInstitution:true

       },

       status:'PENDING'

      },

      select:{id:true,status:true}

     });

    await tx.audit_logs.create({

     data:{

      actor_id:userId,

      entity_type:'LOCATION_SUGGESTION',

      entity_id:row.id,

      action:'LOCATION_SUGGEST'

     },

     select:{id:true}

    });

    await requireCommunityActionSession(
     tx,fresh
    );

    enabled();

    return {

     id:String(row.id),

     status:row.status

    };

   },{
    isolationLevel:'Serializable'
   });

 }catch(error){

  throw mapInteractionDatabaseError(error);

 }

}

export async function listOwnLocationSuggestions(
 actor:CommunityActor,
 input:unknown
){

 enabled();

 const query=pageSchema.parse(input);

 return getPrismaClient()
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

   const rows=
    await tx.location_suggestions.findMany({

     where:{

      submitted_by:userId,

      ...(query.cursor&&{
       id:{lt:BigInt(query.cursor)}
      })

     },

     select:suggestionSelect,

     orderBy:{id:'desc'},

     take:11

    });

   const items=rows.slice(0,10).map(row=>{

    const data=row.proposed_data;

    const record=data&&
     typeof data==='object'&&
     !Array.isArray(data)?data:null;

    return {

     id:String(row.id),

     categoryId:String(row.category_id),

     name:typeof record?.name==='string'
      ?record.name
      :'Đề xuất địa điểm',

     areaId:typeof record?.areaId==='string'
      ?record.areaId
      :null,

     status:row.status,

     createdAt:row.created_at.toISOString()

    };

   });

   return {

    items,

    nextCursor:rows.length>10
     ?items.at(-1)!.id
     :null

   };

  });

}