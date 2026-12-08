import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import {CommunityError} from '../../errors/community.error.js';
import {profileTransaction,lockOrganization} from './profile.repository.js';
import {isCurrentVerification} from './foundation.policy.js';

async function visible(
  tx:Prisma.TransactionClient,
  id:bigint
){
  const org=await lockOrganization(tx,id);

  if(org.status!=='APPROVED'||org.area_id===null){
    return false;
  }

  const area=await tx.administrative_areas.findFirst({
    where:{
      id:org.area_id,
      is_active:true
    },
    select:{id:true}
  });

  if(!area)return false;

  const v=await tx.organization_verifications.findFirst({
    where:{organization_id:id},
    orderBy:{id:'desc'},
    select:{
      status:true,
      reviewed_at:true,
      expires_at:true,
      review_note:true
    }
  });

  if(!v)return false;

  if(
    v.review_note==='LOCAL_DEVELOPMENT_TEST'&&
    process.env.NODE_ENV!=='development'
  ){
    return false;
  }

  return isCurrentVerification({
    status:v.status,
    reviewedAt:v.reviewed_at,
    expiresAt:v.expires_at
  },new Date());
}

async function hasFollow(
  tx:Prisma.TransactionClient,
  orgId:bigint,
  userId:bigint
){
  const rows=await tx.$queryRaw<{found:number}[]>`
    SELECT 1 AS found
    FROM organization_followers
    WHERE organization_id=${orgId}
      AND user_id=${userId}
    LIMIT 1
  `;

  return rows.length>0;
}

async function status(
  tx:Prisma.TransactionClient,
  orgId:bigint,
  userId:bigint
){
  const rows=await tx.$queryRaw<{total:bigint}[]>`
    SELECT COUNT(*) AS total
    FROM organization_followers f
    INNER JOIN users u ON u.id=f.user_id
    WHERE f.organization_id=${orgId}
      AND u.status='ACTIVE'
      AND u.deleted_at IS NULL
  `;

  const followerCount=Number(rows[0]?.total??0);

  if(!Number.isSafeInteger(followerCount)||followerCount<0){
    throw new CommunityError('CONFLICT');
  }

  return {
    organizationId:String(orgId),
    following:await hasFollow(tx,orgId,userId),
    followerCount
  };
}

export function readFollowStatus(
  actor:CommunityActor,
  orgId:bigint
){
  return profileTransaction(actor,async(tx,p)=>{
    if(!await visible(tx,orgId)){
      throw new CommunityError('NOT_FOUND');
    }

    return status(tx,orgId,p.userId);
  });
}

export function followOrganization(
  actor:CommunityActor,
  orgId:bigint
){
  return profileTransaction(actor,async(tx,p)=>{
    if(!await visible(tx,orgId)){
      throw new CommunityError('NOT_FOUND');
    }

    // Organization lock and composite PK prevent duplicate follows.
    if(!await hasFollow(tx,orgId,p.userId)){
      await tx.$executeRaw`
        INSERT INTO organization_followers (
          organization_id,
          user_id,
          created_at
        )
        VALUES (
          ${orgId},
          ${p.userId},
          UTC_TIMESTAMP(3)
        )
      `;
    }

    return status(tx,orgId,p.userId);
  });
}

export function unfollowOrganization(
  actor:CommunityActor,
  orgId:bigint
){
  return profileTransaction(actor,async(tx,p)=>{
    const available=await visible(tx,orgId);

    await tx.$executeRaw`
      DELETE FROM organization_followers
      WHERE organization_id=${orgId}
        AND user_id=${p.userId}
    `;

    // Unfollow remains possible if an organization becomes unavailable.
    if(!available){
      return {
        organizationId:String(orgId),
        following:false,
        followerCount:null
      };
    }

    return status(tx,orgId,p.userId);
  });
}