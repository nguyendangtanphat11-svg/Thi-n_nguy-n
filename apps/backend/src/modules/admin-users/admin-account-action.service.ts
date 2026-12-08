import { z } from 'zod';
import { getPrismaClient } from '../../config/prisma.js';
import type { CommunityActor } from '../community/community.types.js';
import { communityIdSchema } from '../community/community.validator.js';
import { requireCommunityActionSession } from '../community/community-action-session.repository.js';
import { assertRoleManagementAccess } from '../roles/roles.service.js';
import { CommunityError } from '../../errors/community.error.js';
import { AuthError } from '../../errors/auth.error.js';
import { mapInteractionDatabaseError } from '../interactions/interaction-error.policy.js';
import { allowedAccountAction, verifiedSessionMfa } from './account-action.policy.js';

const plain = /^[^\u0000-\u001f\u007f]+$/u;
const common = { expectedStatus: z.enum(['PENDING','ACTIVE','SUSPENDED','LOCKED']), reason: z.string().trim().min(10).max(300).regex(plain) };
const inputSchema = z.discriminatedUnion('action', [
  z.strictObject({...common, action:z.literal('EDIT_NAME'), displayName:z.string().trim().min(1).max(100).regex(plain), expectedName:z.string().max(100).nullable()}),
  z.strictObject({...common, action:z.literal('SUSPEND')}),
  z.strictObject({...common, action:z.literal('RESTORE')}),
  z.strictObject({...common, action:z.literal('REVOKE_SESSIONS')}),
  z.strictObject({...common, action:z.literal('HARD_DELETE'), confirmId:communityIdSchema}),
]);
// FIX-PROD-02.12B.1B.1
function gate() {

  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_ADMIN_USER_READ_ENABLED !== "true" ||
      process.env.PROD_ADMIN_ACCOUNT_WRITE_ENABLED !== "true"
    ) {

      throw new CommunityError(
        "COMMUNITY_SERVICE_UNAVAILABLE"
      );
    }

    return;
  }

  if (process.env.MODERATION_REVIEW_ENABLED !== 'true' || !['development','test'].includes(process.env.NODE_ENV ?? '')) throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
}
export async function manageAdminAccount(actor: CommunityActor, id: unknown, raw: unknown) {
  gate();
  const targetId = BigInt(communityIdSchema.parse(id));
  const input = inputSchema.parse(raw);

  // FIX-PROD-02.12B.1B.1
  const productionAllowedActions: readonly string[] = [
    "EDIT_NAME",
    "SUSPEND",
    "RESTORE",
    "REVOKE_SESSIONS"
  ];

  if (
    process.env.NODE_ENV === "production" &&
    !productionAllowedActions.includes(input.action)
  ) {

    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
  if (input.action === 'HARD_DELETE' && BigInt(input.confirmId) !== targetId) throw new CommunityError('INVALID_REQUEST_BODY');
  try {
    return await getPrismaClient().$transaction(async tx => {
      const fresh = await requireCommunityActionSession(tx, actor);
      assertRoleManagementAccess(fresh.principal);
      const actorId = BigInt(fresh.principal.user.id);
      const requireWrite = (principal: typeof fresh.principal) => {
        assertRoleManagementAccess(principal);

        if (
          process.env.NODE_ENV === "production" &&
          !principal.user.roles.includes("ADMIN")
        ) {

          throw new CommunityError("FORBIDDEN");
        }
        if (!principal.permissions.includes('community.moderate') || actorId === targetId) throw new CommunityError('FORBIDDEN');
        if (!verifiedSessionMfa(principal.mfaVerifiedAt, Date.now())) throw new AuthError('MFA_REQUIRED', 403, 'Phiên ADMIN chưa được xác minh MFA.');
        gate();
      };
      requireWrite(fresh.principal);
      // User-first locking matches authentication, session rotation and password reset.
      const locked = await tx.$queryRaw<{id:bigint}[]>`SELECT id FROM users WHERE id = ${targetId} FOR UPDATE`;
      if (locked.length !== 1) throw new CommunityError('NOT_FOUND');
      const target = await tx.users.findUnique({where:{id:targetId}, select:{status:true,deleted_at:true,email_verified_at:true,
        user_profiles:{select:{profile_visibility:true,display_name:true}},
        user_roles_user_roles_user_idTousers:{select:{roles:{select:{code:true}}}},
      }});
      if (!target || target.deleted_at !== null) throw new CommunityError('NOT_FOUND');
      // Protect any ADMIN assignment, even an inactive role, and never modify own account.
      if (target.user_roles_user_roles_user_idTousers.some(r => r.roles.code === 'ADMIN')) throw new CommunityError('FORBIDDEN');
      if (target.status !== input.expectedStatus || !allowedAccountAction(input.action,target.status,target.email_verified_at !== null,target.user_profiles !== null)) throw new CommunityError('CONFLICT');
      // ADMIN-02C.7A - Permanent account deletion.
      if(input.action==='HARD_DELETE'){

        if(process.env.MODERATION_WRITE_ENABLED!=='true'){
          throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
        }

        // Reject deletion if any protected business relation exists.
        const protectedAccount=await tx.users.findFirst({
          where:{
            id:targetId,
            OR:[
            {ai_conversations:{some:{}}},
            {ai_suggestions:{some:{}}},
            {aid_social_interactions:{some:{}}},
            {appeal_reviews:{some:{}}},
            {appeals:{some:{}}},
            {area_coordinators_area_coordinators_user_idTousers:{some:{}}},
            {area_coordinators_area_coordinators_assigned_byTousers:{some:{}}},
            {audit_logs:{some:{}}},
            {campaign_demo_donations:{some:{}}},
            {campaign_demo_expenses:{some:{}}},
            {campaign_demo_referrals:{some:{}}},
            {campaign_demo_volunteers:{some:{}}},
            {campaign_members:{some:{}}},
            {campaign_reports:{some:{}}},
            {campaign_updates:{some:{}}},
            {campaign_verifications:{some:{}}},
            {comments:{some:{}}},
            {community_groups:{some:{}}},
            {conversation_members:{some:{}}},
            {conversations:{some:{}}},
            {direct_conversation_pairs:{some:{}}},
            {donation_resources:{some:{}}},
            {follows_follows_follower_idTousers:{some:{}}},
            {follows_follows_followed_idTousers:{some:{}}},
            {friendships_friendships_user_high_idTousers:{some:{}}},
            {friendships_friendships_user_low_idTousers:{some:{}}},
            {friendships_friendships_requested_byTousers:{some:{}}},
            {group_content_reports_group_content_reports_reporter_idTousers:{some:{}}},
            {group_content_reports_group_content_reports_resolved_byTousers:{some:{}}},
            {group_invitations_group_invitations_invitee_idTousers:{some:{}}},
            {group_invitations_group_invitations_inviter_idTousers:{some:{}}},
            {group_member_restrictions_group_member_restrictions_imposed_byTousers:{some:{}}},
            {group_member_restrictions_group_member_restrictions_revoked_byTousers:{some:{}}},
            {group_members_group_members_reviewed_byTousers:{some:{}}},
            {group_members_group_members_user_idTousers:{some:{}}},
            {group_moderation_logs:{some:{}}},
            {group_post_controls:{some:{}}},
            {group_role_permissions:{some:{}}},
            {group_settings:{some:{}}},
            {handover_appointments:{some:{}}},
            {handover_confirmations:{some:{}}},
            {incident_confirmations:{some:{}}},
            {incident_updates:{some:{}}},
            {incidents_incidents_reporter_idTousers:{some:{}}},
            {incidents_incidents_reviewed_byTousers:{some:{}}},
            {location_reports:{some:{}}},
            {location_suggestions_location_suggestions_submitted_byTousers:{some:{}}},
            {location_suggestions_location_suggestions_reviewed_byTousers:{some:{}}},
            {location_verifications:{some:{}}},
            {locations:{some:{}}},
            {media_files:{some:{}}},
            {message_reports:{some:{}}},
            {moderation_logs:{some:{}}},
            {organization_followers:{some:{}}},
            {organization_members:{some:{}}},
            {organization_verifications:{some:{}}},
            {organizations:{some:{}}},
            {post_likes:{some:{}}},
            {post_saves:{some:{}}},
            {post_shares:{some:{}}},
            {posts:{some:{}}},
            {reports:{some:{}}},
            {resource_handovers:{some:{}}},
            {resource_history:{some:{}}},
            {resource_requests:{some:{}}},
            {sponsor_profiles:{isNot:null}},
            {support_assignments_support_assignments_assignee_idTousers:{some:{}}},
            {support_assignments_support_assignments_assigned_byTousers:{some:{}}},
            {support_confirmations:{some:{}}},
            {support_pledges_support_pledges_pledger_idTousers:{some:{}}},
            {support_pledges_support_pledges_reviewed_byTousers:{some:{}}},
            {support_requests_support_requests_requester_idTousers:{some:{}}},
            {support_requests_support_requests_reviewed_byTousers:{some:{}}},
            {support_updates:{some:{}}},
            {system_settings:{some:{}}},
            {user_blocks_user_blocks_blocker_idTousers:{some:{}}},
            {user_blocks_user_blocks_blocked_idTousers:{some:{}}},
            {user_roles_user_roles_assigned_byTousers:{some:{}}},
            {user_verifications_user_verifications_user_idTousers:{some:{}}},
            {user_verifications_user_verifications_reviewed_byTousers:{some:{}}},
            {volunteer_profiles:{isNot:null}},
            {volunteer_registrations:{some:{}}},
            {volunteer_task_updates:{some:{}}},
            {volunteer_tasks:{some:{}}},
            ]
          },
          select:{id:true}
        });

        if(protectedAccount){
          throw new CommunityError('CONFLICT');
        }

        // Preserve user appeal records.
        const linkedAppeals=await tx.appeals.count({
          where:{
            audit_logs:{
              is:{
                entity_type:'USER',
                entity_id:targetId
              }
            }
          }
        });

        if(linkedAppeals){
          throw new CommunityError('CONFLICT');
        }

        // Count active sessions before deleting credentials.
        const sessionsRevoked=await tx.user_sessions.count({
          where:{
            user_id:targetId,
            revoked_at:null,
            expires_at:{gt:new Date()}
          }
        });

        await tx.$queryRaw`
          SELECT id FROM user_sessions
          WHERE user_id=${targetId}
          ORDER BY id
          FOR UPDATE
        `;

        // Refresh tokens can reference other tokens
        // belonging to the same session.
        await tx.session_refresh_tokens.updateMany({
          where:{
            user_sessions:{user_id:targetId},
            replaced_by_id:{not:null}
          },
          data:{
            replaced_by_id:null
          }
        });

        await tx.session_refresh_tokens.deleteMany({
          where:{
            user_sessions:{user_id:targetId}
          }
        });

        await tx.user_sessions.deleteMany({
          where:{user_id:targetId}
        });

        // Remove password-reset and verification tokens.
        await tx.auth_tokens.deleteMany({
          where:{user_id:targetId}
        });

        // Remove MFA challenges and recovery credentials.
        await tx.user_mfa_challenges.deleteMany({
          where:{user_id:targetId}
        });

        await tx.user_mfa_recovery_codes.deleteMany({
          where:{
            user_mfa_methods:{user_id:targetId}
          }
        });

        await tx.user_mfa_methods.deleteMany({
          where:{user_id:targetId}
        });

        // Remove account-specific preferences.
        await tx.notification_settings.deleteMany({
          where:{user_id:targetId}
        });

        await tx.notifications.deleteMany({
          where:{user_id:targetId}
        });

        await tx.user_messaging_settings.deleteMany({
          where:{user_id:targetId}
        });

        // Remove profile data.
        await tx.user_profile_details.deleteMany({
          where:{user_id:targetId}
        });

        await tx.user_profiles.deleteMany({
          where:{user_id:targetId}
        });

        // Remove account role assignments only.
        await tx.user_roles.deleteMany({
          where:{user_id:targetId}
        });

        // Revalidate ADMIN authorization before final deletion.
        const current=await requireCommunityActionSession(tx,fresh);
        requireWrite(current.principal);

        const deleted=await tx.users.deleteMany({
          where:{
            id:targetId,
            deleted_at:null,
            status:input.expectedStatus
          }
        });

        if(deleted.count!==1){
          throw new CommunityError('CONFLICT');
        }

        // Record action metadata, never credentials or profile copies.
        await tx.audit_logs.create({
          data:{
            actor_id:actorId,
            entity_type:'USER',
            entity_id:targetId,
            action:'ADMIN_ACCOUNT_HARD_DELETE'
          },
          select:{id:true}
        });

        return {
          userId:targetId.toString(),
          action:'HARD_DELETE',
          status:target.status,
          softDeleted:false,
          hardDeleted:true,
          sessionsRevoked
        };
      }

      const now = new Date();
      let sessionsRevoked = 0;
      let status = target.status;
      if (input.action === 'EDIT_NAME') {
        if (target.user_profiles?.display_name !== input.expectedName || input.displayName === input.expectedName) throw new CommunityError('CONFLICT');
        const changed = await tx.user_profiles.updateMany({where:{user_id:targetId,display_name:input.expectedName},data:{display_name:input.displayName,updated_at:now}});
        if (changed.count !== 1) throw new CommunityError('CONFLICT');
      } else {
        if (input.action === 'SUSPEND') status = 'SUSPENDED';
        if (input.action === 'RESTORE') status = 'ACTIVE';
        if (input.action !== 'REVOKE_SESSIONS') {
          const changed = await tx.users.updateMany({where:{id:targetId,status:input.expectedStatus,deleted_at:null},data:{status,updated_at:now}});
          if (changed.count !== 1) throw new CommunityError('CONFLICT');
        }
        // Restoration deliberately does not restore any old credentials.
        if (input.action !== 'RESTORE') {
          await tx.$queryRaw`SELECT id FROM user_sessions WHERE user_id = ${targetId} ORDER BY id FOR UPDATE`;
          sessionsRevoked = (await tx.user_sessions.updateMany({where:{user_id:targetId,revoked_at:null},data:{revoked_at:now}})).count;
          await tx.session_refresh_tokens.updateMany({where:{user_sessions:{user_id:targetId},revoked_at:null},data:{revoked_at:now}});
          await tx.auth_tokens.updateMany({where:{user_id:targetId,used_at:null,revoked_at:null},data:{revoked_at:now}});
        }
      }
      await tx.audit_logs.create({data:{actor_id:actorId,action:`ADMIN_ACCOUNT_${input.action}`,entity_type:'USER',entity_id:targetId,details:{reason:input.reason,previousStatus:target.status,status,sessionsRevoked,softDeleted:false,hardDeleted:false}},select:{id:true}});
      const current = await requireCommunityActionSession(tx, fresh);
      requireWrite(current.principal);
      return {userId:targetId.toString(),action:input.action,status,softDeleted:false,hardDeleted:false,sessionsRevoked};
    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",timeout:15000});
  } catch(error) { throw mapInteractionDatabaseError(error); }
}
