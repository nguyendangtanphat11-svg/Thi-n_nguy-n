import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import type {Prisma} from '../../generated/prisma/client.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import {organizationPageSchema} from './foundation.validator.js';
import type {MembershipFacts} from './foundation.types.js';
import {profileTransaction,lockOrganization,assertOne} from './profile.repository.js';
import {latestVerification} from './verification.repository.js';
import {canManageMembers,memberTransition,canLeaveMembership} from './membership.policy.js';
import {memberDecisionSchema} from './membership.validator.js';
const select={id:true,organization_id:true,user_id:true,member_role:true,status:true,created_at:true} as const;
type Row=Prisma.organization_membersGetPayload<{select:typeof select}>;
const facts=(m:Row):MembershipFacts=>({organizationId:m.organization_id,userId:m.user_id,memberRole:m.member_role,status:m.status});
const dto=(m:Row)=>({membershipId:String(m.id),memberRole:m.member_role,status:m.status,createdAt:m.created_at.toISOString()});
async function context(tx:Prisma.TransactionClient,id:bigint,userId:bigint){
 const row=await lockOrganization(tx,id);
 const m=await tx.organization_members.findFirst({where:{organization_id:id,user_id:userId},select});
 if(!m)throw new CommunityError('NOT_FOUND');
 const v=await latestVerification(tx,id);
 const area=row.area_id===null?null:await tx.administrative_areas.findFirst({where:{id:row.area_id,is_active:true},select:{id:true}});
 return {o:{id:row.id,createdBy:row.created_by,status:row.status},m,v:v&&area?{status:v.status,reviewedAt:v.reviewed_at,expiresAt:v.expires_at}:null};
}
async function audit(tx:Prisma.TransactionClient,actorId:bigint,orgId:bigint,memberId:bigint,action:string){
 const details=JSON.stringify({membershipId:String(memberId)});
 assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details) VALUES (${actorId},'ORGANIZATION',${orgId},${'ORGANIZATION_MEMBER_'+action},${details})`);
}
// Private management list only; no public member directory or personal contacts.
export function listManagedMembers(actor:CommunityActor,id:bigint,input:unknown){
 const q=organizationPageSchema.parse(input),w=buildCommunityPageWindow(q);
 return profileTransaction(actor,async(tx,p)=>{
 const {o,m,v}=await context(tx,id,p.userId);
 if(!canManageMembers(p,o,facts(m),v,new Date()))throw new CommunityError('FORBIDDEN');
 const rows=await tx.organization_members.findMany({where:{organization_id:id,status:{in:['ACTIVE','PENDING']},...(w.beforeId!==null&&{id:{lt:w.beforeId}})},select,orderBy:{id:'desc'},take:w.take});
 // ORG-UI.04.1 - Privacy-safe member identity

 const page=finishCommunityPage(rows,q,r=>r.id);

 const profiles=
   p.permissions.includes('profile.read')&&page.items.length

     ?await tx.user_profiles.findMany({

       where:{

         user_id:{
           in:page.items.map(row=>row.user_id)
         },

         profile_visibility:'PUBLIC',

         users:{

           status:'ACTIVE',

           deleted_at:null,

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

         }

       },

       select:{

         user_id:true,

         display_name:true

       }

     })

     :[];

 const identities=new Map(

   profiles.map(profile=>[

     profile.user_id,

     {

       userId:String(profile.user_id),

       displayName:profile.display_name

     }

   ])

 );

 return {

   ...page,

   items:page.items.map(row=>({

     ...dto(row),

     identity:

       identities.get(row.user_id)??null

   }))

 };

 });
}
export function decideMember(actor:CommunityActor,id:bigint,memberId:bigint,input:unknown){
 const x=memberDecisionSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
 const {o,m,v}=await context(tx,id,p.userId);
 if(!canManageMembers(p,o,facts(m),v,new Date()))throw new CommunityError('FORBIDDEN');
 const target=await tx.organization_members.findFirst({where:{id:memberId,organization_id:id},select});
 if(!target)throw new CommunityError('NOT_FOUND');
 const next=memberTransition(p,o,facts(m),v,facts(target),x.action,new Date());
 if(!next)throw new CommunityError('FORBIDDEN');
 if(target.status!==x.expectedStatus||target.member_role!==x.expectedRole)throw new CommunityError('CONFLICT');
 if(x.action==='APPROVE'||x.action==='PROMOTE'){
 const active=await tx.users.findFirst({where:{id:target.user_id,status:'ACTIVE',deleted_at:null,email_verified_at:{not:null}},select:{id:true}});
 if(!active)throw new CommunityError('FORBIDDEN');
 }
 assertOne(await tx.$executeRaw`UPDATE organization_members SET status=${next.status},member_role=${next.memberRole} WHERE id=${memberId} AND organization_id=${id} AND status=${target.status} AND member_role=${target.member_role}`);
 await audit(tx,p.userId,id,memberId,x.action);
 return {...dto(target),status:next.status,memberRole:next.memberRole};
 });
}
export function leaveOrganization(actor:CommunityActor,id:bigint){
 return profileTransaction(actor,async(tx,p)=>{
 const {o,m}=await context(tx,id,p.userId);
 if(!canLeaveMembership(p,o,facts(m)))throw new CommunityError('FORBIDDEN');
 assertOne(await tx.$executeRaw`UPDATE organization_members SET status='LEFT',member_role='MEMBER' WHERE id=${m.id} AND organization_id=${id} AND user_id=${p.userId} AND status=${m.status} AND member_role=${m.member_role}`);
 await audit(tx,p.userId,id,m.id,'LEAVE');return {...dto(m),status:'LEFT',memberRole:'MEMBER'};
 });
}
// Intentionally unmounted. Enrollment, identity projection and supervision are separate tasks.
