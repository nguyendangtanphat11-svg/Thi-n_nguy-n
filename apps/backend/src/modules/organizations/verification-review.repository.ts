import type { Prisma } from '../../generated/prisma/client.js';

export async function pendingReviewIds(tx:Prisma.TransactionClient, reviewerId:bigint,
  beforeId:bigint|null, limit:number) {
  // A stale historical PENDING row must not appear in the review queue.
  // No member of the organization (including former members) can review it.
  return tx.$queryRaw<{id:bigint}[]>`
    SELECT v.id FROM organization_verifications v
    JOIN organizations o ON o.id=v.organization_id
    WHERE v.status='PENDING' AND o.status='PENDING'
      AND o.created_by <> ${reviewerId}
      AND (${beforeId} IS NULL OR v.id < ${beforeId})
      AND NOT EXISTS (
        SELECT 1 FROM organization_verifications newer
        WHERE newer.organization_id=v.organization_id AND newer.id>v.id
      )
      AND NOT EXISTS (
        SELECT 1 FROM organization_members m
        WHERE m.organization_id=o.id AND m.user_id=${reviewerId}
      )
    ORDER BY v.id DESC LIMIT ${limit+1}`;
}
export const reviewQueueSelection = {id:true,organization_id:true,created_at:true,status:true,
  organizations:{select:{id:true,name:true,area_id:true,status:true,updated_at:true}}} as const;
export const evidenceLinkSelection = {id:true,organization_verification_id:true,
  campaign_verification_id:true,verification_id:true,document_type:true,created_at:true} as const;
export function listEvidenceLinks(tx:Prisma.TransactionClient, verificationId:bigint) {
  return tx.verification_documents.findMany({where:{organization_verification_id:verificationId},
    select:evidenceLinkSelection,orderBy:{id:'desc'},take:21});
}
