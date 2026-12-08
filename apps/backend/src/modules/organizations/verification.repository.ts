import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import { assertOne } from './profile.repository.js';

export const verificationSelection = {id:true, organization_id:true, status:true, reviewed_at:true,
  expires_at:true, created_at:true, review_note:true} as const;
export type VerificationRow = Prisma.organization_verificationsGetPayload<{select:typeof verificationSelection}>;
export async function latestVerification(tx:Prisma.TransactionClient, id:bigint) {
  return tx.organization_verifications.findFirst({where:{organization_id:id},orderBy:{id:'desc'},select:verificationSelection});
}
export async function insertVerification(tx:Prisma.TransactionClient,id:bigint) {
  assertOne(await tx.$executeRaw`INSERT INTO organization_verifications (organization_id,status) VALUES (${id},'PENDING')`);
  const ids=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
  const key=ids[0]?.id;
  if(!key || !/^[1-9][0-9]*$/.test(key)) throw new CommunityError('CONFLICT');
  return BigInt(key);
}
export async function auditVerification(tx:Prisma.TransactionClient,actor:bigint,org:bigint,verification:bigint,action:'SUBMIT'|'REJECT') {
  const details=JSON.stringify({verificationId:String(verification)});
  assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details)
    VALUES (${actor},'ORGANIZATION',${org},${'ORGANIZATION_VERIFICATION_'+action},${details})`);
}
export async function touchOrganization(
 tx:Prisma.TransactionClient,
 id:bigint,
 version:Date,
 status:'PENDING'|'REJECTED',
 expectedStatus:'PENDING'|'REJECTED'='PENDING'
) {
  assertOne(await tx.$executeRaw`UPDATE organizations SET status=${status},
    updated_at=GREATEST(CURRENT_TIMESTAMP(3),updated_at+INTERVAL 1000 MICROSECOND)
    WHERE id=${id} AND status=${expectedStatus} AND updated_at=${version}`);
}
