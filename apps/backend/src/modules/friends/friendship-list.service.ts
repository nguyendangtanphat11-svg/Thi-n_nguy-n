import { z } from 'zod';
import { getPrismaClient } from '../../config/prisma.js';
import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { communityIdSchema } from '../community/community.validator.js';
import { requireCommunityActionSession } from '../community/community-action-session.repository.js';
import { mapPostDatabaseError } from '../posts/post-error.policy.js';
import { identity,requireEnabled } from './friendship.service.js';
import { createFriendshipRepository } from './friendship.repository.js';
import { finishFriendPage } from './friendship-list.policy.js';
import type { FriendListKind } from './friendship-list.policy.js';
const querySchema=z.strictObject({
 limit:z.string().regex(/^[1-9][0-9]?$/).transform(Number).pipe(z.number().int().max(50)).optional(),
 cursor:communityIdSchema.optional(),q:z.string().trim().max(100).optional(),
});
type Row={userId:bigint;displayName:string|null;version:bigint|null;relationship:'NONE'|'FRIENDS'|'INCOMING'|'OUTGOING';isPublic:bigint|number|boolean};
export async function listFriendPeople(actor:CommunityActor,kind:FriendListKind,input:unknown,mutualTarget?:bigint){
 requireEnabled();const uid=identity(actor),parsed=querySchema.safeParse(input);
 if(!parsed.success)throw new CommunityError('INVALID_REQUEST_BODY');
 const {limit=20,cursor,q=''}=parsed.data;const before=cursor?BigInt(cursor):0n;
 if(kind==='mutual'&&(!mutualTarget||mutualTarget===uid))throw new CommunityError('INVALID_REQUEST_BODY');
 const target=mutualTarget??uid;
 try{return await getPrismaClient().$transaction(async tx=>{
  const fresh=await requireCommunityActionSession(tx,actor);
  if(identity(fresh)!==uid)throw new CommunityError('FORBIDDEN');
  const repo=createFriendshipRepository(tx);
  if(!await repo.eligible(uid,false))throw new CommunityError('FORBIDDEN');
  if(kind==='mutual'&&(!await repo.eligible(target,true)||await repo.blocked(uid,target)))throw new CommunityError('NOT_FOUND');
  // Mutual friends are exposed only between existing friends (no arbitrary social-graph enumeration).
  if(kind==='mutual'){
    const pair=uid<target?{user_low_id:uid,user_high_id:target}:{user_low_id:target,user_high_id:uid};
    if((await repo.find(pair))?.status!=='ACCEPTED')throw new CommunityError('NOT_FOUND');
  }
  // Static parameterized SQL: do not interpolate user-controlled identifiers or SQL strings.
  // Existing private relationships remain manageable by ID, with name withheld.
  const rows=await tx.$queryRaw<Row[]>`
   SELECT u.id AS userId,
    CASE WHEN p.profile_visibility='PUBLIC' THEN p.display_name ELSE NULL END AS displayName,
    f.version AS version,
    CASE WHEN f.status='ACCEPTED' THEN 'FRIENDS'
      WHEN f.status='PENDING' AND f.requested_by=${uid} THEN 'OUTGOING'
      WHEN f.status='PENDING' THEN 'INCOMING' ELSE 'NONE' END AS relationship,
    CASE WHEN p.profile_visibility='PUBLIC' THEN 1 ELSE 0 END AS isPublic
   FROM users u JOIN user_profiles p ON p.user_id=u.id
   LEFT JOIN friendships f ON f.user_low_id=LEAST(u.id,${uid}) AND f.user_high_id=GREATEST(u.id,${uid})
   WHERE u.id<>${uid} AND u.id>${before} AND u.status='ACTIVE' AND u.deleted_at IS NULL AND u.email_verified_at IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.code='ADMIN' AND r.is_active=1)
    AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${uid} AND b.blocked_id=u.id) OR (b.blocker_id=u.id AND b.blocked_id=${uid}))
    AND (${q}='' OR (p.profile_visibility='PUBLIC' AND LOCATE(${q},COALESCE(p.display_name,''))>0))
    AND (
     (${kind}='friends' AND f.status='ACCEPTED') OR
     (${kind}='incoming' AND f.status='PENDING' AND f.requested_by<>${uid}) OR
     (${kind}='outgoing' AND f.status='PENDING' AND f.requested_by=${uid}) OR
     (${kind}='suggestions' AND p.profile_visibility='PUBLIC' AND (f.status IS NULL OR f.status IN ('CANCELLED','REMOVED') OR (f.status='REJECTED' AND f.responded_at<=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 7 DAY)))) OR
     (${kind}='mutual' AND p.profile_visibility='PUBLIC' AND u.id<>${target} AND f.status='ACCEPTED'
       AND EXISTS(SELECT 1 FROM friendships mf WHERE mf.user_low_id=LEAST(u.id,${target}) AND mf.user_high_id=GREATEST(u.id,${target}) AND mf.status='ACCEPTED')
       AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${target} AND b.blocked_id=u.id) OR (b.blocker_id=u.id AND b.blocked_id=${target})))
    ) ORDER BY u.id ASC LIMIT ${limit+1}`;
  const items=rows.map(r=>({userId:r.userId.toString(),displayName:r.displayName,avatarMediaId:null,profileVisible:Boolean(r.isPublic),relationship:r.relationship,version:r.version?.toString()??null}));
  if(identity(await requireCommunityActionSession(tx,fresh))!==uid)throw new CommunityError('FORBIDDEN');
  requireEnabled();return finishFriendPage(items,limit);
 },{isolationLevel:
            process.env.NODE_ENV === 'production'
                ? 'RepeatableRead'
                : 'Serializable'});}catch(e){

if (
    process.env.NODE_ENV === 'production' &&
    e instanceof Error &&
    !(e instanceof CommunityError)
) {
    const failure = e as Error & {
        code?: unknown;
        meta?: {
            code?: unknown;
            driverAdapterError?: {
                cause?: {
                    originalCode?: unknown;
                };
            };
        };
    };

    const safeCode = (value: unknown) => {
        const text = String(value ?? '');
        return /^[A-Za-z0-9_]{1,32}$/.test(text)
            ? text
            : undefined;
    };

    console.error('[PROD FRIENDSHIP ERROR]', {
        name: safeCode(failure.name),
        code: safeCode(failure.code),
        databaseCode: safeCode(
            failure.meta?.driverAdapterError
                ?.cause?.originalCode
            ?? failure.meta?.code
        )
    });
}

        throw mapPostDatabaseError(e);
    }
}
