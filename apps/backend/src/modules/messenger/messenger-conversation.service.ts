import { getPrismaClient } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { requireCommunityActionIdentity, requireCommunityActionSession } from '../community/community-action-session.repository.js';
import { mapPostDatabaseError } from '../posts/post-error.policy.js';
import { identity, requireEnabled as requireFriendshipEnabled } from '../friends/friendship.service.js';
import { canonicalPair } from '../friends/friendship.policy.js';
import { createFriendshipRepository } from '../friends/friendship.repository.js';
import { createMessengerConversationRepository } from './messenger-conversation.repository.js';
import { directConversationDto, finishConversationPage, decodeInboxCursor, finishInboxPage } from './messenger-conversation.policy.js';
import { parseDirectStart, parseDirectDetail, parseDirectList, inboxListSchema } from './messenger-conversation.validator.js';
import {setTimeout as delay} from 'node:timers/promises';

function retryableMessengerDeadlock(error:unknown):boolean {
  if (!(error instanceof Error) || error.name !== 'PrismaClientKnownRequestError' || !('code' in error)) return false;
  if (error.code === 'P2034') return true;
  if (error.code !== 'P2010' || !('meta' in error)) return false;
  const meta = error.meta as {driverAdapterError?: {cause?: {originalCode?: unknown}}} | undefined;
  return String(meta?.driverAdapterError?.cause?.originalCode) === '1213';
}

