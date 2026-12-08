// 11.3.2 — internal synthetic-fixture query service, no HTTP registration.
// The transaction runner and evidence resolver are trusted server-only ports.
// Never implement them by copying request claims or assuming a foreign key implies consent.
import { ADVANCED_ID_LIMITS, ADVANCED_PAGINATION } from '../advanced/advanced.constants.js';
import { ADVANCED_TEST_DATABASE, canReadConversation, isAdvancedActorActive, type AdvancedActorFacts } from '../advanced/advanced-access.policy.js';
import { toConversationDto, toOwnConversationMembershipDto } from '../advanced/advanced.dto.js';
import type { AdvancedPageQuery } from '../advanced/advanced.types.js';
import type { AdvancedPageDto, ConversationDto, OwnConversationMembershipDto } from '../advanced/advanced.contracts.js';
import { readConversationCandidatePage, loadConversationSnapshot, type ConversationFixtureScope, type ConversationReadTransaction, type ConversationSnapshot } from './conversation.repository.js';

export type ConversationQueryDetail = Readonly<{conversation:ConversationDto; membership:OwnConversationMembershipDto}>;
// Evidence must come from an independently reviewed synthetic fixture manifest
// and current workflow check, within the same authorized transaction.
export type ConversationFixtureEvidence = Readonly<{
  conversationId:bigint; viewerId:bigint; updatedAt:Date; expiresAt:Date;
  referenceKind:'SUPPORT'|'RESOURCE'|'HANDOVER'; referenceId:bigint;
  activeMembers:readonly Readonly<{userId:bigint; joinedAt:Date}>[];
  syntheticFixture:true; referenceAuthorized:true; supervisedConsentVerified:true;
}>;
export type AuthorizedConversationRead = Readonly<{
  tx:ConversationReadTransaction; actor:AdvancedActorFacts; scope:ConversationFixtureScope; now:Date;
  resolveEvidence?:(snapshot:ConversationSnapshot)=>Promise<ConversationFixtureEvidence|null>;
}>;
// Future production adapter MUST run requireCommunityActionSession with the real
// Prisma transaction before constructing actor/scope, use Serializable isolation,
// and never expose this callback or the resolver to request data. No adapter is
// installed in this subtask. Missing independent evidence always hides rows.
export interface ConversationReadRunner {
  withAuthorizedRead<T>(work:(context:AuthorizedConversationRead)=>Promise<T>):Promise<T>;
}
function invalid():never {throw new TypeError('Invalid conversation query');}
function unavailable():never {throw new Error('Conversation query unavailable');}
function validId(v:unknown):v is bigint {return typeof v==='bigint'&&v>=ADVANCED_ID_LIMITS.MIN&&v<=ADVANCED_ID_LIMITS.MAX;}
function time(v:unknown):v is Date {return v instanceof Date&&Number.isFinite(v.getTime());}
function equalTime(a:unknown,b:unknown):boolean {return time(a)&&time(b)&&a.getTime()===b.getTime();}
function parseId(v:unknown):bigint {if(typeof v!=='string'||!/^[1-9][0-9]{0,19}$/.test(v)||v.trim()!==v)return invalid();const id=BigInt(v);if(!validId(id))return invalid();return id;}
function enabled():void {if(process.env.NODE_ENV!=='test'||process.env.CONVERSATION_MANAGEMENT_ENABLED!=='true')unavailable();}
function checkContext(c:AuthorizedConversationRead):void {
  enabled();if(!isAdvancedActorActive(c.actor,c.now)||c.actor.roles.includes('ADMIN')||!c.actor.permissions.includes('message.use'))unavailable();
}
export function evidenceMatches(c:AuthorizedConversationRead,s:ConversationSnapshot,e:ConversationFixtureEvidence|null):boolean {
  if(!e||e.syntheticFixture!==true||e.referenceAuthorized!==true||e.supervisedConsentVerified!==true||e.conversationId!==s.conversation.id||e.viewerId!==c.actor.userId||!equalTime(e.updatedAt,s.conversation.updatedAt)||!time(e.expiresAt)||e.expiresAt<=c.now||!validId(e.referenceId))return false;
  const r=s.conversation;
  if(!((e.referenceKind==='SUPPORT'&&r.supportRequestId===e.referenceId)||(e.referenceKind==='RESOURCE'&&r.resourceRequestId===e.referenceId)||(e.referenceKind==='HANDOVER'&&r.handoverId===e.referenceId)))return false;
  const active=s.members.filter(m=>m.leftAt===null);
  return Array.isArray(e.activeMembers)&&e.activeMembers.length===active.length&&new Set(e.activeMembers.map(m=>m.userId)).size===active.length&&active.every(m=>e.activeMembers.some(x=>x.userId===m.userId&&equalTime(x.joinedAt,m.joinedAt)));
}
async function visible(c:AuthorizedConversationRead,id:bigint):Promise<ConversationQueryDetail|null>{
  const s=await loadConversationSnapshot(c.tx,c.actor,c.scope,id,c.now);
  if(!s||!c.resolveEvidence)return null;
  const evidence=await c.resolveEvidence(s);
  checkContext(c);
  if(!evidenceMatches(c,s,evidence))return null;
  // Repository verifies actual SELECT DATABASE() before returning a snapshot.
  if(!canReadConversation(c.actor,{...s,test:{nodeEnv:'test',databaseName:ADVANCED_TEST_DATABASE,syntheticFixture:true},referenceAuthorized:true,supervisedConsentVerified:true},c.now))return null;
  const member=s.members.find(m=>m.userId===c.actor.userId&&m.leftAt===null);
  if(!member)return null;
  // Do not expose arbitrary stored titles, participant IDs or linked resource IDs.
  return {conversation:toConversationDto({...s.conversation,title:'Hội thoại điều phối (kiểm thử)'},member,c.actor.userId),membership:toOwnConversationMembershipDto(member,c.actor.userId)};
}
export function createConversationQueryService(runner:ConversationReadRunner){
  return {
    async list(query:AdvancedPageQuery):Promise<AdvancedPageDto<ConversationDto>>{
      const limit=query.limit, cursor=query.cursor===null?null:parseId(query.cursor);
      if(!Number.isInteger(limit)||limit<1||limit>ADVANCED_PAGINATION.MAX_LIMIT)return invalid();
      enabled();
      return runner.withAuthorizedRead(async c=>{
        checkContext(c);
        // A synthetic fixture scope is bounded to 100. Scan all candidates and
        // filter before paging; never leak an internal scan cursor or hidden count.
        const page=await readConversationCandidatePage(c.tx,c.actor,c.scope,{limit:ADVANCED_PAGINATION.MAX_LIMIT,cursor:null},c.now);
        if(page.scanCursor!==null)return unavailable();
        const allowed:ConversationDto[]=[];
        for(const id of page.ids){const item=await visible(c,id);if(item)allowed.push(item.conversation);}
        checkContext(c);
        const start=cursor===null?0:allowed.findIndex(x=>x.id===cursor.toString())+1;
        // Invalid, stale and concealed cursors all return the same empty page.
        if(cursor!==null&&start===0)return {items:[],nextCursor:null};
        const items=allowed.slice(start,start+limit);
        return {items,nextCursor:start+items.length<allowed.length?items[items.length-1]!.id:null};
      });
    },
    async detail(conversationId:string):Promise<ConversationQueryDetail|null>{
      const id=parseId(conversationId);enabled();
      return runner.withAuthorizedRead(async c=>{checkContext(c);const result=await visible(c,id);checkContext(c);return result;});
    },
  };
}
