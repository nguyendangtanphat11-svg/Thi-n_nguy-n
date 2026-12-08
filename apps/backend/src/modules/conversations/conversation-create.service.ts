// 11.3.3 — INTERNAL synthetic-fixture creation only. No HTTP, no live adapter.
// Runner must revalidate requireCommunityActionSession and use one Serializable
// transaction with rollback on ANY error. Manifest must come from independent
// synthetic fixture supervision/consent review, not request fields or DB membership.
import { ADVANCED_ID_LIMITS as I } from '../advanced/advanced.constants.js';
import { ADVANCED_TEST_DATABASE, isAdvancedActorActive, type AdvancedActorFacts } from '../advanced/advanced-access.policy.js';
import { toConversationDto, toOwnConversationMembershipDto } from '../advanced/advanced.dto.js';
import type { ConversationReadTransaction } from './conversation.repository.js';
import type { ConversationQueryDetail } from './conversation-query.service.js';
import type { ConversationRecord, ConversationMemberRecord } from '../advanced/advanced.types.js';
export interface ConversationCreateTransaction extends ConversationReadTransaction {
  $executeRaw(query:TemplateStringsArray,...values:unknown[]):Promise<number>;
}
export type SyntheticSupportCreationEvidence = Readonly<{
  referenceId:bigint; ownerId:bigint; participantId:bigint; expiresAt:Date;
  syntheticFixture:true; referenceAuthorized:true; supervisedConsentVerified:true;
  onlineOnly:true;
}>;
export type AuthorizedConversationCreation = Readonly<{
  tx:ConversationCreateTransaction; actor:AdvancedActorFacts; now:Date;
  // Only an independently reviewed server manifest may provide this evidence.
  resolveEvidence:(referenceId:bigint)=>Promise<SyntheticSupportCreationEvidence|null>;
}>;
export interface ConversationCreateRunner {
  withAuthorizedWrite<T>(work:(context:AuthorizedConversationCreation)=>Promise<T>):Promise<T>;
}
const title='Hội thoại điều phối (kiểm thử)';
function denied():never {throw new Error('Conversation creation unavailable');}
function invalid():never {throw new TypeError('Invalid synthetic conversation request');}
function id(v:unknown):v is bigint {return typeof v==='bigint'&&v>=I.MIN&&v<=I.MAX;}
function date(v:unknown):v is Date {return v instanceof Date&&Number.isFinite(v.getTime());}
function enabled(){if(process.env.NODE_ENV!=='test'||process.env.CONVERSATION_MANAGEMENT_ENABLED!=='true'||process.env.CONVERSATION_CREATION_TEST_ENABLED!=='true')denied();}
function context(c:AuthorizedConversationCreation){enabled();if(!isAdvancedActorActive(c.actor,c.now)||c.actor.roles.includes('ADMIN')||!c.actor.permissions.includes('message.use'))denied();}
function rows(v:unknown,max:number):Record<string,unknown>[] {if(!Array.isArray(v)||v.length>max||v.some(r=>!r||typeof r!=='object'||Array.isArray(r)))return denied();return v as Record<string,unknown>[];}
function one(v:unknown):Record<string,unknown>{const a=rows(v,1);if(a.length!==1)return denied();return a[0]!;}
function affected(v:number){if(v!==1)denied();}
function validEvidence(e:SyntheticSupportCreationEvidence|null,referenceId:bigint,actorId:bigint,now:Date):e is SyntheticSupportCreationEvidence {
  return !!e&&e.referenceId===referenceId&&e.ownerId===actorId&&id(e.participantId)&&e.participantId!==actorId&&date(e.expiresAt)&&e.expiresAt>now&&e.syntheticFixture===true&&e.referenceAuthorized===true&&e.supervisedConsentVerified===true&&e.onlineOnly===true;
}
export function createControlledConversationService(runner:ConversationCreateRunner){
  return {async create(input:unknown):Promise<ConversationQueryDetail>{
    enabled();
    if(!input||typeof input!=='object'||Array.isArray(input))return invalid();
    const q=input as Record<string,unknown>;
    // SUPPORT only for the initial fixture. No arbitrary participant, title or status.
    if(Object.keys(q).length!==2||q.referenceType!=='SUPPORT'||typeof q.referenceId!=='string'||!/^[1-9][0-9]{0,19}$/.test(q.referenceId)||q.referenceId.trim()!==q.referenceId)return invalid();
    const ref=BigInt(q.referenceId);if(!id(ref))return invalid();
    return runner.withAuthorizedWrite(async c=>{
      context(c);const {tx}=c;const actorId=c.actor.userId;
      if(one(await tx.$queryRaw`SELECT DATABASE() AS database_name`).database_name!==ADVANCED_TEST_DATABASE)return denied();
      // Resolve independent evidence before touching a resource, then recheck after locking it.
      const e=await c.resolveEvidence(ref);context(c);if(!validEvidence(e,ref,actorId,c.now))return denied();
      const peer=e.participantId;
      const parent=one(await tx.$queryRaw`SELECT id FROM support_requests WHERE id=${ref} FOR UPDATE`);
      if(parent.id!==ref)return denied();
      const fresh=await c.resolveEvidence(ref);context(c);
      if(!validEvidence(fresh,ref,actorId,c.now)||fresh.participantId!==peer)return denied();
      const accounts=rows(await tx.$queryRaw`SELECT id,status,deleted_at,email_verified_at FROM users WHERE id IN (${actorId},${peer}) ORDER BY id ASC FOR UPDATE`,2);
      if(accounts.length!==2||new Set(accounts.map(r=>r.id)).size!==2||!accounts.every(r=>(r.id===actorId||r.id===peer)&&r.status==='ACTIVE'&&r.deleted_at===null&&date(r.email_verified_at)&&r.email_verified_at<=c.now))return denied();
      const block=one(await tx.$queryRaw`SELECT EXISTS(SELECT 1 FROM user_blocks WHERE (blocker_id=${actorId} AND blocked_id=${peer}) OR (blocker_id=${peer} AND blocked_id=${actorId})) AS blocked`);
      if(block.blocked!==0&&block.blocked!==0n&&block.blocked!==false)return denied();
      // Parent lock serializes cooperating creation paths. No schema-level unique key.
      // Reject ANY prior conversation for this fixture reference, even closed ones.
      if(rows(await tx.$queryRaw`SELECT id FROM conversations WHERE support_request_id=${ref} LIMIT 1`,1).length)return denied();
      context(c);
      const now=new Date(c.now.getTime());
      affected(await tx.$executeRaw`INSERT INTO conversations (created_by,type,title,support_request_id,status,created_at,updated_at) VALUES (${actorId},'COORDINATION',${title},${ref},'ACTIVE',${now},${now})`);
      const generated=one(await tx.$queryRaw`SELECT LAST_INSERT_ID() AS id`).id;
      if(!id(generated))return denied();
      affected(await tx.$executeRaw`INSERT INTO conversation_members (conversation_id,user_id,member_role,joined_at) VALUES (${generated},${actorId},'OWNER',${now})`);
      affected(await tx.$executeRaw`INSERT INTO conversation_members (conversation_id,user_id,member_role,joined_at) VALUES (${generated},${peer},'MEMBER',${now})`);
      affected(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,action,entity_type,entity_id) VALUES (${actorId},'CONVERSATION_TEST_CREATE','CONVERSATION',${generated})`);
      context(c);
      const r:ConversationRecord={id:generated,createdBy:actorId,type:'COORDINATION',title,supportRequestId:ref,resourceRequestId:null,handoverId:null,status:'ACTIVE',createdAt:now,updatedAt:now};
      const m:ConversationMemberRecord={conversationId:generated,userId:actorId,memberRole:'OWNER',joinedAt:now,leftAt:null,lastReadAt:null,mutedUntil:null};
      return {conversation:toConversationDto(r,m,actorId),membership:toOwnConversationMembershipDto(m,actorId)};
    });
  }};
}
