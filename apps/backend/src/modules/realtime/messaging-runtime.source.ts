import type { Prisma } from '../../generated/prisma/client.js';
import type { ReviewedConversationFixtureSource } from '../conversations/conversation-prisma-test.adapter.js';
import type { AdvancedActorFacts } from '../advanced/advanced-access.policy.js';
import {ADVANCED_TEST_DATABASE} from '../advanced/advanced-access.policy.js';
import {runtimeEnabled,parseManifest,manifestActor,manifestEmail,matchesManifest,type MessagingManifest} from './messaging-runtime.manifest.js';
function denied():never{throw Error('Conversation repository unavailable');}
export function currentMessagingManifest():MessagingManifest|null{return runtimeEnabled(process.env)?parseManifest(process.env.MESSAGING_TEST_MANIFEST_JSON,new Date()):null;}
export function createMessagingFixtureSource(m:MessagingManifest):ReviewedConversationFixtureSource{
 const owner=BigInt(m.ownerId),peer=BigInt(m.peerId),support=BigInt(m.supportId),pledge=BigInt(m.pledgeId),cid=BigInt(m.conversationId);
 async function eligible(tx:Prisma.TransactionClient,a:AdvancedActorFacts):Promise<boolean>{
  const current=currentMessagingManifest();if(!current||JSON.stringify(current)!==JSON.stringify(m)||!manifestActor(m,a.userId)||a.roles.includes('ADMIN'))return false;
  const db=await tx.$queryRaw<{database_name:string}[]>`SELECT DATABASE() AS database_name`;if(db.length!==1||db[0]?.database_name!==ADVANCED_TEST_DATABASE)return false;
  // No live accounts, even if IDs were accidentally copied to the manifest.
  const users=await tx.$queryRaw<{id:bigint;email:string;status:string;deleted_at:Date|null;email_verified_at:Date|null;is_admin:bigint|number}[]>`SELECT u.id,u.email,u.status,u.deleted_at,u.email_verified_at, EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.code='ADMIN') AS is_admin FROM users u WHERE u.id IN (${owner},${peer})`;
  if(users.length!==2||new Set(users.map(u=>u.id)).size!==2||!users.every(u=>u.email===manifestEmail(m,u.id)&&u.status==='ACTIVE'&&u.deleted_at===null&&u.email_verified_at instanceof Date&&u.email_verified_at<=new Date()&&(u.is_admin===0||u.is_admin===0n)))return false;
  // An explicitly reviewed, online-only fixture; no location, time, contact or real request text selected.
  const refs=await tx.$queryRaw<{id:bigint}[]>`SELECT s.id FROM support_requests s JOIN support_pledges p ON p.support_request_id=s.id WHERE s.id=${support} AND s.requester_id=${owner} AND s.status='APPROVED' AND s.title='MESSAGING_RUNTIME_FIXTURE' AND s.private_address IS NULL AND s.private_contact IS NULL AND s.media_id IS NULL AND s.needed_at IS NULL AND p.id=${pledge} AND p.pledger_id=${peer} AND p.organization_id IS NULL AND p.status='APPROVED' AND p.commitment_accepted_at IS NOT NULL AND p.preferred_location_id IS NULL AND p.preferred_start_at IS NULL AND p.preferred_end_at IS NULL LIMIT 2`;
  return refs.length===1&&refs[0]?.id===support;
 }
 return {allowsSession:eligible,async readScope(tx,a){if(!await eligible(tx,a))return denied();return {conversationIds:[cid],userIds:[owner,peer]};},async readEvidence(tx,a,s){if(!await eligible(tx,a)||!matchesManifest(m,s))return null;return {conversationId:cid,viewerId:a.userId,updatedAt:new Date(m.updatedAt),expiresAt:new Date(m.expiresAt),referenceKind:'SUPPORT',referenceId:support,activeMembers:[{userId:owner,joinedAt:new Date(m.ownerJoinedAt)},{userId:peer,joinedAt:new Date(m.peerJoinedAt)}],syntheticFixture:true,referenceAuthorized:true,supervisedConsentVerified:true};},async creationEvidence(){return null;}};
}
