// PROD-02.9C
import { writeResourceRegistration } from "./repository.js";
// PROD-02.9B
import { writeResourcePublication } from "./repository.js";
// PROD-02.9A
import { readResource } from "./repository.js";

import {aidV2PublicationEnabled,requireRuntimeAidV2}
  from '../mutual-aid/aid-workflow-v2.guard.js';


// QA-MA-005.6B
import {assertLegacyAidV1}
  from '../mutual-aid/aid-workflow-v2.guard.js';

import {readActivityProgress} from "../mutual-aid/aid-activity-progress.service.js";
import {prepareAidWithdrawal,resourceReleaseQuantity} from "../mutual-aid/aid-completion.withdrawal.js";
import {resourceCoverage} from '../mutual-aid/aid-coverage.service.js';
import { onAidRegistrationWithdrawn } from "../mutual-aid/aid-agreement.lifecycle.js";
import {markWholePackage,isWholePackage,wholePackageIds} from '../mutual-aid/whole-package.js';
import {z} from 'zod';
import { recordAidNotice } from '../mutual-aid/notice.js';
import {parseAidProfileV2} from '../mutual-aid/aid-registration-v2.policy.js';
import {registrationApplicantNames,registrationContactableIds} from '../mutual-aid/registration-applicant.js';
import {Prisma} from '../../generated/prisma/client.js';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import {quantityToMillis} from '../mutual-aid/quantity.js';
import {db,transaction,resource,personal,selection,reviewerAreas,record,itemsForResources,resourceItemsTableExists,type ResourceRow} from './repository.js';
import {owner,quantityChange,state,resourceDirectPublishEnabled,resourceMultiItemConfigured,RESOURCE_NEW_LIMIT,RESOURCE_OPEN_LIMIT,RESOURCE_WINDOW_MS} from './policy.js';
import {resourceDto} from './dto.js';
import * as v from './validator.js';
import {aidBalanceV2,type AidBalanceV2} from '../mutual-aid/aid-registration-v2.policy.js';

const pending={status:state.pending,...personal};
const visible=(now:Date)=>({...personal,status:state.available,OR:[{available_until:null},{available_until:{gt:now}}],
  users:{status:'ACTIVE' as const,deleted_at:null},resource_categories:{is_active:true},administrative_areas:{is_active:true}});
const qty=(r:ResourceRow,delta=0n)=>quantityChange(r.quantity_total.toFixed(3),r.quantity_reserved.toFixed(3),r.quantity_delivered.toFixed(3),delta);
const assertChanged=(count:number)=>{if(count!==1)throw new CommunityError('CONFLICT');};
type PackageLine={name:string;quantity:string;unit:string};
async function replaceItems(tx:Prisma.TransactionClient,id:bigint,lines:PackageLine[],replace:boolean){
  if(!await resourceItemsTableExists(tx))return;
  if(replace)await tx.$executeRaw`DELETE FROM resource_package_items WHERE resource_id=${id}`;
  for(const [index,line] of lines.entries()){
    assertChanged(await tx.$executeRaw`INSERT INTO resource_package_items (resource_id,sort_order,name,unit,quantity)
      VALUES (${id},${index},${line.name},${line.unit},${line.quantity})`);
  }
}
async function isMultiItemResource(tx:Prisma.TransactionClient,id:bigint){
  return !!await tx.audit_logs.findFirst({where:{entity_type:'RESOURCE',entity_id:id,action:'AID_MULTI_ITEM_RESOURCE'},select:{id:true}});
}
async function markMultiItemResource(tx:Prisma.TransactionClient,id:bigint,actorId:bigint){
  if(!await isMultiItemResource(tx,id))await tx.audit_logs.create({data:{actor_id:actorId,
    entity_type:'RESOURCE',entity_id:id,action:'AID_MULTI_ITEM_RESOURCE'},select:{id:true}});
}

function findDirectDraft(tx:Prisma.TransactionClient,id:bigint,actorId:bigint){
  return tx.audit_logs.findFirst({where:{
    entity_type:'RESOURCE',entity_id:id,actor_id:actorId,action:'RESOURCE_DIRECT_DRAFT'
  },select:{id:true}});
}

type PublicResourceProgress = {
  itemId:string; name:string; unit:string;
} & AidBalanceV2;

