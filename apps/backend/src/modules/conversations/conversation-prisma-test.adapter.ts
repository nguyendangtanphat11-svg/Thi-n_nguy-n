// 11.3.5 — isolated transaction bridge; no runtime provider, route mounting or
// environment activation. Never derive synthetic supervision from DB membership.
import { getPrismaClient } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { requireCommunityActionSession } from '../community/community-action-session.repository.js';
import type { SessionPrincipal } from '../auth/session.repository.js';
import { ADVANCED_TEST_DATABASE, isAdvancedActorActive, type AdvancedActorFacts, type AdvancedRole } from '../advanced/advanced-access.policy.js';
import { isAdvancedApiId } from '../advanced/advanced-validation.rules.js';
import { conversationHttpEnabled, type ConversationRunners } from './conversation-http.controller.js';
import type { ConversationFixtureScope, ConversationSnapshot } from './conversation.repository.js';
import type { ConversationFixtureEvidence } from './conversation-query.service.js';
import type { SyntheticSupportCreationEvidence } from './conversation-create.service.js';

// Implement only with a separately reviewed, server-managed synthetic manifest
// and current workflow checks in the SAME transaction. No such source is
// provided by this package. In particular, never accept client-supplied proof,
// copy the snapshot as proof, or infer consent from a relation or role.
export interface ReviewedConversationFixtureSource {
  allowsSession(tx:Prisma.TransactionClient,actor:AdvancedActorFacts):Promise<boolean>;
  readScope(tx:Prisma.TransactionClient,actor:AdvancedActorFacts):Promise<ConversationFixtureScope>;
  readEvidence(tx:Prisma.TransactionClient,actor:AdvancedActorFacts,snapshot:ConversationSnapshot):Promise<ConversationFixtureEvidence|null>;
  creationEvidence(tx:Prisma.TransactionClient,actor:AdvancedActorFacts,referenceId:bigint):Promise<SyntheticSupportCreationEvidence|null>;
}
function denied():never{throw new Error('Conversation repository unavailable');}
function nonAdminRole(r:string):r is AdvancedRole{return ['USER','VOLUNTEER','SPONSOR','COORDINATOR'].includes(r);}
async function freshActor(tx:Prisma.TransactionClient,principal:SessionPrincipal,now:Date):Promise<AdvancedActorFacts>{
  const {principal:p}=await requireCommunityActionSession(tx,{kind:'AUTHENTICATED',principal});
  if(!isAdvancedApiId(p.user.id)||!isAdvancedApiId(p.session.id)||p.user.id!==principal.user.id||p.session.id!==principal.session.id||!p.user.roles.every(nonAdminRole))return denied();
  const id=BigInt(p.user.id);
  const accounts=await tx.$queryRaw<unknown>`SELECT id,status,deleted_at,email_verified_at FROM users WHERE id=${id} LIMIT 2`;
  if(!Array.isArray(accounts)||accounts.length!==1||typeof accounts[0]!=='object'||accounts[0]===null)return denied();
  const r=accounts[0] as Record<string,unknown>;
  if(r.id!==id||r.status!=='ACTIVE'||r.deleted_at!==null||!(r.email_verified_at instanceof Date)||!Number.isFinite(r.email_verified_at.getTime())||r.email_verified_at>now)return denied();
  const actor:AdvancedActorFacts={userId:id,sessionId:BigInt(p.session.id),accountStatus:'ACTIVE',deletedAt:null,emailVerified:p.user.emailVerified===true,sessionExpiresAt:new Date(p.session.expiresAt),sessionRevokedAt:null,sessionPolicyPassed:true,roles:p.user.roles.filter(nonAdminRole),permissions:[...p.permissions],adminMfaVerified:false};
  if(!isAdvancedActorActive(actor,now)||!actor.permissions.includes('message.use'))return denied();
  return actor;
}
export function createConversationPrismaTestRunnerFactory(source:ReviewedConversationFixtureSource):(principal:SessionPrincipal)=>ConversationRunners{
  if(!conversationHttpEnabled()||!source||typeof source.allowsSession!=='function'||typeof source.readScope!=='function'||typeof source.readEvidence!=='function'||typeof source.creationEvidence!=='function')return denied();
  return principal=>{
    async function run<T>(work:(tx:Prisma.TransactionClient,actor:AdvancedActorFacts,now:Date)=>Promise<T>):Promise<T>{
      if(!conversationHttpEnabled())return denied();
      return getPrismaClient().$transaction(async tx=>{
        if(!conversationHttpEnabled())return denied();
        const db=await tx.$queryRaw<unknown>`SELECT DATABASE() AS database_name`;
        if(!Array.isArray(db)||db.length!==1||db[0]?.database_name!==ADVANCED_TEST_DATABASE)return denied();
        const now=new Date();
        const actor=await freshActor(tx,principal,now);
        if(await source.allowsSession(tx,actor)!==true)return denied();
        const result=await work(tx,actor,now);
        // Recheck session/manifest before returning from the transaction. Any
        // failure throws, so Prisma must roll back all writes, including audit.
        if(!conversationHttpEnabled())return denied();
        const current=await freshActor(tx,principal,new Date());
        if(current.userId!==actor.userId||current.sessionId!==actor.sessionId||await source.allowsSession(tx,current)!==true)return denied();
        return result;
      },{isolationLevel:'Serializable'});
    }
    const read:ConversationRunners['read']={withAuthorizedRead:work=>run(async(tx,actor,now)=>{
      const scope=await source.readScope(tx,actor);
      return work({tx,actor,scope,now,resolveEvidence:snapshot=>source.readEvidence(tx,actor,snapshot)});
    })};
    const create:ConversationRunners['create']={withAuthorizedWrite:work=>run((tx,actor,now)=>work({tx,actor,now,resolveEvidence:referenceId=>source.creationEvidence(tx,actor,referenceId)}))};
    const lifecycle:ConversationRunners['lifecycle']={withAuthorizedWrite:work=>run(async(tx,actor,now)=>{
      const scope=await source.readScope(tx,actor);
      return work({tx,actor,scope,now,resolveEvidence:snapshot=>source.readEvidence(tx,actor,snapshot)});
    })};
    return {read,create,lifecycle};
  };
}
