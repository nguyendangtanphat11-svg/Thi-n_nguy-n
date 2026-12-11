import {
  organizationBrandingCapabilities,
  organizationEvidenceDevelopmentEnabled as orgPresentationDevelopmentEnabled,
} from './organization-http.config.js';
import {z} from 'zod';
import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import {CommunityError} from '../../errors/community.error.js';
import {
  profileTransaction,
  lockOrganization,
  ownerMember,
  assertOne,
  assertArea,
  auditProfile,
} from './profile.repository.js';
import type {PrincipalFacts} from './foundation.types.js';
import {canEditDraft} from './profile.policy.js';
import {organizationIdSchema} from './foundation.validator.js';
import {createMediaReadRepository} from '../media/media.repository.js';
import {requireMediaUploadEnabled} from '../media/media-write.config.js';
import {sameMediaAccessSnapshot} from '../media/media-access.policy.js';
import {readVerifiedCommunityBytes} from '../media/media-storage.service.js';

export const brandingSlotSchema=z.enum(['logo','cover']);
type Slot=z.infer<typeof brandingSlotSchema>;

const patchSchema=z.strictObject({
  mediaId:organizationIdSchema.nullable(),
  expectedUpdatedAt:z.iso.datetime({precision:3}),
});

const purpose=(slot:Slot):'AVATAR'|'COVER'=>
  slot==='logo'?'AVATAR':'COVER';

function unavailable():never{
  throw new CommunityError('MEDIA_UNAVAILABLE');
}

function requireProductionBranding(mode:'read'|'write'):void{
  if(process.env.NODE_ENV==='production'&&!organizationBrandingCapabilities()[mode]){
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }
}

async function draftContext(
  tx:Prisma.TransactionClient,
  p:PrincipalFacts,
  organizationId:bigint
){
  const org=await lockOrganization(tx,organizationId);
  const member=await ownerMember(tx,organizationId,p.userId);

  const latestVerification =
    await tx.organization_verifications.findFirst({
      where:{organization_id:organizationId},
      orderBy:{id:'desc'},
      select:{
        status:true,
        review_note:true,
        reviewed_at:true,
        expires_at:true
      }
    });

  const localTest =
    // ORG-008.6
    orgPresentationDevelopmentEnabled(process.env) &&
    org.status==='APPROVED' &&
    org.created_by===p.userId &&
    p.permissions.includes('verification.submit') &&
    latestVerification?.status==='APPROVED' &&
    latestVerification.review_note==='LOCAL_DEVELOPMENT_TEST' &&
    latestVerification.reviewed_at!==null &&
    latestVerification.reviewed_at.getTime()<=Date.now() &&
    latestVerification.expires_at!==null &&
    latestVerification.expires_at.getTime()>Date.now();

  if(!localTest&&!canEditDraft(p,{
    id:org.id,
    createdBy:org.created_by,
    status:org.status,
  },member,Boolean(latestVerification),latestVerification?.status??null)){
    throw new CommunityError('FORBIDDEN');
  }

  if(org.area_id===null){
    throw new CommunityError('CONFLICT');
  }

  await assertArea(tx,org.area_id);

  const links=await tx.organizations.findUnique({
    where:{id:organizationId},
    select:{logo_id:true,cover_id:true},
  });

  if(!links)throw new CommunityError('NOT_FOUND');

  return {org,links,localTest};
}

const linkedId=(
  links:{logo_id:bigint|null;cover_id:bigint|null},
  slot:Slot
)=>slot==='logo'?links.logo_id:links.cover_id;