// Public totals only. V2 uses the item ledger, not the legacy parent counters.
async function publicResourceProgress(
  tx:Prisma.TransactionClient,
  rows:readonly ResourceRow[],
  packages:ReadonlySet<bigint>
):Promise<Map<bigint,PublicResourceProgress[]|null>> {
  const result=new Map<bigint,PublicResourceProgress[]|null>(
    rows.map(r=>[r.id,null])
  );
  for(const r of rows){
    if(r.workflow_version!==1)continue;
    try{
      const dto=resourceDto(r);
      result.set(r.id,[{
        itemId:String(r.id),
        name:packages.has(r.id)?'Tiến độ cho tặng (gói hoặc đơn vị đăng ký)':r.name,
        unit:dto.unit,
        ...aidBalanceV2(r.quantity_total.toFixed(3),r.quantity_reserved.toFixed(3),r.quantity_delivered.toFixed(3))
      }]);
    }catch(e){
      if(!(e instanceof RangeError))throw e;
    }
  }
  const ids=rows.filter(r=>r.workflow_version===2).map(r=>r.id);
  if(!ids.length)return result;
  try{
    await requireRuntimeAidV2(tx);
  }catch(e){
    // The existing runtime gate may intentionally disable V2.
    if(!(e instanceof CommunityError))throw e;
    return result;
  }
  const items=await tx.resource_package_items.findMany({
    where:{resource_id:{in:ids}},
    orderBy:[{resource_id:'asc'},{sort_order:'asc'},{id:'asc'}],
    select:{id:true,resource_id:true,name:true,unit:true,quantity:true}
  });
  const invalid=await tx.$queryRaw<{resource_id:bigint}[]>(Prisma.sql`
    SELECT DISTINCT r.resource_id
    FROM resource_requests r
    WHERE r.resource_id IN (${Prisma.join(ids)})
      AND r.status IN ('PENDING','APPROVED','IN_PROGRESS','COMPLETED')
      AND NOT EXISTS (
        SELECT 1 FROM resource_request_items i
        WHERE i.request_id=r.id AND i.resource_id=r.resource_id
      )
  `);
  const balances=await tx.$queryRaw<{
    resource_id:bigint; package_item_id:bigint; reserved:string; completed:string;
  }[]>(Prisma.sql`
    SELECT i.resource_id,i.package_item_id,
      CAST(COALESCE(SUM(CASE WHEN r.status='APPROVED'
        THEN i.quantity_requested-i.quantity_completed ELSE 0 END),0) AS CHAR) AS reserved,
      CAST(COALESCE(SUM(i.quantity_completed),0) AS CHAR) AS completed
    FROM resource_request_items i
    INNER JOIN resource_requests r
      ON r.id=i.request_id AND r.resource_id=i.resource_id
    WHERE i.resource_id IN (${Prisma.join(ids)})
    GROUP BY i.resource_id,i.package_item_id
  `);
  const invalidIds=new Set(invalid.map(x=>x.resource_id));
  const key=(resourceId:bigint,itemId:bigint)=>`${resourceId}:${itemId}`;
  const itemKeys=new Set(items.map(i=>key(i.resource_id,i.id)));
  for(const b of balances){
    if(!itemKeys.has(key(b.resource_id,b.package_item_id)))invalidIds.add(b.resource_id);
  }
  const byItem=new Map(balances.map(b=>[key(b.resource_id,b.package_item_id),b]));
  for(const id of ids){
    const lines=items.filter(i=>i.resource_id===id);
    if(invalidIds.has(id)||!lines.length||lines.length>50)continue;
    try{
      result.set(id,lines.map(i=>{
        const b=byItem.get(key(id,i.id));
        return {itemId:String(i.id),name:i.name,unit:i.unit,
          ...aidBalanceV2(i.quantity.toFixed(3),b?.reserved??'0.000',b?.completed??'0.000')};
      }));
    }catch(e){
      if(!(e instanceof RangeError))throw e;
    }
  }
  return result;
}