export function requireMessengerEnabled() {
  requireFriendshipEnabled();
  if (process.env.MESSENGER_ENABLED !== 'true' || !['development','test'].includes(process.env.NODE_ENV ?? ''))
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
}
// PROD-02.10B
export function requireMessengerReadEnabled(): void {

  if (process.env.NODE_ENV !== "production") {

    requireMessengerEnabled();

    return;
  }

  if (
    process.env.FRIENDSHIP_ENABLED !== "true" ||
    process.env.MESSENGER_ENABLED !== "true" ||
    process.env.PROD_COMMUNITY_READ_ENABLED !== "true" ||
    process.env.PROD_MESSENGER_TRANSACTION_ENABLED !== "true" ||
    process.env.PROD_MESSENGER_READ_ENABLED !== "true"
  ) {

    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}

// PROD-03.2C.2
export function requireMessengerDirectWriteEnabled():void {
  if(process.env.NODE_ENV!=='production'){
    requireMessengerEnabled();
    return;
  }

  requireMessengerReadEnabled();

  if(process.env.PROD_MESSENGER_WRITE_ENABLED!=='true'){
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }
}

function messengerIdentity(actor: CommunityActor) {
  const uid = identity(actor);
  if (!requireCommunityActionIdentity(actor).principal.permissions.includes('message.use')) throw new CommunityError('FORBIDDEN');
  return uid;
}
// Keep irreversible effects outside work. A MySQL deadlock rolls back the
// entire transaction, so a retry must repeat its session and access checks.
async function runMessengerTransactionWithLock<T>(actor: CommunityActor, work: (tx: Prisma.TransactionClient, uid: bigint) => Promise<T>, lockMode:'UPDATE'|'SHARE',allowProductionDirectWrite=false): Promise<T> {
  const production = process.env.NODE_ENV === "production";

  // TiDB does not provide MySQL shared-lock semantics.
  // Retain authenticated session locking on production.
  const sessionLockMode = production
    ? 'UPDATE' as const
    : lockMode;

  // PROD-02.10A
  function requireTransactionEnabled() {

    if (!production) {

      requireMessengerEnabled();

      return;
    }

    if(lockMode!=="SHARE"){
      if(!allowProductionDirectWrite){
        throw new CommunityError(
          "COMMUNITY_SERVICE_UNAVAILABLE"
        );
      }

      requireMessengerDirectWriteEnabled();
      return;
    }

    requireMessengerReadEnabled();
  }


  for (let attempt = 0; attempt < 3; attempt++) {

    requireTransactionEnabled();
    const uid = messengerIdentity(actor);
    try {
      return await getPrismaClient().$transaction(async tx => {
        const fresh = await requireCommunityActionSession(tx,actor,sessionLockMode);
        if (messengerIdentity(fresh)!==uid || !await createFriendshipRepository(tx).eligible(uid,false)) throw new CommunityError('FORBIDDEN');
        const result = await work(tx,uid);
        if (
          messengerIdentity(
            await requireCommunityActionSession(tx,fresh,sessionLockMode)
          ) !== uid
        ) {
          throw new CommunityError("FORBIDDEN");
        }

        if (
          production &&
          !await createFriendshipRepository(tx)
            .eligible(uid, false)
        ) {
          throw new CommunityError("FORBIDDEN");
        }

        requireTransactionEnabled();

        return result;
      },{
        isolationLevel:production
          ?(lockMode==='UPDATE'?'ReadCommitted':'RepeatableRead')
          :'Serializable'
      });
    } catch (error: unknown) {
      if(!retryableMessengerDeadlock(error)){

if (
    process.env.NODE_ENV === 'production' &&
    error instanceof Error &&
    !(error instanceof CommunityError)
) {
    const failure = error as Error & {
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

    console.error('[PROD MESSENGER ERROR]', {
        name: safeCode(failure.name),
        code: safeCode(failure.code),
        databaseCode: safeCode(
            failure.meta?.driverAdapterError
                ?.cause?.originalCode
            ?? failure.meta?.code
        )
    });
}

        throw mapPostDatabaseError(error);
    }
      if (attempt===2) throw new CommunityError('CONFLICT');
      await delay(5*(attempt+1)+Math.floor(Math.random()*5));
    }
  }
  throw new CommunityError('CONFLICT');
}
export function runMessengerTransaction<T>(actor:CommunityActor,work:(tx:Prisma.TransactionClient,uid:bigint)=>Promise<T>):Promise<T>{
  return runMessengerTransactionWithLock(actor,work,'UPDATE');
}
// Read-only handlers retain Serializable authorization and acquire shared
// session locks, avoiding the opposite participants' X-own/S-peer cycle.
export function runMessengerReadTransaction<T>(actor:CommunityActor,work:(tx:Prisma.TransactionClient,uid:bigint)=>Promise<T>):Promise<T>{
  return runMessengerTransactionWithLock(actor,work,'SHARE');
}
export function runMessengerDirectWriteTransaction<T>(
  actor:CommunityActor,
  work:(tx:Prisma.TransactionClient,uid:bigint)=>Promise<T>
):Promise<T>{
  return runMessengerTransactionWithLock(
    actor,work,'UPDATE',true
  );
}

// Cooperating block, friendship and message operations
// must serialize their account-bound mutations.
export async function lockMessengerDirectPair(
  tx:Prisma.TransactionClient,
  uid:bigint,
  peerId:bigint
):Promise<void>{
  if(process.env.NODE_ENV!=='production')return;

  if(uid===peerId){
    throw new CommunityError('INVALID_REQUEST_BODY');
  }

  const locked=await tx.$queryRaw<{id:bigint}[]>`
    SELECT id
    FROM users
    WHERE id IN (${uid},${peerId})
      AND status='ACTIVE'
      AND deleted_at IS NULL
      AND email_verified_at IS NOT NULL
    ORDER BY id ASC
    FOR UPDATE
  `;

  if(locked.length!==2){
    throw new CommunityError('NOT_FOUND');
  }
}

// PROD-03.2C.2B
// Authorize the conversation before acquiring account locks,
// then repeat authorization against current committed data.
export async function requireLockedMessengerDirectConversation(
  tx:Prisma.TransactionClient,
  uid:bigint,
  conversationId:bigint
){
  const repo=createMessengerConversationRepository(tx);

  const before=await repo.detail(uid,conversationId);

  if(!before){
    throw new CommunityError('NOT_FOUND');
  }

  if(process.env.NODE_ENV!=='production'){
    return before;
  }

  await lockMessengerDirectPair(
    tx,
    uid,
    before.peerUserId
  );

  const current=await repo.detail(uid,conversationId);

  if(!current||current.peerUserId!==before.peerUserId){
    throw new CommunityError('NOT_FOUND');
  }

  return current;
}

export async function startDirectConversation(actor: CommunityActor, input: unknown) {
  const target = parseDirectStart(input);
  return runMessengerDirectWriteTransaction(actor,async(tx,uid)=>{
    const pair = canonicalPair(uid,target);
    if (!pair) throw new CommunityError('INVALID_REQUEST_BODY');

    await lockMessengerDirectPair(tx,uid,target);

    const friends = createFriendshipRepository(tx);
    if (await friends.blocked(uid,target) || !await friends.eligible(target,false) || (await friends.find(pair))?.status!=='ACCEPTED') throw new CommunityError('NOT_FOUND');
    const repo = createMessengerConversationRepository(tx);
    const existing = await repo.findPair(pair);
    const conversationId = existing?.conversation_id ?? await repo.create(uid,pair,new Date());
    if(existing)await tx.$executeRaw`UPDATE direct_conversation_pairs SET request_status='ACCEPTED',request_consent=FALSE,requested_by=${uid},requested_at=CURRENT_TIMESTAMP(3),responded_at=CURRENT_TIMESTAMP(3),version=version+1,updated_at=CURRENT_TIMESTAMP(3) WHERE conversation_id=${conversationId} AND request_status<>'ACCEPTED' AND version<18446744073709551615`;
    const row = await repo.detail(uid,conversationId);
    if (!row || row.peerUserId!==target) throw new CommunityError('NOT_FOUND');
    if (!existing) await tx.audit_logs.create({data:{actor_id:uid,entity_type:'CONVERSATION',entity_id:conversationId,action:'MESSENGER_DIRECT_CREATE',details:{type:'DIRECT'}},select:{id:true}});
    return {created:!existing,conversation:directConversationDto(row)};
  });
}
export async function getDirectConversation(actor: CommunityActor,input: unknown) {
  const id = parseDirectDetail(input);
  return runMessengerReadTransaction(actor,async(tx,uid)=>{
    const row = await createMessengerConversationRepository(tx).detail(uid,id);
    if (!row) throw new CommunityError('NOT_FOUND');
    return directConversationDto(row);
  });
}
export async function listDirectConversations(actor: CommunityActor,input: unknown) {
  const {limit,cursor} = parseDirectList(input);
  return runMessengerReadTransaction(actor,async(tx,uid)=>finishConversationPage(await createMessengerConversationRepository(tx).list(uid,cursor,limit+1),limit));
}

export async function listMessengerInbox(actor:CommunityActor,input:unknown){
  const parsed=inboxListSchema.safeParse(input);
  if(!parsed.success)throw new CommunityError('INVALID_REQUEST_BODY');
  const {limit=20,q='',cursor,view}=parsed.data;
  const before=cursor===undefined?null:decodeInboxCursor(cursor);
  if(cursor!==undefined&&!before)throw new CommunityError('INVALID_REQUEST_BODY');
  return runMessengerReadTransaction(actor,async(tx,uid)=>finishInboxPage(await createMessengerConversationRepository(tx).inbox(uid,before?.id??0n,before?.at??null,q,limit+1,view),limit));
}
