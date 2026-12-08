import {z} from 'zod';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import {communityReadMiddleware,communityWriteMiddleware} from '../../middlewares/community-http.middleware.js';
import {requireCommunityActionIdentity,requireCommunityActionSession} from '../community/community-action-session.repository.js';
import {createCommunityRouter} from '../community/community-router.js';
import {action,actor,id} from '../support/controller.js';
import {mutualAidIdSchema} from '../mutual-aid/validator.js';
import type {CommunityActor} from '../community/community.types.js';

export function novaHistoryEnabled(){
 if(process.env.NODE_ENV==='production'){
   return process.env.NOVA_ENABLED==='true' &&
     process.env.NOVA_CHAT_ENABLED==='true' &&
     process.env.NOVA_HISTORY_ENABLED==='true' &&
     process.env.PROD_NOVA_CHAT_ENABLED==='true' &&
     process.env.PROD_NOVA_HISTORY_ENABLED==='true' &&
     process.env.PROD_COMMUNITY_READ_ENABLED==='true';
 }
 return ['development','test'].includes(process.env.NODE_ENV??'')&&process.env.NOVA_CHAT_ENABLED==='true'&&process.env.NOVA_HISTORY_ENABLED==='true';
}
const titleBody=z.strictObject({title:z.string().trim().min(1).max(80)});
const fields={id:true,title:true,created_at:true} as const;
const dto=(row:{id:bigint;title:string|null;created_at:Date})=>({id:String(row.id),title:row.title??'Cuộc trò chuyện',createdAt:row.created_at.toISOString()});
function owned(userId:bigint,id?:bigint){return {user_id:userId,deleted_at:null,...(id!==undefined&&{id})};}

export function novaHistory<T>(person:CommunityActor,run:(tx:import('../../generated/prisma/client.js').Prisma.TransactionClient,userId:bigint)=>Promise<T>){
 return getPrismaClient().$transaction(async tx=>{
  const {principal,userId}=requireCommunityActionIdentity(await requireCommunityActionSession(tx,person));
  if(principal.user.roles.includes('ADMIN')||principal.permissions.includes('community.moderate'))throw new CommunityError('FORBIDDEN');
  if(process.env.NODE_ENV==='production'){
   if(!novaHistoryEnabled()){
     throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
   }

   const locked=await tx.$queryRaw<{id:bigint}[]>`
     SELECT id FROM users
     WHERE id=${userId}
     FOR UPDATE
   `;

   if(locked.length!==1){
     throw new CommunityError('FORBIDDEN');
   }

   const fresh=requireCommunityActionIdentity(
     await requireCommunityActionSession(tx,person)
   );

   if(fresh.userId!==userId ||
      fresh.principal.user.roles.includes('ADMIN') ||
      fresh.principal.permissions.includes('community.moderate')){
     throw new CommunityError('FORBIDDEN');
   }

   const result=await run(tx,userId);

   const final=requireCommunityActionIdentity(
     await requireCommunityActionSession(tx,person)
   );

   if(final.userId!==userId ||
      final.principal.user.roles.includes('ADMIN') ||
      final.principal.permissions.includes('community.moderate') ||
      !novaHistoryEnabled()){
     throw new CommunityError('FORBIDDEN');
   }

   return result;
  }

  return run(tx,userId);
 },{isolationLevel:process.env.NODE_ENV==='production'
   ?'ReadCommitted'
   :'Serializable'});
}
export function loadNovaMessages(person:CommunityActor,rawId:string){
 const cid=BigInt(mutualAidIdSchema.parse(rawId));
 return novaHistory(person,async(tx,userId)=>{
  if(!await tx.ai_conversations.findFirst({where:owned(userId,cid),select:{id:true}}))throw new CommunityError('NOT_FOUND');
  const rows=await tx.ai_messages.findMany({where:{conversation_id:cid},orderBy:{id:'desc'},take:11,select:{sender:true,content:true}});
  return rows.reverse().map(row=>({role:row.sender==='USER'?'user':'assistant',content:row.content}));
 });
}
export function storeNovaExchange(person:CommunityActor,rawId:string,prompt:string,answer:string){
 const cid=BigInt(mutualAidIdSchema.parse(rawId));
 return novaHistory(person,async(tx,userId)=>{
  if(!await tx.ai_conversations.findFirst({where:owned(userId,cid),select:{id:true}}))throw new CommunityError('NOT_FOUND');
  if(await tx.ai_messages.count({where:{conversation_id:cid}})>=200)throw new CommunityError('CONFLICT');
  await tx.ai_messages.createMany({data:[
   {conversation_id:cid,sender:'USER',content:prompt},{conversation_id:cid,sender:'ASSISTANT',content:answer},
  ]});
 });
}
export const novaHistoryRouter=createCommunityRouter(router=>{
 if(!novaHistoryEnabled())return;
 const root='/me/nova/conversations',entry=root+'/:conversationId';

 router.use(root,(_req,res,next)=>{
   res.setHeader('Cache-Control','private, no-store');
   res.vary('Authorization');
   next();
 });
 const read=communityReadMiddleware('read','required');
 const write=communityWriteMiddleware('interaction','json');
 router.get(root,...read,action(req=>{
  const query=z.strictObject({q:z.string().trim().max(80).optional()}).parse(req.query);
  return novaHistory(actor(req),async(tx,userId)=>(await tx.ai_conversations.findMany({
   where:{...owned(userId),...(query.q&&{title:{contains:query.q.replace(/[\\%_]/g,value=>'\\'+value)}})},
   select:fields,orderBy:{id:'desc'},take:30,
  })).map(dto));
 },{query:true}));
 router.post(root,...write,action(req=>{
  const {title}=titleBody.parse(req.body);
  return novaHistory(actor(req),async(tx,userId)=>{
   if(await tx.ai_conversations.count({where:owned(userId)})>=30)throw new CommunityError('CONFLICT');
   return dto(await tx.ai_conversations.create({data:{user_id:userId,title},select:fields}));
  });
 },{created:true}));
 router.get(entry,...read,action(req=>novaHistory(actor(req),async(tx,userId)=>{
  const cid=id(req,'conversationId');
  const row=await tx.ai_conversations.findFirst({where:owned(userId,cid),select:fields});
  if(!row)throw new CommunityError('NOT_FOUND');
  const messages=await tx.ai_messages.findMany({where:{conversation_id:cid},select:{sender:true,content:true},orderBy:{id:'asc'},take:200});
  return {...dto(row),messages:messages.map(item=>({role:item.sender==='USER'?'user':'assistant',content:item.content}))};
 })));
 router.patch(entry,...write,action(req=>novaHistory(actor(req),async(tx,userId)=>{
  const {title}=titleBody.parse(req.body),cid=id(req,'conversationId');
  if((await tx.ai_conversations.updateMany({where:owned(userId,cid),data:{title}})).count!==1)throw new CommunityError('NOT_FOUND');
  return {id:String(cid),title};
 })));
 router.delete(entry,...communityWriteMiddleware('interaction','none'),action(req=>novaHistory(actor(req),async(tx,userId)=>{
  const cid=id(req,'conversationId');
  if((await tx.ai_conversations.updateMany({where:owned(userId,cid),data:{deleted_at:new Date()}})).count!==1)throw new CommunityError('NOT_FOUND');
  await tx.ai_messages.deleteMany({where:{conversation_id:cid}});
  return {deleted:true};
 })));
});