export async function categories(){
  return (await db().resource_categories.findMany({where:{is_active:true},select:{id:true,name:true},orderBy:{id:'asc'}}))
    .map(row=>({id:String(row.id),name:row.name}));
}
export async function browse(input:unknown){
  const q=v.publicResourceFeedQuery.parse(input),w=buildCommunityPageWindow(q),now=new Date();
  const search=q.q?'%'+q.q.replace(/[\\%_]/g,c=>'\\'+c)+'%':null;
  return db().$transaction(async tx=>{
    const hasItemTable=await resourceItemsTableExists(tx);
    const hits=await tx.$queryRaw<{id:bigint}[]>(Prisma.sql`
      SELECT r.id FROM donation_resources r
      JOIN users u ON u.id=r.donor_id JOIN resource_categories c ON c.id=r.category_id
      JOIN administrative_areas a ON a.id=r.area_id
      WHERE r.organization_id IS NULL AND r.sponsor_id IS NULL AND r.status='AVAILABLE'
      AND u.status='ACTIVE' AND u.deleted_at IS NULL AND c.is_active=1 AND a.is_active=1
      AND (r.available_until IS NULL OR r.available_until>${now})
      AND (r.quantity_total>r.quantity_reserved+r.quantity_delivered OR r.quantity_reserved>0)
      ${q.progress==='OPEN'
       ?Prisma.sql`AND r.quantity_reserved=0 AND r.quantity_delivered=0`
       :Prisma.empty}
      ${q.progress==='RESERVED'
       ?Prisma.sql`AND r.quantity_reserved>0`
       :Prisma.empty}
      ${q.progress==='RECEIVED'
       ?Prisma.sql`AND r.quantity_delivered>0`
       :Prisma.empty}
      ${search&&hasItemTable?Prisma.sql`AND (r.name LIKE ${search} OR EXISTS (
        SELECT 1 FROM resource_package_items i WHERE i.resource_id=r.id AND i.name LIKE ${search}
      ))`:search?Prisma.sql`AND r.name LIKE ${search}`:Prisma.empty}
      ${q.categoryId?Prisma.sql`AND r.category_id=${BigInt(q.categoryId)}`:Prisma.empty}
      ${q.areaId?Prisma.sql`AND r.area_id=${BigInt(q.areaId)}`:Prisma.empty}
      ${w.beforeId!==null?Prisma.sql`AND r.id<${w.beforeId}`:Prisma.empty}
      ORDER BY r.id DESC LIMIT ${w.take}`);
    const rows=await tx.donation_resources.findMany({where:{id:{in:hits.map(row=>row.id)}},select:selection,orderBy:{id:'desc'}});
    const page=finishCommunityPage(rows,q,r=>r.id);
    const packages=await wholePackageIds(tx,'RESOURCE',page.items.map(row=>row.id));
    const items=await itemsForResources(tx,page.items);
    const coverage=await resourceCoverage(tx,page.items.map(r=>r.id));
    const progress=await publicResourceProgress(tx,page.items,packages);
    return {...page,items:page.items.map(r=>({...resourceDto(r,false,items.get(r.id)),itemProgress:progress.get(r.id)??null,aidCoverage:coverage.get(r.id)??'UNKNOWN',wholePackage:packages.has(r.id),
      packageStatus:r.quantity_delivered.greaterThanOrEqualTo(r.quantity_total)
       ?'COMPLETED'
       :r.quantity_delivered.greaterThan(0)
        ?'PARTIAL_RECEIVED'
        :r.quantity_reserved.greaterThan(0)
         ?'RESERVED'
         :'OPEN',
      ...(packages.has(r.id)&&{total:r.quantity_total.toFixed(3)})}))};
  },{isolationLevel:'RepeatableRead'});
}
export async function publicDetail(id:bigint,actor?:CommunityActor){
  return db().$transaction(async tx=>{
    const r=await tx.donation_resources.findFirst({where:{id,...visible(new Date())},select:selection});
    if(!r)throw new CommunityError('NOT_FOUND');
    const wholePackage=await isWholePackage(tx,'RESOURCE',id);
    if(!wholePackage&&quantityToMillis(qty(r).available)===0n&&r.quantity_reserved.isZero())throw new CommunityError('NOT_FOUND');
    const items=await itemsForResources(tx,[r]);
    const progress=await publicResourceProgress(tx,[r],new Set<bigint>(wholePackage?[id]:[]));
    return {...resourceDto(r,false,items.get(r.id)),itemProgress:progress.get(id)??null,aidCoverage:(await resourceCoverage(tx,[id])).get(id)??'UNKNOWN',wholePackage,isOwner:actor?.kind==='AUTHENTICATED'&&actor.principal.user.id===String(r.donor_id),...(wholePackage&&{total:r.quantity_total.toFixed(3),packageStatus:r.quantity_delivered.isZero()?(r.quantity_reserved.isZero()?'OPEN':'IN_PROGRESS'):'COMPLETED'})};
  },{isolationLevel:'RepeatableRead'});
}
export function ownList(actor:CommunityActor,input:unknown,review=false){
  const q=v.personalResourceFilters.parse(input), w=buildCommunityPageWindow(q);
  return readResource(actor,async(tx,user)=>{
    const rows=await tx.donation_resources.findMany({where:{...personal,
      ...(review?{status:'PENDING',donor_id:{not:user.userId},area_id:{in:await reviewerAreas(tx,user),...(q.areaId&&{equals:BigInt(q.areaId)})}}:
        {donor_id:user.userId,...(q.status&&{status:q.status}),...(q.areaId&&{area_id:BigInt(q.areaId)})}),
      ...(q.categoryId&&{category_id:BigInt(q.categoryId)}),...(q.q&&{name:{contains:q.q.replace(/[\\%_]/g,c=>'\\'+c)}}),
      ...(w.beforeId!==null&&{id:{lt:w.beforeId}})},select:selection,orderBy:{id:'desc'},take:w.take});
    const page=finishCommunityPage(rows,q,r=>r.id);
    const items=await itemsForResources(tx,page.items);
    const packages=await wholePackageIds(tx,'RESOURCE',page.items.map(r=>r.id));
    const coverage=await resourceCoverage(tx,page.items.map(r=>r.id));
    return {...page,items:page.items.map(r=>({...resourceDto(r,true,items.get(r.id)),aidCoverage:coverage.get(r.id)??'UNKNOWN',wholePackage:packages.has(r.id)}))};
  });
}
async function scopeReview(tx:Prisma.TransactionClient,u:Parameters<typeof reviewerAreas>[1],r:ResourceRow){
  const areas=await reviewerAreas(tx,u);
  if(r.donor_id===u.userId||r.area_id===null||!areas.includes(r.area_id))throw new CommunityError('FORBIDDEN');
}
export function detail(actor:CommunityActor,id:bigint,review=false){
  return readResource(actor,async(tx,u)=>{
    const r=await resource(tx,id);
    if(review)await scopeReview(tx,u,r);else owner(u.userId,r.donor_id);
    const images=review?[]:await tx.resource_images.findMany({where:{resource_id:id,media_files:{uploaded_by:u.userId,deleted_at:null,status:'APPROVED',visibility:'PRIVATE'}},
      select:{media_id:true},orderBy:{id:'asc'},take:20});
    const items=await itemsForResources(tx,[r]);
    const canPublish=!review&&resourceDirectPublishEnabled()&&r.workflow_version===1&&r.status==='PENDING'&&
      (r.available_until===null||r.available_until>new Date())&&
      !u.principal.user.roles.includes('ADMIN')&&!!await findDirectDraft(tx,id,u.userId);
    return {...resourceDto(r,true,items.get(r.id)),aidCoverage:(await resourceCoverage(tx,[id])).get(id)??'UNKNOWN',wholePackage:await isWholePackage(tx,'RESOURCE',id),images:images.map(m=>String(m.media_id)),canPublish};
  });
}
export function save(actor:CommunityActor,input:unknown,id?:bigint){
  const x=v.resourceBody.parse(input);
  const multi='items' in x;
  if(multi&&!resourceMultiItemConfigured())
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  const lines:PackageLine[]=multi?x.items:[{name:x.name,quantity:x.quantity,unit:x.unit}];
  const quantity=multi?'1.000':x.quantity,unit=multi?'gói':x.unit;
  return writeResourcePublication(actor,async(tx,u)=>{
    if(multi&&!await resourceItemsTableExists(tx))throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
    const now=new Date(),until=x.availableUntil?new Date(x.availableUntil):null;
    if(until&&until<=now)throw new CommunityError('INVALID_REQUEST_BODY');
    const category=BigInt(x.categoryId),area=BigInt(x.areaId);
    if(!await tx.resource_categories.findFirst({where:{id:category,is_active:true},select:{id:true}})||
       !await tx.administrative_areas.findFirst({where:{id:area,is_active:true},select:{id:true}}))throw new CommunityError('NOT_FOUND');
    const data={name:x.name,description:x.description??null,condition_note:x.conditionNote??null,unit,
      quantity_total:quantity,category_id:category,area_id:area,available_until:until};
    if(id===undefined){
      if(resourceDirectPublishEnabled()){
        const count=await tx.donation_resources.count({
          where:{
            ...personal,
            donor_id:u.userId,
            created_at:{gte:new Date(Date.now()-RESOURCE_WINDOW_MS)}
          }
        });
        if(count>=RESOURCE_NEW_LIMIT)
          throw new CommunityError('RATE_LIMIT_EXCEEDED');
      }
      const affected=await tx.$executeRaw`
         INSERT INTO donation_resources (donor_id,category_id,area_id,name,description,condition_note,unit,quantity_total,available_until,status)
         VALUES (${u.userId},${category},${area},${x.name},${x.description??null},${x.conditionNote??null},${unit},${quantity},${until},'PENDING')`;
       assertChanged(affected);
       const inserted=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
       const newId=inserted[0]?.id;
       if(!newId||!/^[1-9][0-9]*$/.test(newId))throw new CommunityError('CONFLICT');
       const r=await resource(tx,BigInt(newId));
      await replaceItems(tx,r.id,lines,false);
      await record(tx,u.userId,r.id,'CREATE');
      if(resourceDirectPublishEnabled()){
        await record(tx,u.userId,r.id,'DIRECT_DRAFT');
      }
      await markWholePackage(tx,'RESOURCE',r.id,u.userId);
      if(multi)await markMultiItemResource(tx,r.id,u.userId);
      const items=await itemsForResources(tx,[r]);
      return {...resourceDto(r,true,items.get(r.id)),wholePackage:await isWholePackage(tx,'RESOURCE',r.id)};
    }
    await assertLegacyAidV1(tx,'RESOURCE',id);
    const r=await resource(tx,id);owner(u.userId,r.donor_id);
    if(!multi&&await isMultiItemResource(tx,id))throw new CommunityError('CONFLICT');
    if(r.status!=='PENDING'||await tx.resource_requests.findFirst({where:{resource_id:id},select:{id:true}}))throw new CommunityError('CONFLICT');
    quantityChange(quantity,r.quantity_reserved.toFixed(3),r.quantity_delivered.toFixed(3),0n);
    assertChanged((await tx.donation_resources.updateMany({where:{id,...pending,updated_at:r.updated_at},data:{...data,updated_at:new Date(Math.max(now.getTime(),r.updated_at.getTime()+1))}})).count);
    await replaceItems(tx,id,lines,true);
    if(multi&&!await isWholePackage(tx,'RESOURCE',id))await markWholePackage(tx,'RESOURCE',id,u.userId);
    if(multi)await markMultiItemResource(tx,id,u.userId);
    await record(tx,u.userId,id,'EDIT');
    const updated=await resource(tx,id),items=await itemsForResources(tx,[updated]);
    return {...resourceDto(updated,true,items.get(updated.id)),wholePackage:await isWholePackage(tx,'RESOURCE',updated.id)};
  });
}
export function publishResource(actor:CommunityActor,id:bigint){
  if(!resourceDirectPublishEnabled())
    throw new CommunityError('NOT_FOUND');

  return writeResourcePublication(actor,async(tx,u)=>{
    if(!resourceDirectPublishEnabled())
      throw new CommunityError('NOT_FOUND');

    await tx.$queryRaw`SELECT id FROM donation_resources
      WHERE id=${id} FOR UPDATE`;

    await assertLegacyAidV1(tx,'RESOURCE',id);
    const r=await resource(tx,id);
    owner(u.userId,r.donor_id);

    if(u.principal.user.roles.includes('ADMIN'))
      throw new CommunityError('FORBIDDEN');

    if(r.status!=='PENDING')
      throw new CommunityError('CONFLICT');

    if(!await tx.users.findFirst({
      where:{
        id:u.userId,
        status:'ACTIVE',
        deleted_at:null,
        email_verified_at:{not:null}
      },
      select:{id:true}
    }))throw new CommunityError('FORBIDDEN');

    if(!await findDirectDraft(tx,id,u.userId))throw new CommunityError('CONFLICT');

    if(!await tx.donation_resources.findFirst({
      where:{
        id,
        ...visible(new Date()),
        status:'PENDING',
        private_pickup_address:null
      },
      select:{id:true}
    }))throw new CommunityError('CONFLICT');

    const open=await tx.donation_resources.count({
      where:{
        ...personal,
        donor_id:u.userId,
        status:{in:['AVAILABLE','RESERVED','IN_PROGRESS']}
      }
    });

    if(open>=RESOURCE_OPEN_LIMIT)
      throw new CommunityError('CONFLICT');

    if(!r.quantity_total.gt(0)||
       !r.quantity_reserved.isZero()||
       !r.quantity_delivered.isZero())
      throw new CommunityError('CONFLICT');

    if(await tx.resource_requests.findFirst({
      where:{resource_id:id},
      select:{id:true}
    }))throw new CommunityError('CONFLICT');

    const items=(await itemsForResources(tx,[r])).get(id);

    if(!items?.length||items.length>50||
       items.some(i=>quantityToMillis(i.quantity)<=0n))
      throw new CommunityError('CONFLICT');

    assertChanged((await tx.donation_resources.updateMany({
      where:{
        id,
        ...personal,
        donor_id:u.userId,
        status:'PENDING',
        updated_at:r.updated_at
      },
      data:{
        status:'AVAILABLE',

        ...(aidV2PublicationEnabled()&&{
          workflow_version:2
        }),
        updated_at:new Date()
      }
    })).count);

    await record(tx,u.userId,id,'DIRECT_PUBLISH');

    return {id:String(id),status:'AVAILABLE'};
  });
}

