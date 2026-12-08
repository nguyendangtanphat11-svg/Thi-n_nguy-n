import { z } from 'zod';
import { getPrismaClient } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { CommunityActor } from '../community/community.types.js';
import { communityIdSchema } from '../community/community.validator.js';
import { requireCommunityActionSession } from '../community/community-action-session.repository.js';
import { assertRoleManagementAccess } from '../roles/roles.service.js';
import { CommunityError } from '../../errors/community.error.js';
import { mapInteractionDatabaseError } from '../interactions/interaction-error.policy.js';

const querySchema = z.strictObject({
  role: z.enum(['USER','VOLUNTEER','SPONSOR','ADMIN','COORDINATOR']).optional(),
  status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'LOCKED']).optional(),
  q: z.string().trim().min(1).max(100).regex(/^[^\u0000-\u001f\u007f]+$/u).optional(),
  cursor: communityIdSchema.optional(),
  limit: z.string().regex(/^(?:[1-9]|[12][0-9]|30)$/).transform(Number).optional(),
});

// PROD-02.12B.1A
function requireProductionAdminUserRead(): void {

  if (
    process.env.NODE_ENV === "production" &&
    process.env.PROD_ADMIN_USER_READ_ENABLED !== "true"
  ) {

    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}

export async function listAdminUsers(actor: CommunityActor, input: unknown) {
  const query = querySchema.parse(input);
  const limit = query.limit ?? 20;
  requireProductionAdminUserRead();

  try {
    return await getPrismaClient().$transaction(async tx => {
      const fresh = await requireCommunityActionSession(tx, actor);
      assertRoleManagementAccess(fresh.principal);

      if (
        process.env.NODE_ENV === "production" &&
        !fresh.principal.user.roles.includes("ADMIN")
      ) {

        throw new CommunityError("FORBIDDEN");
      }
      if (!fresh.principal.mfaVerifiedAt) throw new CommunityError('FORBIDDEN');
      const canReadIdentity = fresh.principal.permissions.includes('community.moderate');
      const filters: Prisma.usersWhereInput[] = [{ deleted_at: null }];
      if (query.role) filters.push({ user_roles_user_roles_user_idTousers: { some: { roles: { code: query.role, is_active: true } } } });
      if (query.status) filters.push({ status: query.status });
      if (query.cursor) filters.push({ id: { lt: BigInt(query.cursor) } });
      if (query.q) {
        const id = communityIdSchema.safeParse(query.q);
        // Identity search is restricted to administrators with both existing permissions.
        const name = query.q.replace(/[\\%_]/g, c => '\\' + c);
        const byName: Prisma.usersWhereInput = { user_profiles: { is: { profile_visibility: 'PUBLIC', display_name: { contains: name } } } };
        const matches: Prisma.usersWhereInput[] = [byName];
        if (id.success) matches.push({id:BigInt(id.data)});
        if (canReadIdentity) matches.push({email:{contains:name}}, {user_profiles:{is:{OR:[{full_name:{contains:name}},{display_name:{contains:name}}]}}});
        filters.push({OR:matches});
      }
      const rows = await tx.users.findMany({
        where: { AND: filters }, orderBy: { id: 'desc' }, take: limit + 1,
        select: {
          id: true, status: true, email_verified_at: true, created_at: true, email: true,
          user_profiles: { select: { display_name: true, full_name:true, profile_visibility: true, avatar_id: true } },
          user_roles_user_roles_user_idTousers: { select: { roles: { select: { code: true, is_active: true } } } },
        },
      });
      const page = rows.slice(0, limit);
      const current = await requireCommunityActionSession(tx, fresh);
      assertRoleManagementAccess(current.principal);

      requireProductionAdminUserRead();

      if (
        process.env.NODE_ENV === "production" &&
        !current.principal.user.roles.includes("ADMIN")
      ) {

        throw new CommunityError("FORBIDDEN");
      }
      if (!current.principal.mfaVerifiedAt || (canReadIdentity && !current.principal.permissions.includes('community.moderate'))) throw new CommunityError('FORBIDDEN');
      return {
        items: page.map(row => {
          const publicProfile = row.user_profiles?.profile_visibility === 'PUBLIC' ? row.user_profiles : null;
          return { userId: row.id.toString(), status: row.status, displayName: (canReadIdentity ? row.user_profiles : publicProfile)?.display_name ?? null,
            fullName:canReadIdentity ? row.user_profiles?.full_name ?? null : null, accountEmail:canReadIdentity ? row.email : null,
            hasPublicAvatar: row.status === 'ACTIVE' && publicProfile?.avatar_id != null,
            emailVerified: row.email_verified_at !== null, createdAt: row.created_at.toISOString(),
            protectedAccount: row.user_roles_user_roles_user_idTousers.some(item => item.roles.code === 'ADMIN'),
            canEditPublicName: canReadIdentity && row.user_profiles !== null,
            roles: [...new Set(row.user_roles_user_roles_user_idTousers.filter(item => item.roles.is_active).map(item => item.roles.code))].sort() };
        }),
        nextCursor: rows.length > limit ? page[page.length - 1]!.id.toString() : null,
      };
    }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable", timeout: 15000 });
  } catch (error) { throw mapInteractionDatabaseError(error); }
}

export async function readAdminUser(actor: CommunityActor, rawId: unknown) {
  const id = BigInt(communityIdSchema.parse(rawId));
  requireProductionAdminUserRead();

  try {
    return await getPrismaClient().$transaction(async tx => {
      const fresh = await requireCommunityActionSession(tx, actor);
      assertRoleManagementAccess(fresh.principal);

      if (
        process.env.NODE_ENV === "production" &&
        !fresh.principal.user.roles.includes("ADMIN")
      ) {

        throw new CommunityError("FORBIDDEN");
      }
      if (!fresh.principal.mfaVerifiedAt) throw new CommunityError('FORBIDDEN');
      const row = await tx.users.findFirst({where:{id,deleted_at:null},select:{
        id:true,status:true,email_verified_at:true,created_at:true,updated_at:true,email:true,
        user_profiles:{select:{display_name:true,full_name:true,profile_visibility:true,avatar_id:true}},
        user_roles_user_roles_user_idTousers:{select:{roles:{select:{code:true,is_active:true}}}},
      }});
      if (!row) throw new CommunityError('NOT_FOUND');
      const protectedAccount = row.user_roles_user_roles_user_idTousers.some(r=>r.roles.code==='ADMIN');
      const publicProfile = row.user_profiles?.profile_visibility==='PUBLIC' ? row.user_profiles : null;
      const canReadIdentity = fresh.principal.permissions.includes('community.moderate');
      const canInspectSessions = canReadIdentity && !protectedAccount && fresh.principal.user.id!==id.toString();
      const activeSessions = canInspectSessions ? await tx.user_sessions.count({where:{user_id:id,revoked_at:null,expires_at:{gt:new Date()}}}) : null;
      const current = await requireCommunityActionSession(tx, fresh);
      assertRoleManagementAccess(current.principal);

      requireProductionAdminUserRead();

      if (
        process.env.NODE_ENV === "production" &&
        !current.principal.user.roles.includes("ADMIN")
      ) {

        throw new CommunityError("FORBIDDEN");
      }
      if (!current.principal.mfaVerifiedAt || (canReadIdentity && !current.principal.permissions.includes('community.moderate'))) throw new CommunityError('FORBIDDEN');
      return {userId:row.id.toString(),status:row.status,displayName:(canReadIdentity ? row.user_profiles : publicProfile)?.display_name??null,
        fullName:canReadIdentity ? row.user_profiles?.full_name??null : null, accountEmail:canReadIdentity ? row.email : null,
        hasPublicAvatar:row.status==='ACTIVE'&&publicProfile?.avatar_id!=null,emailVerified:row.email_verified_at!==null,
        createdAt:row.created_at.toISOString(),updatedAt:row.updated_at.toISOString(),protectedAccount,
        canEditPublicName:canReadIdentity&&row.user_profiles!==null,roles:[...new Set(row.user_roles_user_roles_user_idTousers.filter(r=>r.roles.is_active).map(r=>r.roles.code))].sort(),activeSessions};
    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",timeout:15000});
  } catch(error) {throw mapInteractionDatabaseError(error);}
}
