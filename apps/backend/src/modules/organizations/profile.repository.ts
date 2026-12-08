import { getPrismaClient } from '../../config/prisma.js';
import { CommunityError } from '../../errors/community.error.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { requireCommunityActionIdentity, requireCommunityActionSession } from '../community/community-action-session.repository.js';
import type { CommunityActor } from '../community/community.types.js';
import { mapInteractionDatabaseError } from '../interactions/interaction-error.policy.js';
import type { PrincipalFacts } from './foundation.types.js';

type Identity = ReturnType<typeof requireCommunityActionIdentity>;
export const selection = { id: true, created_by: true, name: true, description: true,
  area_id: true, status: true, created_at: true, updated_at: true } as const;
export type OrganizationRow = Prisma.organizationsGetPayload<{select: typeof selection}>;
export async function profileTransaction<T>(
  actor: CommunityActor,
  run: (
    tx: Prisma.TransactionClient,
    principal: PrincipalFacts
  ) => Promise<T>
): Promise<T> {

  // PROD-02.8A
  const production = process.env.NODE_ENV === "production";

  function requireEnabled() {
    if (
      production &&
      process.env.PROD_ORGANIZATION_TRANSACTION_ENABLED !== "true"
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }
  }

  requireEnabled();

  try {

    return await getPrismaClient().$transaction(
      async tx => {

        const fresh = await requireCommunityActionSession(
          tx,
          actor
        );

        const u: Identity =
          requireCommunityActionIdentity(fresh);

        const row = await tx.users.findFirst({
          where: {
            id: u.userId,
            status: "ACTIVE",
            deleted_at: null,
            email_verified_at: { not: null },
          },
          select: { id: true },
        });

        if (!row) {
          throw new CommunityError("FORBIDDEN");
        }

        const principal: PrincipalFacts = {
          userId: u.userId,
          active: true,
          emailVerified: true,
          roles: u.principal.user.roles,
          permissions: u.principal.permissions,
          mfaVerified: Boolean(u.principal.mfaVerifiedAt),
        };

        const result = await run(tx, principal);

        if (production) {

          requireEnabled();

          const finalActor =
            await requireCommunityActionSession(tx, fresh);

          const finalIdentity =
            requireCommunityActionIdentity(finalActor);

          if (finalIdentity.userId !== u.userId) {
            throw new CommunityError("FORBIDDEN");
          }
        }

        return result;

      },
      {
        isolationLevel: production
          ? "ReadCommitted"
          : "Serializable",
      }
    );

  } catch (error) {

    throw mapInteractionDatabaseError(error);
  }
}
export async function lockOrganization(tx: Prisma.TransactionClient, id: bigint) {
  const locked = await tx.$queryRaw<{id:bigint}[]>`SELECT id FROM organizations WHERE id=${id} FOR UPDATE`;
  if (locked.length !== 1) throw new CommunityError('NOT_FOUND');
  const row = await tx.organizations.findUnique({where:{id},select:selection});
  if (!row) throw new CommunityError('NOT_FOUND');
  return row;
}
export async function ownerMember(tx: Prisma.TransactionClient, id: bigint, userId: bigint) {
  const row = await tx.organization_members.findFirst({where:{organization_id:id,user_id:userId,status:'ACTIVE',member_role:'OWNER'},
    select:{organization_id:true,user_id:true,status:true,member_role:true}});
  if (!row) throw new CommunityError('NOT_FOUND');
  return {organizationId:row.organization_id,userId:row.user_id,status:row.status,memberRole:row.member_role};
}
export async function assertArea(tx: Prisma.TransactionClient,id:bigint) {
  if (!await tx.administrative_areas.findFirst({where:{id,is_active:true},select:{id:true}})) throw new CommunityError('NOT_FOUND');
}
export function assertOne(count:number) { if(count!==1) throw new CommunityError('CONFLICT'); }
export async function auditProfile(tx:Prisma.TransactionClient,actor:bigint,id:bigint,action:'CREATE'|'EDIT') {
  assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action) VALUES (${actor},'ORGANIZATION',${id},${'ORGANIZATION_'+action})`);
}