// CHAT04_C0402B: close intake without altering existing registrations or quantities.
// CHAT04_C0405A: never replace package items or alter the resource name/quantity.
export function publishedResourceContentV2(actor:CommunityActor,id:bigint,input?:unknown){
  if(!resourceDirectPublishEnabled())throw new CommunityError('NOT_FOUND');
  const patch=input===undefined?null:v.publishedContentBody.parse(input);
  return writeResourcePublication(actor,async(tx,u)=>{
    await requireRuntimeAidV2(tx);
    if(u.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
    await tx.$queryRaw`SELECT id FROM donation_resources WHERE id=${id} AND donor_id=${u.userId} AND organization_id IS NULL AND sponsor_id IS NULL FOR UPDATE`;
    const row=await resource(tx,id);
    owner(u.userId,row.donor_id);
    const canEdit=row.workflow_version===2&&row.status==='AVAILABLE'&&
      (row.available_until===null||row.available_until>new Date())&&
      row.quantity_reserved.isZero()&&row.quantity_delivered.isZero()&&
      !await tx.resource_requests.findFirst({where:{resource_id:id},select:{id:true}});
    const view={id:String(id),canEdit,title:row.name,description:row.description,conditionNote:row.condition_note,expectedUpdatedAt:row.updated_at.toISOString()};
    if(!patch)return view;
    if(!canEdit||patch.expectedUpdatedAt!==view.expectedUpdatedAt)throw new CommunityError('CONFLICT');
    const updatedAt=new Date(Math.max(Date.now(),row.updated_at.getTime()+1));
    assertChanged((await tx.donation_resources.updateMany({where:{id,...personal,donor_id:u.userId,workflow_version:2,status:'AVAILABLE',updated_at:row.updated_at},data:{description:patch.description,condition_note:patch.conditionNote,updated_at:updatedAt}})).count);
    await record(tx,u.userId,id,'PUBLISHED_CONTENT_EDIT');
    return {...view,description:patch.description,conditionNote:patch.conditionNote,expectedUpdatedAt:updatedAt.toISOString()};
  });
}

export function stopAcceptingResourceV2(actor:CommunityActor,id:bigint){
  if(!resourceDirectPublishEnabled())throw new CommunityError('NOT_FOUND');
  return writeResourcePublication(actor,async(tx,u)=>{
    await requireRuntimeAidV2(tx);
    if(u.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
    await tx.$queryRaw`SELECT id FROM donation_resources WHERE id=${id} FOR UPDATE`;
    const row=await resource(tx,id);
    owner(u.userId,row.donor_id);
    if(row.workflow_version!==2)throw new CommunityError('CONFLICT');
    if(row.status==='CLOSED')return {id:String(id),status:'CLOSED',workflowVersion:2};
    if(!['AVAILABLE','RESERVED','IN_PROGRESS'].includes(row.status))throw new CommunityError('CONFLICT');
    assertChanged((await tx.donation_resources.updateMany({
      where:{id,...personal,donor_id:u.userId,workflow_version:2,status:row.status},
      data:{status:'CLOSED',updated_at:new Date()}
    })).count);
    await record(tx,u.userId,id,'INTAKE_CLOSED');
    return {id:String(id),status:'CLOSED',workflowVersion:2};
  });
}

export function change(actor:CommunityActor,id:bigint,input?:unknown){
  const review=input===undefined?null:v.listingReviewBody.parse(input);
  const action=review?.decision??'CANCELLED';
  const write=action==='CANCELLED'?writeResourcePublication:transaction;
  return write(actor,async(tx,u)=>{
    if(action==='CANCELLED'){
      await tx.$queryRaw`SELECT id FROM donation_resources WHERE id=${id} FOR UPDATE`;
    }
    const r=await resource(tx,id);
    if(action==='CANCELLED'){
      owner(u.userId,r.donor_id);
      if(r.workflow_version===2)await requireRuntimeAidV2(tx);
      else await assertLegacyAidV1(tx,'RESOURCE',id);
      if(!['PENDING','AVAILABLE'].includes(r.status)||!r.quantity_reserved.isZero()||!r.quantity_delivered.isZero())
        throw new CommunityError('CONFLICT');
      // CHAT04_C0402A: never release approved allocations by cancelling the source.
      if(r.workflow_version===2&&r.status==='AVAILABLE'){
        const active=await tx.resource_requests.findFirst({
          where:{resource_id:id,status:{notIn:['PENDING','REJECTED','CANCELLED']}},select:{id:true}
        });
        const completedLine=await tx.resource_request_items.findFirst({
          where:{resource_id:id,quantity_completed:{gt:0}},select:{id:true}
        });
        if(active||completedLine)throw new CommunityError('CONFLICT');
        const pendingEntries=await tx.resource_requests.findMany({
          where:{resource_id:id,status:'PENDING'},
          select:{id:true,requester_id:true,message:true,
            resource_request_items:{select:{quantity_completed:true,quantity_requested:true}},
            aid_agreements:{select:{id:true}},resource_handovers:{select:{id:true},take:1}},
          orderBy:{id:'asc'},take:101
        });
        if(pendingEntries.length>100||pendingEntries.some(p=>
          p.requester_id===u.userId||!parseAidProfileV2(p.message)||p.aid_agreements!==null||
          p.resource_handovers.length!==0||!p.resource_request_items.length||
          p.resource_request_items.some(line=>!line.quantity_completed.isZero()||line.quantity_requested.lte(0))
        ))throw new CommunityError('CONFLICT');
        const now=new Date();
        for(const entry of pendingEntries){
          assertChanged((await tx.resource_requests.updateMany({
            where:{id:entry.id,resource_id:id,status:'PENDING'},
            data:{status:'REJECTED',updated_at:now}
          })).count);
          await record(tx,u.userId,id,'REQUEST_V2_REJECTED',entry.id);
          await recordAidNotice(tx,u.userId,entry.requester_id,'AID_V2_REJECTED');
        }
      }else if(await tx.resource_requests.findFirst({
        where:{resource_id:id,status:r.workflow_version===2?{notIn:['REJECTED','CANCELLED']}:{in:['PENDING','APPROVED']}},
        select:{id:true}
      }))throw new CommunityError('CONFLICT');
    }else{
      await assertLegacyAidV1(tx,'RESOURCE',id);
      await scopeReview(tx,u,r);
      if(r.status!=='PENDING'||review?.expectedUpdatedAt!==r.updated_at.toISOString())throw new CommunityError('CONFLICT');
      if(action==='APPROVED'&&!await tx.donation_resources.findFirst({where:{id,...visible(new Date()),status:'PENDING'},select:{id:true}}))
        throw new CommunityError('CONFLICT');
    }
    const next=action==='APPROVED'?'AVAILABLE':action;
    assertChanged((await tx.donation_resources.updateMany({where:{id,...personal,status:r.status,updated_at:r.updated_at},data:{status:next,updated_at:new Date()}})).count);
    await record(tx,u.userId,id,action);
    return {id:String(id),status:next};
  });
}
// FIX-PROD-03.2C.1
export function history(actor:CommunityActor,id:bigint,input:unknown){
  const q=v.filters.pick({limit:true,cursor:true}).parse(input),w=buildCommunityPageWindow(q);
  return readResource(actor,async(tx,u)=>{
    const r=await resource(tx,id);owner(u.userId,r.donor_id);
    const rows=await tx.resource_history.findMany({where:{resource_id:id,...(w.beforeId!==null&&{id:{lt:w.beforeId}})},
      select:{id:true,action:true,quantity_delta:true,created_at:true},orderBy:{id:'desc'},take:w.take});
    const page=finishCommunityPage(rows,q,x=>x.id);
    return {...page,items:page.items.map(x=>({id:String(x.id),action:x.action,quantityDelta:x.quantity_delta?.toFixed(3)??null,createdAt:x.created_at.toISOString()}))};
  });
}
export function register(actor:CommunityActor,id:bigint,input:unknown){
  return writeResourceRegistration(actor,async(tx,u)=>{
    await assertLegacyAidV1(tx,'RESOURCE',id);
    const whole=await isWholePackage(tx,'RESOURCE',id);
    if(whole)await tx.$queryRaw`SELECT id FROM donation_resources WHERE id=${id} FOR UPDATE`;
    if (
      process.env.NODE_ENV === "production" &&
      !whole
    ) {
      throw new CommunityError(
        "COMMUNITY_SERVICE_UNAVAILABLE"
      );
    }

    const r=await tx.donation_resources.findFirst({where:{id,...visible(new Date())},select:selection});
    if(!r)throw new CommunityError('NOT_FOUND');
    if (process.env.NODE_ENV === "production") {

      const blocked = await tx.user_blocks.findFirst({
        where: {
          OR: [
            {
              blocker_id: u.userId,
              blocked_id: r.donor_id
            },
            {
              blocker_id: r.donor_id,
              blocked_id: u.userId
            }
          ]
        },
        select: { id: true }
      });

      if (blocked) {
        throw new CommunityError("NOT_FOUND");
      }
    }

    if(r.donor_id===u.userId)throw new CommunityError('FORBIDDEN');
    const x=whole?(z.strictObject({}).parse(input),{quantity:r.quantity_total.toFixed(3),message:undefined}):v.registrationBody.parse(input);
    if(whole&&(!r.quantity_reserved.isZero()||!r.quantity_delivered.isZero()||await tx.resource_requests.findFirst({
      where:{resource_id:id,status:'APPROVED'},select:{id:true}})))throw new CommunityError('CONFLICT');
    qty(r,quantityToMillis(x.quantity));
    if(await tx.resource_requests.findFirst({where:{resource_id:id,requester_id:u.userId,status:{in:['PENDING','APPROVED']}},select:{id:true}}))throw new CommunityError('CONFLICT');
    const p=await tx.resource_requests.create({data:{resource_id:id,requester_id:u.userId,quantity:x.quantity,message:x.message},select:{id:true,status:true}});
    await record(tx,u.userId,id,'REQUEST_CREATE',p.id);
    await recordAidNotice(tx,u.userId,r.donor_id,'AID_RESOURCE_CREATED');
    return {id:String(p.id),status:p.status,wholePackage:whole};
  });
}
const requestSelect={id:true,resource_id:true,requester_id:true,quantity:true,status:true,message:true,created_at:true} as const;
type Registration=Prisma.resource_requestsGetPayload<{select:typeof requestSelect}>;
const registrationDto=(r:Registration,includeMessage:boolean,wholePackage:boolean,applicantDisplayName?:string,canContact=false)=>({id:String(r.id),resourceId:String(r.resource_id),
  quantity:r.quantity.toFixed(3),status:r.status,createdAt:r.created_at.toISOString(),wholePackage,...(includeMessage&&{message:r.message}),
  ...(applicantDisplayName&&{applicantDisplayName,applicantUserId:String(r.requester_id)}),...(canContact&&{canContact:true})});
export function registrations(actor:CommunityActor,input:unknown,id?:bigint,review=false){
  const q=v.registrationQuery.parse(input),w=buildCommunityPageWindow(q);
  return readResource(actor,async(tx,u)=>{
    const ownerListing=id===undefined?null:await resource(tx,id);
    if(ownerListing){

      owner(u.userId,ownerListing.donor_id);

      // QA-MA-005.9
      if(ownerListing.workflow_version===2){

        throw new CommunityError('NOT_FOUND');

      }

    }
    const scope=review?{donation_resources:{...personal,workflow_version:1,area_id:{in:await reviewerAreas(tx,u)},donor_id:{not:u.userId}}}:
      id===undefined?{requester_id:u.userId,donation_resources:personal}:{resource_id:id};
    const rows=await tx.resource_requests.findMany({where:{...scope,...(q.status&&{status:q.status}),
      ...(q.q?{id:BigInt(q.q)}:w.beforeId!==null?{id:{lt:w.beforeId}}:{})},select:{
        ...requestSelect,
        donation_resources:{
          select:{workflow_version:true,name:true}
        }
      },
      orderBy:{id:'desc'},take:w.take});
    const page=finishCommunityPage(rows,q,r=>r.id);
    const packages=await wholePackageIds(tx,'RESOURCE',page.items.map(r=>r.resource_id));
    const mayContact=u.principal.permissions.includes('message.use')&&!u.principal.user.roles.includes('ADMIN');
    const sourceActive=!!ownerListing&&['AVAILABLE','RESERVED','IN_PROGRESS','CLOSED'].includes(ownerListing.status);
    const candidates=ownerListing?page.items.map(r=>({applicantId:r.requester_id,status:r.status})):[];
    const names=await registrationApplicantNames(tx,u.userId,!u.principal.user.roles.includes('ADMIN'),sourceActive,candidates);
    const contactable=await registrationContactableIds(tx,u.userId,mayContact,sourceActive,candidates);
    const aidProgress = !review && mayContact
      ? await readActivityProgress(
          tx,"RESOURCE",
          page.items
            .filter(r=>r.donation_resources.workflow_version!==2)
            .map(r=>r.id),
          u.userId
        )
      : null;

    return {
      ...page,
      items:page.items.map(r=>

        r.donation_resources.workflow_version===2

         ?{
            id:String(r.id),
            resourceId:String(r.resource_id),
            name:r.donation_resources.name,
            status:r.status,
            createdAt:r.created_at.toISOString(),
            workflowVersion:2,
            wholePackage:false,
            aidProgress:null
          }

         :({
        ...registrationDto(
          r,!review,
          packages.has(r.resource_id),
          names.get(r.requester_id),
          contactable.has(r.requester_id)
        ),
        aidProgress:aidProgress?.get(r.id)??null
      }))
    };
  });
}
export function registrationDetail(actor:CommunityActor,id:bigint){
  return readResource(actor,async(tx,u)=>{
    const p=await tx.resource_requests.findUnique({where:{id},select:requestSelect});
    if(!p)throw new CommunityError('NOT_FOUND');
    const r=await resource(tx,p.resource_id);
    if(u.userId!==p.requester_id&&u.userId!==r.donor_id)
      throw new CommunityError('NOT_FOUND');

    if(r.workflow_version===2){

      if(u.principal.user.roles.includes('ADMIN')){

        throw new CommunityError('NOT_FOUND');

      }

      return {
        id:String(p.id),
        resourceId:String(p.resource_id),
        name:r.name,
        status:p.status,
        workflowVersion:2,
        wholePackage:false,
        aidProgress:null
      };

    }
    const mayContact=u.principal.permissions.includes('message.use')&&!u.principal.user.roles.includes('ADMIN');
    const sourceActive=u.userId===r.donor_id&&['AVAILABLE','RESERVED','IN_PROGRESS','CLOSED'].includes(r.status);
    const candidates=sourceActive?[{applicantId:p.requester_id,status:p.status}]:[];
    const names=await registrationApplicantNames(tx,u.userId,!u.principal.user.roles.includes('ADMIN'),sourceActive,candidates);
    const contactable=await registrationContactableIds(tx,u.userId,mayContact,sourceActive,candidates);
    const aidProgress = mayContact
      ? await readActivityProgress(
          tx,"RESOURCE",[id],u.userId
        )
      : null;

    return {...registrationDto(p,true,await isWholePackage(tx,'RESOURCE',p.resource_id),names.get(p.requester_id),contactable.has(p.requester_id)),
      aidProgress:aidProgress?.get(id)??null
    };
  });
}
export function decideRegistration(actor:CommunityActor,id:bigint,input?:unknown){
  const action=input===undefined?'CANCELLED':v.reviewBody.parse(input).decision;
  return writeResourceRegistration(actor,async(tx,u)=>{
    const p=await tx.resource_requests.findUnique({where:{id},select:requestSelect});
    if(!p)throw new CommunityError('NOT_FOUND');
    const whole=await isWholePackage(tx,'RESOURCE',p.resource_id);
    if(whole)await tx.$queryRaw`SELECT id FROM donation_resources WHERE id=${p.resource_id} FOR UPDATE`;
    if (
      process.env.NODE_ENV === "production" &&
      !whole
    ) {
      throw new CommunityError(
        "COMMUNITY_SERVICE_UNAVAILABLE"
      );
    }
    if (process.env.NODE_ENV === "production") {

      const current = await tx.resource_requests.findUnique({
        where: { id },
        select: {
          status: true,
          requester_id: true,
          resource_id: true,
          quantity: true
        }
      });

      if (
        !current ||
        current.status !== p.status ||
        current.requester_id !== p.requester_id ||
        current.resource_id !== p.resource_id ||
        !current.quantity.equals(p.quantity)
      ) {
        throw new CommunityError("CONFLICT");
      }
    }

    await assertLegacyAidV1(tx,'RESOURCE',p.resource_id);
    const r=await resource(tx,p.resource_id);
    if (
      process.env.NODE_ENV === "production" &&
      action === "APPROVED"
    ) {

      const blocked = await tx.user_blocks.findFirst({
        where: {
          OR: [
            {
              blocker_id: r.donor_id,
              blocked_id: p.requester_id
            },
            {
              blocker_id: p.requester_id,
              blocked_id: r.donor_id
            }
          ]
        },
        select: { id: true }
      });

      if (blocked) {
        throw new CommunityError("CONFLICT");
      }
    }

    owner(u.userId,action==='CANCELLED'?p.requester_id:r.donor_id);
    if(p.requester_id===r.donor_id)throw new CommunityError('CONFLICT');
    if(p.status!=='PENDING'&&!(action==='CANCELLED'&&p.status==='APPROVED'))throw new CommunityError('CONFLICT');
    const now=new Date();
    if(action==='APPROVED'){
      if(whole&&(!p.quantity.equals(r.quantity_total)||!r.quantity_reserved.isZero()||!r.quantity_delivered.isZero()||
       await tx.resource_requests.findFirst({where:{resource_id:r.id,status:'APPROVED'},select:{id:true}})))throw new CommunityError('CONFLICT');
      if(!await tx.donation_resources.findFirst({where:{id:r.id,...visible(now)},select:{id:true}})||
          !await tx.users.findFirst({where:{id:p.requester_id,status:'ACTIVE',deleted_at:null,email_verified_at:{not:null}},select:{id:true}}))
        throw new CommunityError('CONFLICT');
    }
    const release=action==='CANCELLED'&&p.status==='APPROVED';
        if (release) {
      await onAidRegistrationWithdrawn(
        tx,
        "RESOURCE",
        id,
        u.userId,
      );
    }
if(release&&await tx.resource_handovers.findFirst({where:{resource_request_id:id},select:{id:true}}))throw new CommunityError('CONFLICT');
    const withdrawal = release
      ? await prepareAidWithdrawal(
          tx,
          "RESOURCE",
          p.id,
          r.id,
          u.userId
        )
      : null;

    const releaseAmount = release
      ? resourceReleaseQuantity(
          withdrawal,
          p.quantity.toFixed(3)
        )
      : p.quantity.toFixed(3);

    const delta=quantityToMillis(
      releaseAmount
    )*(release?-1n:1n);
    const affects=release||action==='APPROVED';
    if(affects){
      const next=qty(r,delta);
      assertChanged((await tx.donation_resources.updateMany({where:{id:r.id,...personal,status:r.status,quantity_total:r.quantity_total,
        quantity_reserved:r.quantity_reserved,quantity_delivered:r.quantity_delivered},data:{quantity_reserved:next.reserved,updated_at:now}})).count);
    }
    assertChanged((await tx.resource_requests.updateMany({where:{id,status:p.status},data:{status:action,updated_at:now}})).count);
    if(whole&&action==='APPROVED'){
      const others=await tx.resource_requests.findMany({where:{resource_id:r.id,id:{not:id},status:'PENDING'},select:{id:true,requester_id:true}});
      for(const other of others){
        assertChanged((await tx.resource_requests.updateMany({where:{id:other.id,status:'PENDING'},data:{status:'REJECTED',updated_at:now}})).count);
        await record(tx,u.userId,r.id,'REQUEST_REJECTED',other.id);
        await recordAidNotice(tx,u.userId,other.requester_id,'AID_REJECTED');
      }
    }
    await record(tx,u.userId,r.id,'REQUEST_'+action,id,affects?(release?'-':'')+releaseAmount:undefined);
    await recordAidNotice(tx,u.userId,action==='CANCELLED'?r.donor_id:p.requester_id,`AID_${action}`);
    return {id:String(id),status:action};
  });
}

export function linkImage(actor:CommunityActor,id:bigint,input:unknown) {
  const mediaId=BigInt(v.mediaBody.parse(input).mediaId);
  return transaction(actor,async(tx,u)=>{
    await assertLegacyAidV1(tx,'RESOURCE',id);
    const r=await resource(tx,id); owner(u.userId,r.donor_id);
    if(r.status!=='PENDING')throw new CommunityError('CONFLICT');
    if(!await tx.media_files.findFirst({where:{id:mediaId,uploaded_by:u.userId,status:'APPROVED',visibility:'PRIVATE',
      deleted_at:null,storage_provider:'LOCAL',storage_key:{startsWith:'media/community/post/'},
      mime_type:{in:['image/jpeg','image/png']}},select:{id:true}}))throw new CommunityError('NOT_FOUND');
    const exists=await tx.resource_images.findFirst({where:{resource_id:id,media_id:mediaId},select:{id:true}});
    if(!exists){
      if(await tx.resource_images.count({where:{resource_id:id}})>=20)throw new CommunityError('CONFLICT');
      await tx.resource_images.create({data:{resource_id:id,media_id:mediaId},select:{id:true}});
      await record(tx,u.userId,id,'IMAGE_LINK');
    }
    return {id:String(mediaId)};
  });
}

/**
 * MA08.3
 * Resolve the current user's active resource request.
 */
export function myActiveRegistration(
 actor:CommunityActor,
 resourceId:bigint
){
 return readResource(actor,async(tx,user)=>{

  if(user.principal.user.roles.includes('ADMIN')){
   throw new CommunityError('FORBIDDEN');
  }

  const registration=
   await tx.resource_requests.findFirst({
    where:{
     resource_id:resourceId,
     requester_id:user.userId,
     donation_resources:personal,
     status:{
      in:['PENDING','APPROVED']
     }
    },
    orderBy:{id:'desc'},
    select:{id:true}
   });

  return {
   registrationId:registration
    ?String(registration.id)
    :null
  };

 });
}
