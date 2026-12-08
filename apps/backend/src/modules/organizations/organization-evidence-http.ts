import { z } from 'zod';
import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { organizationEvidenceEnabled, organizationTestApprovalEnabled, organizationDevelopmentApprovalEnabled } from './organization-http.config.js';
import { organizationIdSchema } from './foundation.validator.js';
import { evidenceBytes } from './private-evidence.policy.js';
import { attachPrivateEvidence, inspectPrivateEvidence, approveAfterInspection } from './private-evidence.service.js';

// Separate opt-in; test environment only. Do not expose files or approval here.
export function organizationEvidenceHttpEnabled(env: Record<string,string|undefined>): boolean {
  return organizationEvidenceEnabled(env,'submission');
}
const schema=z.strictObject({
  verificationId:organizationIdSchema,
  expectedUpdatedAt:z.iso.datetime({precision:3}),
  documentType:z.enum([
    'PUBLIC_CHARTER',
    'PUBLIC_ACTIVITY_REPORT',
    'ORGANIZATION_REGISTRATION'
  ]).refine(
    value =>
      value !== 'ORGANIZATION_REGISTRATION' ||
      process.env.NODE_ENV === 'production'
  ),
  content:z.string().min(1).max(16384),
  publicInstitutionalMaterial:z.literal(true),
});
export async function submitOrganizationEvidence(actor:CommunityActor,organizationId:bigint,input:unknown){
  if(!organizationEvidenceHttpEnabled(process.env))throw new CommunityError('FORBIDDEN');
  const value=schema.parse(input);
  try{evidenceBytes(value.content);}catch{throw new CommunityError('INVALID_REQUEST_BODY');}
  // Existing service checks active owner, area, pending verification, revision, limit, and audits.
  const result=await attachPrivateEvidence(actor,organizationId,value);
  return {organizationId:String(organizationId),verificationId:value.verificationId,documentId:result.documentId,expectedUpdatedAt:result.expectedUpdatedAt};
}

// Inspection records an audit event, so use authenticated JSON POST, not a cacheable GET.
export function organizationEvidenceInspectionEnabled(env: Record<string,string|undefined>): boolean {
  return organizationEvidenceEnabled(env,'inspection');
}
const inspectionSchema=z.strictObject({expectedUpdatedAt:z.iso.datetime({precision:3})});
export async function inspectOrganizationEvidence(actor:CommunityActor,organizationId:bigint,verificationId:bigint,input:unknown){
  if(!organizationEvidenceInspectionEnabled(process.env))throw new CommunityError('FORBIDDEN');
  const value=inspectionSchema.parse(input);
  const result=await inspectPrivateEvidence(actor,organizationId,verificationId,value.expectedUpdatedAt);
  return {organizationId:String(organizationId),verificationId:String(verificationId),expectedUpdatedAt:result.expectedUpdatedAt,digest:result.digest,
    items:result.items.map(item=>({id:item.id,documentType:item.documentType,content:item.content,digest:item.digest}))};
}

// The general approval policy stays locked. This endpoint is limited to synthetic test DB data.
export async function approveOrganizationTestEvidence(actor:CommunityActor,organizationId:bigint,input:unknown){
  if(!organizationTestApprovalEnabled(process.env))throw new CommunityError('FORBIDDEN');
  const result=await approveAfterInspection(actor,organizationId,input);
  return {organizationId:String(organizationId),verificationId:result.verificationId,status:result.status,expiresAt:result.expiresAt};
}


// ORG-008.4A

export async function approveOrganizationDevelopment(
 actor:CommunityActor,
 organizationId:bigint,
 input:unknown
){

 if(!organizationDevelopmentApprovalEnabled(process.env)){
  throw new CommunityError('FORBIDDEN');
 }

 const result=await approveAfterInspection(
  actor,
  organizationId,
  input,
  'development'
 );

 return {

  organizationId:String(organizationId),

  verificationId:result.verificationId,

  status:result.status,

  expiresAt:result.expiresAt

 };

}


export async function approveOrganizationProduction(
  actor: CommunityActor,
  organizationId: bigint,
  input: unknown
) {

  const result = await approveAfterInspection(
    actor,
    organizationId,
    input,
    "production"
  );

  return {
    organizationId: String(organizationId),
    ...result,
  };
}