export async function updateOrganizationBranding(
  actor:CommunityActor,
  organizationId:bigint,
  slot:Slot,
  input:unknown
){
  requireProductionBranding('write');
  requireMediaUploadEnabled();

  const x=patchSchema.parse(input);
  const mediaId=x.mediaId===null?null:BigInt(x.mediaId);

  const before=await profileTransaction(actor,async(tx,p)=>{
    const context=await draftContext(tx,p,organizationId);

    if(context.org.updated_at.toISOString()!==x.expectedUpdatedAt){
      throw new CommunityError('CONFLICT');
    }

    const old=linkedId(context.links,slot);

    if(mediaId!==null&&mediaId===old){
      throw new CommunityError('CONFLICT');
    }

    const candidate=mediaId===null?null:
      await createMediaReadRepository(tx)
        .findOwnedUnattachedCandidate(mediaId,p.userId,purpose(slot));

    if(mediaId!==null&&!candidate)return unavailable();

    return {candidate,context,userId:p.userId};
  });

  // Verify canonical storage outside DB transaction.
  if(before.candidate){
    await readVerifiedCommunityBytes(before.candidate);
  }

  return profileTransaction(actor,async(tx,p)=>{
    requireProductionBranding('write');
    requireMediaUploadEnabled();

    const context=await draftContext(tx,p,organizationId);

    if(
      p.userId!==before.userId||
      context.org.updated_at.toISOString()!==x.expectedUpdatedAt||
      context.links.logo_id!==before.context.links.logo_id||
      context.links.cover_id!==before.context.links.cover_id
    ){
      throw new CommunityError('CONFLICT');
    }

    const repo=createMediaReadRepository(tx);

    if(mediaId!==null){
      const fresh=await repo.findOwnedUnattachedCandidate(
        mediaId,p.userId,purpose(slot)
      );

      if(!fresh||!before.candidate||
        !sameMediaAccessSnapshot(before.candidate,fresh)){
        return unavailable();
      }
    }

    const nextDate=new Date(Math.max(
      Date.now(),
      context.org.updated_at.getTime()+1
    ));

    const changed=await tx.organizations.updateMany({
      where:{
        id:organizationId,
        status:context.org.status,
        updated_at:context.org.updated_at,
        logo_id:context.links.logo_id,
        cover_id:context.links.cover_id,
      },
      data:{
        ...(slot==='logo'
          ?{logo_id:mediaId}
          :{cover_id:mediaId}),
        updated_at:nextDate,
      },
    });

    assertOne(changed.count);

    if(mediaId!==null){
      const linked=await repo.findOrganizationBrandingCandidate(
        mediaId,organizationId,purpose(slot)
      );

      if(!linked||!before.candidate||
        !sameMediaAccessSnapshot(before.candidate,linked)){
        return unavailable();
      }
    }

        // Direct publish of explicitly selected test branding.
    // Never apply to evidence, messages or unrelated media.
    if(mediaId!==null&&context.localTest){
      assertOne(await tx.media_files.updateMany({
        where:{
          id:mediaId,
          uploaded_by:p.userId,
          status:'PENDING',
          visibility:'PRIVATE',
          deleted_at:null
        },
        data:{
          status:'APPROVED',
          visibility:'PUBLIC'
        }
      }).then(result=>result.count));

      const published=await repo.findOrganizationBrandingCandidate(
        mediaId,organizationId,purpose(slot),'public'
      );

      if(!published)return unavailable();
    }
    await auditProfile(tx,p.userId,organizationId,'EDIT');

    return {
      mediaId:mediaId?.toString()??null,
      updatedAt:nextDate.toISOString(),
    };
  });
}

async function load(
  actor:CommunityActor,
  organizationId:bigint,
  slot:Slot
){
  requireProductionBranding('read');
  return profileTransaction(actor,async(tx,p)=>{
    const context=await draftContext(tx,p,organizationId);
    const mediaId=linkedId(context.links,slot);

    if(mediaId===null)return null;

    const repo=createMediaReadRepository(tx);

    const production=process.env.NODE_ENV==='production';
    const candidate=
      await repo.findOrganizationBrandingCandidate(
        mediaId,organizationId,purpose(slot),'private'
      ) ??
      (production?null:await repo.findOrganizationBrandingCandidate(
        mediaId,organizationId,purpose(slot),'public'
      ));

    if(!candidate||(production&&candidate.facts.uploader.id!==p.userId)){
      return unavailable();
    }

    return candidate;
  });
}

export async function readOrganizationBranding(
  actor:CommunityActor,
  organizationId:bigint,
  slot:Slot
){
  const before=await load(actor,organizationId,slot);

  if(!before)return {mediaId:null};

  const bytes=await readVerifiedCommunityBytes(before);

  const after=await load(actor,organizationId,slot);

  if(!after||!sameMediaAccessSnapshot(before,after)){
    return unavailable();
  }

  return {
    mediaId:String(after.facts.id),
    mimeType:after.metadata.mime_type,
    imageBase64:bytes.toString('base64'),
  };
}
