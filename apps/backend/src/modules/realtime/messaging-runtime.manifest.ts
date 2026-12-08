// Local synthetic UAT only. A reviewed manifest is configured by the test operator,
// never supplied by a browser, inferred from membership or automatically generated.
import {isAdvancedApiId as id,isAdvancedTimestamp as stamp} from '../advanced/advanced-validation.rules.js';
export type MessagingManifest=Readonly<{conversationId:string;supportId:string;pledgeId:string;ownerId:string;peerId:string;updatedAt:string;ownerJoinedAt:string;peerJoinedAt:string;expiresAt:string}>;
const keys=['conversationId','supportId','pledgeId','ownerId','peerId','updatedAt','ownerJoinedAt','peerJoinedAt','expiresAt'] as const;
export function runtimeEnabled(e:Readonly<Record<string,string|undefined>>):boolean{
 return e.NODE_ENV==='test'&&['MESSAGING_RUNTIME_TEST_ENABLED','CONVERSATION_MANAGEMENT_ENABLED','CONVERSATION_HTTP_TEST_ENABLED','MESSAGE_MANAGEMENT_ENABLED','MESSAGE_HTTP_TEST_ENABLED'].every(k=>e[k]==='true')&&e.CONVERSATION_CREATION_TEST_ENABLED!=='true'&&e.MESSAGE_ATTACHMENT_ENABLED!=='true';
}
export function parseManifest(raw:unknown,now:Date):MessagingManifest|null{
 if(typeof raw!=='string'||raw.length>2048||!Number.isFinite(now.getTime()))return null;
 try{const x:unknown=JSON.parse(raw);if(!x||typeof x!=='object'||Array.isArray(x))return null;const r=x as Record<string,unknown>;
 if(Object.keys(r).length!==keys.length||!keys.every(k=>Object.hasOwn(r,k))||!keys.slice(0,5).every(k=>id(r[k]))||!keys.slice(5).every(k=>stamp(r[k]))||r.ownerId===r.peerId)return null;
 const m=r as MessagingManifest;const end=Date.parse(m.expiresAt);if(end<=now.getTime()||end-now.getTime()>86400000||[m.updatedAt,m.ownerJoinedAt,m.peerJoinedAt].some(v=>Date.parse(v)>now.getTime()))return null;
 return Object.freeze({...m});}catch{return null;}
}
export function manifestActor(m:MessagingManifest,userId:bigint):boolean{return userId.toString()===m.ownerId||userId.toString()===m.peerId;}
export function manifestEmail(m:MessagingManifest,userId:bigint):string|null{return userId.toString()===m.ownerId?'messaging-owner@example.invalid':userId.toString()===m.peerId?'messaging-peer@example.invalid':null;}
export type ManifestMember=Readonly<{userId:bigint;joinedAt:Date;leftAt:Date|null;memberRole:string}>;
export function matchesManifest(m:MessagingManifest,s:{conversation:{id:bigint;createdBy:bigint;supportRequestId:bigint|null;resourceRequestId:bigint|null;handoverId:bigint|null;updatedAt:Date;status:string;type:string};members:readonly ManifestMember[]}):boolean{
 const c=s.conversation;return String(c.id)===m.conversationId&&String(c.createdBy)===m.ownerId&&String(c.supportRequestId)===m.supportId&&c.resourceRequestId===null&&c.handoverId===null&&c.status==='ACTIVE'&&c.type==='COORDINATION'&&c.updatedAt.getTime()===Date.parse(m.updatedAt)&&s.members.length===2&&s.members.every(v=>v.leftAt===null)&&s.members.some(v=>String(v.userId)===m.ownerId&&v.memberRole==='OWNER'&&v.joinedAt.getTime()===Date.parse(m.ownerJoinedAt))&&s.members.some(v=>String(v.userId)===m.peerId&&v.memberRole==='MEMBER'&&v.joinedAt.getTime()===Date.parse(m.peerJoinedAt));
}
