// 11.3.1 — internal read-only repository. Not an HTTP authorization boundary.
// Caller MUST revalidate CommunityActionSession inside a Serializable transaction
// and construct actor and fixture scope on the server. Never accept these from HTTP.
import { ADVANCED_ID_LIMITS, ADVANCED_PAGINATION, CONVERSATION_STATUSES, CONVERSATION_MEMBER_ROLES } from '../advanced/advanced.constants.js';
import { ADVANCED_TEST_DATABASE, isAdvancedActorActive, type AdvancedActorFacts, type AdvancedAccountFacts, type AdvancedBlockFacts } from '../advanced/advanced-access.policy.js';
import type { ConversationRecord, ConversationMemberRecord, AdvancedPageQuery } from '../advanced/advanced.types.js';

// Narrow structural port of Prisma.TransactionClient.$queryRaw. No unsafe SQL.
// Actual generated-client assignability and SQL execution must be verified locally.
export interface ConversationReadTransaction {
  $queryRaw<T = unknown>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>;
}
export type ConversationFixtureScope = Readonly<{conversationIds:readonly bigint[]; userIds:readonly bigint[]}>;
export type ConversationCandidatePage = Readonly<{ids:readonly bigint[]; scanCursor:string|null}>;
export type ConversationSnapshot = Readonly<{
  conversation:ConversationRecord; members:readonly ConversationMemberRecord[];
  accounts:readonly AdvancedAccountFacts[]; blocks:readonly AdvancedBlockFacts[];
  completeMemberSnapshot:true;
}>;
const MAX_FIXTURES=100, MAX_MEMBERS=50;
function invalid():never {throw new TypeError('Invalid conversation repository input or projection');}
function denied():never {throw new Error('Conversation repository unavailable');}
function id(v:unknown):bigint {if(typeof v!=='bigint'||v<ADVANCED_ID_LIMITS.MIN||v>ADVANCED_ID_LIMITS.MAX)return invalid();return v;}
function nullableId(v:unknown):bigint|null{return v===null?null:id(v);}
function date(v:unknown):Date {if(!(v instanceof Date)||!Number.isFinite(v.getTime()))return invalid();return new Date(v.getTime());}
function nullableDate(v:unknown):Date|null{return v===null?null:date(v);}
function text(v:unknown):string {if(typeof v!=='string')return invalid();return v;}
function enumValue<T extends string>(v:unknown,values:readonly T[]):T {if(typeof v!=='string'||!values.includes(v as T))return invalid();return v as T;}
function flag(v:unknown):boolean {if(v===0||v===0n||v===false)return false;if(v===1||v===1n||v===true)return true;return invalid();}
function row(v:unknown):Record<string,unknown>{if(typeof v!=='object'||v===null||Array.isArray(v))return invalid();return v as Record<string,unknown>;}
function rows(v:unknown,max:number):Record<string,unknown>[] {if(!Array.isArray(v)||v.length>max)return invalid();return v.map(row);}
function ids(v:readonly bigint[],max:number):bigint[]{if(!Array.isArray(v)||v.length>max||!v.length)return invalid();const a=v.map(id);if(new Set(a).size!==a.length)return invalid();return a;}
function cursor(v:string|null):bigint|null {if(v===null)return null;if(typeof v!=='string'||!/^[1-9][0-9]{0,19}$/.test(v)||v.trim()!==v)return invalid();return id(BigInt(v));}
function mapConversation(r:Record<string,unknown>):ConversationRecord {
  const type=enumValue(r.type,['COORDINATION'] as const), status=enumValue(r.status,CONVERSATION_STATUSES);
  const c={id:id(r.id),createdBy:id(r.created_by),type,title:r.title===null?null:text(r.title),supportRequestId:nullableId(r.support_request_id),resourceRequestId:nullableId(r.resource_request_id),handoverId:nullableId(r.handover_id),status,createdAt:date(r.created_at),updatedAt:date(r.updated_at)};
  if([c.supportRequestId,c.resourceRequestId,c.handoverId].filter(x=>x!==null).length!==1||c.updatedAt<c.createdAt)return invalid();
  return c;
}
function mapMember(r:Record<string,unknown>):ConversationMemberRecord {
  const m={conversationId:id(r.conversation_id),userId:id(r.user_id),memberRole:enumValue(r.member_role,CONVERSATION_MEMBER_ROLES),joinedAt:date(r.joined_at),leftAt:nullableDate(r.left_at),lastReadAt:nullableDate(r.last_read_at),mutedUntil:nullableDate(r.muted_until)};
  if(m.leftAt!==null&&m.leftAt<m.joinedAt)return invalid();return m;
}
async function guard(tx:ConversationReadTransaction,a:AdvancedActorFacts,s:ConversationFixtureScope,now:Date){
  if(process.env.NODE_ENV!=='test'||process.env.CONVERSATION_MANAGEMENT_ENABLED!=='true'||!isAdvancedActorActive(a,now)||a.roles.includes('ADMIN')||!a.permissions.includes('message.use'))return denied();
  const conversationIds=ids(s.conversationIds,MAX_FIXTURES),userIds=ids(s.userIds,MAX_FIXTURES),viewer=id(a.userId);
  if(!userIds.includes(viewer))return denied();
  const db=rows(await tx.$queryRaw`SELECT DATABASE() AS database_name`,1);
  if(db.length!==1||db[0]?.database_name!==ADVANCED_TEST_DATABASE)return denied();
  return {conversationIds,userIds,viewer};
}
// IDs only. Cursor is an INTERNAL scan marker, not a public API page cursor.
// Query service must filter every candidate using full policy and handle hidden rows.
export async function readConversationCandidatePage(tx:ConversationReadTransaction,a:AdvancedActorFacts,s:ConversationFixtureScope,q:AdvancedPageQuery,now:Date):Promise<ConversationCandidatePage>{
  const limit=q.limit,before=cursor(q.cursor);
  if(!Number.isInteger(limit)||limit<1||limit>ADVANCED_PAGINATION.MAX_LIMIT)return invalid();
  const g=await guard(tx,a,s,now);
  if(before!==null&&!g.conversationIds.includes(before))return invalid();
  const fixtureJson=JSON.stringify(g.conversationIds.map(x=>x.toString()));
  // JSON_TABLE receives a bound JSON parameter, not an interpolated SQL fragment.
  const found=rows(await tx.$queryRaw`
    SELECT c.id FROM conversations c
    JOIN conversation_members m ON m.conversation_id=c.id
    JOIN JSON_TABLE(${fixtureJson}, '$[*]' COLUMNS (fixture_id VARCHAR(20) PATH '$')) f
      ON c.id=CAST(f.fixture_id AS UNSIGNED)
    WHERE m.user_id=${g.viewer} AND m.left_at IS NULL AND c.type='COORDINATION'
      AND (${before} IS NULL OR c.id < ${before})
    ORDER BY c.id DESC LIMIT ${limit+1}`,limit+1).map(r=>id(r.id));
  if(found.some((v,i)=>!g.conversationIds.includes(v)||(before!==null&&v>=before)||(i>0&&v>=found[i-1]!)))return invalid();
  const page=found.slice(0,limit);
  return {ids:page,scanCursor:found.length>limit?page[page.length-1]!.toString():null};
}
// Full member snapshot including former members, required for policy. No messages,
// secrets, email addresses, phone numbers or profiles are selected.
export async function loadConversationSnapshot(tx:ConversationReadTransaction,a:AdvancedActorFacts,s:ConversationFixtureScope,conversationId:bigint,now:Date):Promise<ConversationSnapshot|null>{
  const requested=id(conversationId),g=await guard(tx,a,s,now);
  if(!g.conversationIds.includes(requested))return null;
  const candidates=rows(await tx.$queryRaw`
    SELECT c.id,c.created_by,c.type,c.title,c.support_request_id,c.resource_request_id,c.handover_id,c.status,c.created_at,c.updated_at
    FROM conversations c JOIN conversation_members m ON m.conversation_id=c.id
    WHERE c.id=${requested} AND m.user_id=${g.viewer} AND m.left_at IS NULL AND c.type='COORDINATION' LIMIT 2`,2);
  if(!candidates.length)return null;if(candidates.length!==1)return invalid();
  const c=mapConversation(candidates[0]!);if(c.id!==requested||!g.userIds.includes(c.createdBy))return invalid();
  const memberRows=rows(await tx.$queryRaw`
    SELECT m.conversation_id,m.user_id,m.member_role,m.joined_at,m.left_at,m.last_read_at,m.muted_until,
           u.id AS account_id,u.status AS account_status,u.deleted_at AS account_deleted_at,u.email_verified_at,
           EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${g.viewer} AND b.blocked_id=m.user_id)
                  OR (b.blocker_id=m.user_id AND b.blocked_id=${g.viewer})) AS blocked
    FROM conversation_members m LEFT JOIN users u ON u.id=m.user_id
    WHERE m.conversation_id=${requested} ORDER BY m.user_id ASC LIMIT ${MAX_MEMBERS+1}`,MAX_MEMBERS+1);
  if(memberRows.length>MAX_MEMBERS)return null; // never treat a truncated snapshot as complete
  const members=memberRows.map(mapMember);
  if(!members.some(m=>m.userId===g.viewer&&m.leftAt===null))return null;
  if(new Set(members.map(m=>m.userId)).size!==members.length||members.some(m=>m.conversationId!==requested||!g.userIds.includes(m.userId)))return null;
  const accounts:AdvancedAccountFacts[]=memberRows.map((r,i)=>{
    const accountId=id(r.account_id);if(accountId!==members[i]!.userId)return invalid();
    const verified=nullableDate(r.email_verified_at);
    return {id:accountId,status:text(r.account_status),deletedAt:nullableDate(r.account_deleted_at),emailVerified:verified!==null&&verified<=now};
  });
  const blocks:AdvancedBlockFacts[]=memberRows.flatMap((r,i)=>{const target=members[i]!.userId;const blocked=flag(r.blocked);return target===g.viewer?[]:[{viewerId:g.viewer,targetId:target,blockedInEitherDirection:blocked}];});
  // Do not fabricate referenceAuthorized, supervisedConsentVerified or syntheticFixture.
  // The next service task must verify these independently and apply canReadConversation.
  return {conversation:c,members,accounts,blocks,completeMemberSnapshot:true};
}
