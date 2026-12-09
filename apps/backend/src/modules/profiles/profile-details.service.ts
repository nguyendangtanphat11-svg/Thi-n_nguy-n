// QA-PROFILE-003
// PROFILE.04 — owner-only service, NOT mounted as an HTTP endpoint.
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { requireCommunityActionIdentity, requireCommunityActionSession } from "../community/community-action-session.repository.js";
import { canReadCommunityProfile, canUpdateCommunityProfile } from "../community/community-access.policy.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { createProfileDetailsRepository } from "./profile-details.repository.js";
import type { ProfileDetailsRow } from "./profile-details.repository.js";
import { PROFILE_DETAIL_TEXT_LIMITS, PROFILE_DETAIL_LIST_FIELDS } from "./profile-details.types.js";
import type { ProfileDetailField, ProfileDetailTextField, ProfileDetailPatch, ProfileDetailVisibility } from "./profile-details.types.js";
import { parseProfileDetailsPatch } from "./profile-details.validator.js";

const TEXT_FIELDS = Object.keys(PROFILE_DETAIL_TEXT_LIMITS) as ProfileDetailTextField[];
const FIELDS: readonly ProfileDetailField[] = [...TEXT_FIELDS, ...PROFILE_DETAIL_LIST_FIELDS];
export interface OwnProfileDetails {
  userId: string;
  birthDate: string | null;
  birthDateVisibility: ProfileDetailVisibility;
  fields: Record<ProfileDetailField, { value: string | string[] | null; visibility: ProfileDetailVisibility }>;
  updatedAt: string | null;
}
function requireEnabled(): void {
  if (process.env.PROFILE_DETAILS_ENABLED !== "true") throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
}
async function authorizeOwner(tx: Prisma.TransactionClient, actor: CommunityActor, write: boolean) {
  const fresh = await requireCommunityActionSession(tx, actor);
  const { userId } = requireCommunityActionIdentity(fresh);
  const profile = await tx.user_profiles.findUnique({ where: { user_id: userId }, select: {
    user_id: true, profile_visibility: true, avatar_id: true, cover_id: true,
    users: { select: { id: true, status: true, deleted_at: true } },
  }});
  if (!profile || profile.user_id !== userId || profile.users.id !== userId) throw new CommunityError("NOT_FOUND");
  const account = { id: profile.users.id, status: profile.users.status, deletedAt: profile.users.deleted_at };
  const context = { actor: fresh, viewerAccount: account, blockChecks: [] };
  const facts = { account, visibility: profile.profile_visibility, avatarMediaId: profile.avatar_id, coverMediaId: profile.cover_id };
  if (!canReadCommunityProfile(context, facts) || (write && !canUpdateCommunityProfile(context, facts))) throw new CommunityError("FORBIDDEN");
  return { fresh, userId };
}
function ownerProjection(userId: bigint, row: ProfileDetailsRow | null): OwnProfileDetails {
  const fields = {} as OwnProfileDetails["fields"];
  for (const field of FIELDS) {
    const raw = row?.[field];
    const value = typeof raw === "string" ? raw : Array.isArray(raw) && raw.every((item): item is string => typeof item === "string") ? [...raw] : null;
    fields[field] = { value, visibility: value !== null && row?.[`${field}_visibility`] === "PUBLIC" ? "PUBLIC" : "PRIVATE" };
  }
  return { userId: userId.toString(), birthDate: row?.birth_date?.toISOString().slice(0, 10) ?? null,
    birthDateVisibility:
      row?.birth_date &&
      row.birth_date_visibility === "PUBLIC"
        ? "PUBLIC" : "PRIVATE", fields, updatedAt: row?.updated_at.toISOString() ?? null };
}
// An empty field can never be pre-authorized for later accidental disclosure.
function normalizePrivacy(patch: ProfileDetailPatch, previous: ProfileDetailsRow | null): void {
  for (const field of FIELDS) {
    const key = `${field}_visibility` as const;
    const value = patch[field] !== undefined ? patch[field] : previous?.[field];
    if (value == null || (Array.isArray(value) && value.length === 0)) {
      if (patch[field] !== undefined || patch[key] !== undefined) patch[key] = "PRIVATE";
    }
  }
}
// PROD-03.2B-getOwnProfileDetails
export async function getOwnProfileDetails(actor: CommunityActor): Promise<OwnProfileDetails> {
  requireCommunityActionIdentity(actor);
  requireEnabled();
  try {
    return await getPrismaClient().$transaction(async tx => {
      const { userId } = await authorizeOwner(tx, actor, false);
      const row = await createProfileDetailsRepository(tx).findInternal(userId);
      requireEnabled();
      return ownerProjection(userId, row);
    }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "RepeatableRead"
        : "Serializable" });
  } catch (error: unknown) { throw mapPostDatabaseError(error); }
}
// PROD-03.2B-updateOwnProfileDetails
export async function updateOwnProfileDetails(actor: CommunityActor, input: unknown): Promise<OwnProfileDetails> {
  requireCommunityActionIdentity(actor);
  requireEnabled();
  const patch = parseProfileDetailsPatch(input);
  try {
    return await getPrismaClient().$transaction(async tx => {
      const { userId, fresh } = await authorizeOwner(tx, actor, true);
      const repo = createProfileDetailsRepository(tx);
      const previous = await repo.findInternal(userId);
      normalizePrivacy(patch, previous);

      const birthday = patch.birth_date !== undefined
        ? patch.birth_date
        : previous?.birth_date;

      if (!birthday &&
          (patch.birth_date !== undefined ||
           patch.birth_date_visibility !== undefined)) {

        patch.birth_date_visibility = "PRIVATE";
      }
      const row = await repo.saveForOwner(userId, patch);
      if (!row || row.user_id !== userId) throw new CommunityError("CONFLICT");
      // Record only field names, not dates, personal details, links or values.
      await tx.audit_logs.create({ data: { actor_id: userId, entity_type: "USER_PROFILE", entity_id: userId,
        action: "COMMUNITY_PROFILE_DETAILS_UPDATE", details: { fields: Object.keys(patch).sort() } }, select: { id: true } });
      const final = await authorizeOwner(tx, fresh, true);
      if (final.userId !== userId) throw new CommunityError("FORBIDDEN");
      requireEnabled();
      return ownerProjection(userId, row);
    }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable" });
  } catch (error: unknown) { throw mapPostDatabaseError(error); }
}

// QA-PROFILE-004-FIX.02

// FIX-PROD-06.01-PHONE
export async function getProfileContactPhone(
  actor:CommunityActor
){

  requireEnabled();

  try{

    return await getPrismaClient().$transaction(
      async tx=>{

        const {userId}=await authorizeOwner(
          tx,actor,false
        );

        const rows=await tx.$queryRaw<
          {contact_phone:string|null}[]
        >`
          SELECT contact_phone
          FROM user_profile_details
          WHERE user_id=${userId}
          LIMIT 1
        `;

        return {
          phone:rows[0]?.contact_phone??null
        };

      },
      {
        isolationLevel: process.env.NODE_ENV === "production"
          ? "RepeatableRead"
          : "Serializable",
        timeout: 15000,
        maxWait: 5000
      }
    );

  }catch(error:unknown){
    throw mapPostDatabaseError(error);
  }

}

export async function updateProfileContactPhone(
  actor:CommunityActor,
  input:unknown
){

  requireEnabled();

  if(
    !input||
    typeof input!=='object'||
    Array.isArray(input)
  ){
    throw new CommunityError(
      'INVALID_REQUEST_BODY'
    );
  }

  const body=input as Record<string,unknown>;

  if(
    Object.keys(body).length!==1||
    !Object.hasOwn(body,'phone')
  ){
    throw new CommunityError(
      'INVALID_REQUEST_BODY'
    );
  }

  const raw=body.phone;

  if(
    raw!==null&&
    typeof raw!=='string'
  ){
    throw new CommunityError(
      'INVALID_REQUEST_BODY'
    );
  }

  const phone=typeof raw==='string'
    ?raw.trim().replace(/[\s().-]/g,'')||null
    :null;

  if(
    phone!==null&&
    !/^\+?[0-9]{8,15}$/.test(phone)
  ){
    throw new CommunityError(
      'INVALID_REQUEST_BODY'
    );
  }

  try{

    return await getPrismaClient().$transaction(
      async tx=>{

        const {userId,fresh}=await authorizeOwner(
          tx,actor,true
        );

        await tx.$executeRaw`
          INSERT INTO user_profile_details
            (user_id,contact_phone)
          VALUES
            (${userId},${phone})
          ON DUPLICATE KEY UPDATE
            contact_phone=${phone}
        `;

        await tx.audit_logs.create({
          data:{
            actor_id:userId,
            entity_type:'USER_PROFILE',
            entity_id:userId,
            action:'COMMUNITY_PROFILE_CONTACT_UPDATE',
            details:{
              fields:['contact_phone']
            }
          },
          select:{id:true}
        });

        const final=await authorizeOwner(
          tx,fresh,true
        );

        if(final.userId!==userId){
          throw new CommunityError('FORBIDDEN');
        }

        return {phone};

      },
      {
        isolationLevel: process.env.NODE_ENV === "production"
          ? "ReadCommitted"
          : "Serializable",
        timeout: 15000,
        maxWait: 5000
      }
    );

  }catch(error:unknown){
    throw mapPostDatabaseError(error);
  }

}