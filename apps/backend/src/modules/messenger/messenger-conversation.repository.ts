import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import type { FriendshipPair } from '../friends/friendship.policy.js';
import type { InboxRow, InboxView } from './messenger-conversation.policy.js';

// Authorization is part of every read. The allowlist is positive, not a filter
// based on title, test markers, or a client-provided conversation type.
export function createMessengerConversationRepository(tx: Prisma.TransactionClient) {
  async function read(uid: bigint, conversationId: bigint, cursor: bigint, limit: number, inbox?: {q:string; at:Date|null; view:InboxView}) {
    const isInbox=inbox!==undefined, q=inbox?.q??'', at=inbox?.at??null, view=inbox?.view??'ACTIVE';
    return tx.$queryRaw<InboxRow[]>`
      SELECT c.id AS conversationId, u.id AS peerUserId,
        CASE WHEN p.profile_visibility='PUBLIC' THEN p.display_name ELSE NULL END AS displayName,
        CASE WHEN p.profile_visibility='PUBLIC' THEN 1 ELSE 0 END AS profileVisible,
        c.created_at AS createdAt, c.updated_at AS updatedAt,
        lm.id AS lastMessageId, CASE WHEN lm.deleted_at IS NULL THEN CASE WHEN lm.message_type='MEDIA' THEN 'Tệp đính kèm' ELSE LEFT(lm.content,180) END ELSE NULL END AS lastContent,
        (lm.sender_id=${uid}) AS lastMine, lm.created_at AS lastCreatedAt, lm.deleted_at AS lastDeletedAt,
        CASE WHEN ${isInbox}=1 THEN (SELECT LEAST(COUNT(*),100) FROM messages um
          WHERE um.conversation_id=c.id AND um.sender_id=u.id AND um.message_type IN ('TEXT','MEDIA') AND um.deleted_at IS NULL
          AND (own.last_read_at IS NULL OR um.created_at>own.last_read_at)
          AND NOT EXISTS(SELECT 1 FROM message_user_visibility uv WHERE uv.conversation_id=c.id AND uv.message_id=um.id AND uv.user_id=${uid})) ELSE 0 END AS unreadCount
      FROM direct_conversation_pairs d
      JOIN messenger_conversations mc ON mc.conversation_id=d.conversation_id
      JOIN conversations c ON c.id=mc.conversation_id
      JOIN conversation_members own ON own.conversation_id=c.id AND own.user_id=${uid} AND own.left_at IS NULL
      JOIN users u ON u.id=CASE WHEN d.user_low_id=${uid} THEN d.user_high_id ELSE d.user_low_id END
      JOIN conversation_members peer ON peer.conversation_id=c.id AND peer.user_id=u.id AND peer.left_at IS NULL
      LEFT JOIN friendships f ON f.user_low_id=d.user_low_id AND f.user_high_id=d.user_high_id
      LEFT JOIN user_profiles p ON p.user_id=u.id
      LEFT JOIN conversation_member_preferences cmp ON cmp.conversation_id=c.id AND cmp.user_id=${uid}
      LEFT JOIN (
        SELECT
          m.conversation_id,
          MAX(m.id) AS last_message_id
        FROM messages m
        JOIN conversation_members access_member
          ON access_member.conversation_id=m.conversation_id
          AND access_member.user_id=${uid}
          AND access_member.left_at IS NULL
        LEFT JOIN message_user_visibility hidden
          ON hidden.conversation_id=m.conversation_id
          AND hidden.message_id=m.id
          AND hidden.user_id=${uid}
        WHERE ${isInbox}=1
          AND m.message_type IN ('TEXT','MEDIA')
          AND hidden.message_id IS NULL
        GROUP BY m.conversation_id
      ) latest_message
        ON latest_message.conversation_id=c.id
      LEFT JOIN messages lm
        ON lm.id=latest_message.last_message_id
        AND lm.conversation_id=c.id
      WHERE (d.user_low_id=${uid} OR d.user_high_id=${uid})
        AND d.user_low_id<d.user_high_id AND d.request_status='ACCEPTED'
        AND (f.status='ACCEPTED' OR (${process.env.MESSENGER_REQUESTS_ENABLED==='true'}=1 AND d.request_consent=TRUE))
        AND c.type='DIRECT' AND c.status='ACTIVE'
        AND c.created_by IN (d.user_low_id,d.user_high_id)
        AND c.support_request_id IS NULL AND c.resource_request_id IS NULL AND c.handover_id IS NULL
        AND (SELECT COUNT(*) FROM conversation_members m WHERE m.conversation_id=c.id)=2
        AND u.status='ACTIVE' AND u.deleted_at IS NULL AND u.email_verified_at IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.code='ADMIN' AND r.is_active=1)
        AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${uid} AND b.blocked_id=u.id) OR (b.blocker_id=u.id AND b.blocked_id=${uid}))
        AND (${conversationId}=0 OR c.id=${conversationId})
        AND (${q}='' OR (p.profile_visibility='PUBLIC' AND LOCATE(${q},COALESCE(p.display_name,''))>0))
        AND ((${isInbox}=0 AND (${cursor}=0 OR c.id<${cursor})) OR
          (${isInbox}=1 AND (${at} IS NULL OR c.updated_at<${at} OR (c.updated_at=${at} AND c.id<${cursor}))))
        AND (${isInbox}=0 OR ((${view}='ARCHIVED' AND cmp.archived_at IS NOT NULL) OR (${view}<>'ARCHIVED' AND cmp.archived_at IS NULL)))
        AND (${isInbox}=0 OR ${view}<>'PINNED' OR cmp.pinned_at IS NOT NULL)
      HAVING (${view}<>'UNREAD' OR unreadCount>0)
      ORDER BY CASE WHEN ${isInbox}=1 THEN c.updated_at ELSE NULL END DESC, c.id DESC LIMIT ${limit}`;
  }
  return {
    findPair(pair: FriendshipPair) {
      return tx.direct_conversation_pairs.findUnique({where:{user_low_id_user_high_id:pair},select:{conversation_id:true}});
    },
    async detail(uid: bigint, conversationId: bigint) {
      const rows = await read(uid, conversationId, 0n, 2);
      return rows.length === 1 ? rows[0] ?? null : null;
    },
    list(uid: bigint, cursor: bigint, limit: number) { return read(uid, 0n, cursor, limit); },
    inbox(uid:bigint, cursor:bigint, at:Date|null, q:string, limit:number, view:InboxView='ACTIVE') { return read(uid,0n,cursor,limit,{q,at,view}); },
    async create(uid: bigint, pair: FriendshipPair, now: Date, status:'PENDING'|'ACCEPTED'='ACCEPTED') {
      const c = await tx.conversations.create({data:{created_by:uid,type:'DIRECT',status:'ACTIVE',created_at:now,updated_at:now},select:{id:true}});
      // Pair FK requires both membership rows and runtime registry to exist first.
      const members = await tx.conversation_members.createMany({data:[pair.user_low_id,pair.user_high_id].map(user_id=>({conversation_id:c.id,user_id,member_role:'MEMBER' as const,joined_at:now}))});
      if (members.count !== 2) throw new CommunityError('CONFLICT');
      await tx.messenger_conversations.create({data:{conversation_id:c.id,created_at:now},select:{conversation_id:true}});
      await tx.direct_conversation_pairs.create({data:{...pair,conversation_id:c.id,requested_by:uid,request_status:status,requested_at:now,responded_at:status==='ACCEPTED'?now:null,version:1n,updated_at:now},select:{conversation_id:true}});
      return c.id;
    },
  };
}
