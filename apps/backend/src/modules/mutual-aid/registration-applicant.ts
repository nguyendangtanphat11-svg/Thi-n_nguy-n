import {Prisma} from '../../generated/prisma/client.js';
import {createFriendshipRepository} from '../friends/friendship.repository.js';
import {contactInfo} from './aid-contact.service.js';
import {contactPeer} from './aid-contact.policy.js';

type Candidate={applicantId:bigint;status:string};

// Contact availability is visible only to the listing owner. Keep this
// projection aligned with the contact endpoint, including private friends.
export async function registrationContactableIds(
  tx:Prisma.TransactionClient,
  viewerId:bigint,
  mayContact:boolean,
  sourceActive:boolean,
  candidates:readonly Candidate[],
):Promise<Set<bigint>>{
  const result=new Set<bigint>();
  if(!mayContact||!sourceActive)return result;
  const ids=[...new Set(candidates.flatMap(row=>contactPeer(viewerId,row.applicantId,viewerId,row.status)===row.applicantId
    ?[row.applicantId]:[]))];
  for(const id of ids)if(await contactInfo(tx,viewerId,id))result.add(id);
  return result;
}

// A registration gives the owner a decision to make, but does not make a
// private profile public. Match the existing aid-contact eligibility and
// two-way block rules before including a public display name in owner DTOs.
export async function registrationApplicantNames(
  tx:Prisma.TransactionClient,
  viewerId:bigint,
  mayViewProfile:boolean,
  sourceActive:boolean,
  candidates:readonly Candidate[],
):Promise<Map<bigint,string>>{
  const names=new Map<bigint,string>();
  if(!mayViewProfile||!sourceActive||!candidates.length)return names;
  const ids=[...new Set(candidates.flatMap(row=>row.applicantId!==viewerId &&
    ['PENDING','APPROVED','IN_PROGRESS','COMPLETED','REJECTED','CANCELLED'].includes(row.status)
    ?[row.applicantId]:[]))];
  if(!ids.length||!await createFriendshipRepository(tx).eligible(viewerId,false))return names;
  const rows=await tx.$queryRaw<{user_id:bigint;display_name:string}[]>(Prisma.sql`
    SELECT p.user_id,p.display_name FROM user_profiles p
    JOIN users u ON u.id=p.user_id
    WHERE p.user_id IN (${Prisma.join(ids)})
      AND p.profile_visibility='PUBLIC' AND p.display_name IS NOT NULL
      AND TRIM(p.display_name)<>''
      AND u.status='ACTIVE' AND u.deleted_at IS NULL AND u.email_verified_at IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM user_roles ur JOIN roles role ON role.id=ur.role_id
        WHERE ur.user_id=p.user_id AND role.code='ADMIN' AND role.is_active=1
      )
      AND NOT EXISTS (
        SELECT 1 FROM user_blocks b WHERE
          (b.blocker_id=${viewerId} AND b.blocked_id=p.user_id) OR
          (b.blocker_id=p.user_id AND b.blocked_id=${viewerId})
      )`);
  for(const row of rows)names.set(BigInt(row.user_id),row.display_name);
  return names;
}
