import type {Router, Request} from 'express';
import {Prisma} from '../../generated/prisma/client.js';
import {z} from 'zod';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import {getCommunityActor} from '../../middlewares/authentication.middleware.js';
import {communityReadMiddleware,communityWriteMiddleware} from '../../middlewares/community-http.middleware.js';
import type {CommunityActor} from '../community/community.types.js';
import {requireCommunityActionSession,requireCommunityActionIdentity} from '../community/community-action-session.repository.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';
import {mutualAidIdSchema} from './validator.js';
import {isWholePackage} from './whole-package.js';

type Kind='support'|'resource';
type Change={action:'LIKE'|'SAVE';active:boolean};
const body=z.strictObject({action:z.enum(['LIKE','SAVE']),active:z.boolean()});
// FIX-PROD-06.03A
function interactionRuntimeEnabled() {
  if (process.env.NODE_ENV === "production") {
    return process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
      process.env.PROD_AID_INTERACTION_ENABLED === "true";
  }
  return ["development", "test"].includes(process.env.NODE_ENV ?? "");
}

function enabled(kind:Kind){
 if(!interactionRuntimeEnabled()||
    process.env.MUTUAL_AID_INTERACTIONS_ENABLED!=='true'||
    process.env[kind==='support'?'SUPPORT_MANAGEMENT_ENABLED':'RESOURCE_MANAGEMENT_ENABLED']!=='true')throw new CommunityError('NOT_FOUND');
}
function target(req:Request){
 const kind=req.params.kind;
 if(kind!=='support'&&kind!=='resource')throw new CommunityError('NOT_FOUND');
 if(Object.keys(req.query).length)throw new CommunityError('INVALID_REQUEST_BODY');
 enabled(kind);
 return {kind,id:BigInt(mutualAidIdSchema.parse(req.params.recordId))} as const;
}
async function publicOwner(tx:Prisma.TransactionClient,kind:Kind,id:bigint){
 if(kind==='support'){
  const p=await tx.support_requests.findFirst({where:{id,status:'APPROVED',support_categories:{is_active:true},users_support_requests_requester_idTousers:{status:'ACTIVE',deleted_at:null}},select:{requester_id:true}});
  return p?.requester_id??null;
 }
 const p=await tx.donation_resources.findFirst({where:{id,status:'AVAILABLE',organization_id:null,sponsor_id:null,users:{status:'ACTIVE',deleted_at:null},resource_categories:{is_active:true},administrative_areas:{is_active:true},OR:[{available_until:null},{available_until:{gt:new Date()}}]},select:{donor_id:true,quantity_total:true,quantity_reserved:true,quantity_delivered:true}});
 if(!p||(!(await isWholePackage(tx,'RESOURCE',id))&&!p.quantity_total.gt(p.quantity_reserved.plus(p.quantity_delivered))))return null;
 return p.donor_id;
}
async function access(tx:Prisma.TransactionClient,kind:Kind,id:bigint,viewer:bigint){
 const owner=await publicOwner(tx,kind,id);
 if(owner===null)throw new CommunityError('NOT_FOUND');
 if(await tx.user_blocks.findFirst({where:{OR:[{blocker_id:viewer,blocked_id:owner},{blocker_id:owner,blocked_id:viewer}]},select:{id:true}}))throw new CommunityError('NOT_FOUND');
}
async function execute(actor:CommunityActor,kind:Kind,id:bigint,change?:Change){
 enabled(kind);
 try{return await getPrismaClient().$transaction(async tx=>{
  const fresh=await requireCommunityActionSession(tx,actor);
  const {userId,principal}=requireCommunityActionIdentity(fresh);
  if(principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
  const user=await tx.users.findFirst({where:{id:userId,status:'ACTIVE',deleted_at:null,email_verified_at:{not:null}},select:{id:true}});
  if(!user)throw new CommunityError('FORBIDDEN');
  // Serialize writes per account, using the established session lock order.
  if(change)await tx.$queryRaw`SELECT id FROM users WHERE id=${userId} FOR UPDATE`;
  await access(tx,kind,id,userId);
  const predicate=kind==='support'?Prisma.sql`i.support_id=${id}`:Prisma.sql`i.resource_id=${id}`;
  if(change){
   if(change.active){
    const existing=await tx.$queryRaw<{id:bigint}[]>(Prisma.sql`SELECT i.id FROM aid_social_interactions i WHERE ${predicate} AND i.user_id=${userId} AND i.action=${change.action}`);
    if(!existing.length){
     await tx.$executeRaw`INSERT INTO aid_social_interactions (support_id,resource_id,user_id,action) VALUES (${kind==='support'?id:null},${kind==='resource'?id:null},${userId},${change.action})`;
    }
   }else{
    await tx.$executeRaw(Prisma.sql`DELETE i FROM aid_social_interactions i WHERE ${predicate} AND i.user_id=${userId} AND i.action=${change.action}`);
   }
  }
  const own=await tx.$queryRaw<{action:string}[]>(Prisma.sql`SELECT i.action FROM aid_social_interactions i WHERE ${predicate} AND i.user_id=${userId}`);
  const counts=await tx.$queryRaw<{total:bigint|number|string}[]>(Prisma.sql`SELECT COUNT(*) AS total FROM aid_social_interactions i JOIN users u ON u.id=i.user_id WHERE ${predicate} AND i.action='LIKE' AND u.status='ACTIVE' AND u.deleted_at IS NULL AND u.email_verified_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${userId} AND b.blocked_id=u.id) OR (b.blocked_id=${userId} AND b.blocker_id=u.id)) AND NOT EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.code='ADMIN' AND r.is_active=1)`);
  const likeCount=Number(counts[0]?.total);
  if(!Number.isSafeInteger(likeCount)||likeCount<0)throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  await access(tx,kind,id,userId);
  await requireCommunityActionSession(tx,fresh);
  enabled(kind);
  return {liked:own.some(x=>x.action==='LIKE'),saved:own.some(x=>x.action==='SAVE'),likeCount};
 },{
      isolationLevel: process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",
      timeout: 15000,
      maxWait: 5000
    });}catch(e){throw mapInteractionDatabaseError(e);}
}
async function listSavedAid(
 actor:CommunityActor,
 input:unknown
){

 const query=z.strictObject({
  cursor:mutualAidIdSchema.optional()
 }).parse(input);

 if(
  !interactionRuntimeEnabled()||
  process.env.MUTUAL_AID_INTERACTIONS_ENABLED!=='true'
 ){
  throw new CommunityError('NOT_FOUND');
 }

 try{

  return await getPrismaClient().$transaction(
   async tx=>{

    const fresh=
     await requireCommunityActionSession(tx,actor);

    const {userId,principal}=
     requireCommunityActionIdentity(fresh);

    if(principal.user.roles.includes('ADMIN'))
     throw new CommunityError('FORBIDDEN');

    const user=await tx.users.findFirst({
     where:{
      id:userId,
      status:'ACTIVE',
      deleted_at:null,
      email_verified_at:{not:null}
     },
     select:{id:true}
    });

    if(!user)
     throw new CommunityError('FORBIDDEN');

    const cursor=query.cursor
     ?Prisma.sql`AND i.id < ${BigInt(query.cursor)}`
     :Prisma.sql``;

    const rows=await tx.$queryRaw<{
     id:bigint;
     support_id:bigint|null;
     resource_id:bigint|null;
    }[]>(Prisma.sql`
     SELECT i.id,i.support_id,i.resource_id
     FROM aid_social_interactions i
     WHERE i.user_id=${userId}
       AND i.action='SAVE'
       ${cursor}
     ORDER BY i.id DESC
     LIMIT 16
    `);

    const items:{
     id:string;
     kind:Kind;
     title:string;
    }[]=[];

    const batch=rows.slice(0,15);

    for(const row of batch){

     if(
      (row.support_id===null)===(row.resource_id===null)
     )continue;

     const kind:Kind=
      row.support_id!==null?'support':'resource';

     const id=row.support_id??row.resource_id;

     if(id===null)continue;

     const flag=kind==='support'
      ?'SUPPORT_MANAGEMENT_ENABLED'
      :'RESOURCE_MANAGEMENT_ENABLED';

     if(process.env[flag]!=='true')continue;

     const owner=await publicOwner(tx,kind,id);

     if(owner===null)continue;

     // Never return inaccessible or blocked posts.

     if(await tx.user_blocks.findFirst({
      where:{
       OR:[
        {blocker_id:userId,blocked_id:owner},
        {blocker_id:owner,blocked_id:userId}
       ]
      },
      select:{id:true}
     }))continue;

     const title=kind==='support'
      ?(await tx.support_requests.findUnique({
       where:{id},
       select:{title:true}
      }))?.title
      :(await tx.donation_resources.findUnique({
       where:{id},
       select:{name:true}
      }))?.name;

     if(!title)continue;

     items.push({
      id:String(id),
      kind,
      title
     });
    }

    await requireCommunityActionSession(tx,fresh);

    return {
     items,
     nextCursor:rows.length>15
      ?String(batch[batch.length-1]!.id)
      :null
    };

   },
   {
      isolationLevel: process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",
      timeout: 15000,
      maxWait: 5000
    }
  );

 }catch(error){

  throw mapInteractionDatabaseError(error);

 }
}


export function mountAidSocialInteractions(router:Router){

 router.get(
  '/mutual-aid/saved',
  ...communityReadMiddleware('read','required'),
  async(req,res,next)=>{

   try{

    res.setHeader('Cache-Control','no-store');

    res.json(
     await listSavedAid(
      getCommunityActor(req),
      req.query
     )
    );

   }catch(error){

    next(error);

   }
  }
 );

 const path='/mutual-aid/:kind/:recordId/interactions';
 router.get(path,...communityReadMiddleware('read','required'),async(req,res,next)=>{try{const {kind,id}=target(req);res.setHeader('Cache-Control','no-store');res.json(await execute(getCommunityActor(req),kind,id));}catch(e){next(e);}});
 router.post(path,...communityWriteMiddleware('postWrite','json'),async(req,res,next)=>{try{const {kind,id}=target(req);const change=body.safeParse(req.body);if(!change.success)throw new CommunityError('INVALID_REQUEST_BODY');res.setHeader('Cache-Control','no-store');res.json(await execute(getCommunityActor(req),kind,id,change.data));}catch(e){next(e);}});
}
