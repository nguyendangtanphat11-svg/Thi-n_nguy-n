import type {Prisma} from '../../generated/prisma/client.js';
import {canonicalPair} from '../friends/friendship.policy.js';
// Called regardless of runtime flags, before a block/unfriend transaction commits.
// Required additive consent column and grants must be installed before this patch.
export async function revokeMessengerPair(tx:Prisma.TransactionClient,uid:bigint,peer:bigint){const p=canonicalPair(uid,peer);if(!p)return;await tx.$executeRaw`UPDATE direct_conversation_pairs SET request_status='CANCELLED',request_consent=FALSE,responded_at=GREATEST(requested_at,CURRENT_TIMESTAMP(3)),version=CASE WHEN version=18446744073709551615 THEN version ELSE version+1 END,updated_at=CURRENT_TIMESTAMP(3) WHERE user_low_id=${p.user_low_id} AND user_high_id=${p.user_high_id} AND request_status IN ('PENDING','ACCEPTED')`;}
