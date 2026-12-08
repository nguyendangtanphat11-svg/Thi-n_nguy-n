import {ADVANCED_ID_LIMITS} from '../advanced/advanced.constants.js';
import {isAdvancedActorActive,canReadOwnNovaConversation,canReadOwnNovaMessage,type AdvancedActorFacts} from '../advanced/advanced-access.policy.js';
import {toNovaConversationDto,toNovaMessageDto,toAdvancedPageDto} from '../advanced/advanced.dto.js';
import {isAdvancedApiId} from '../advanced/advanced-validation.rules.js';
import type {NovaConversationRecord,NovaMessageRecord} from '../advanced/advanced.types.js';
import {NOVA_GUIDES,buildNovaContext,isNovaTitle,classifyNovaFixture} from './nova-fixture.provider.js';
import {NovaFixtureError,type NovaFixtureRepository,type NovaFixtureState} from './nova-fixture.repository.js';
const invalid=():never=>{throw new NovaFixtureError('INVALID');};const deny=():never=>{throw new NovaFixtureError('UNAVAILABLE');};
const id=(v:unknown)=>isAdvancedApiId(v)?BigInt(v):invalid();
function gate(a:AdvancedActorFacts,n:Date){if(!isAdvancedActorActive(a,n)||a.roles.includes('ADMIN')||![1n,2n].includes(a.userId))deny();}
function takeId(next:bigint,rows:readonly {id:bigint}[]){if(next<1n||next>ADVANCED_ID_LIMITS.MAX||rows.some(r=>r.id===next))return deny();return next;}
function validParent(r:NovaConversationRecord,a:AdvancedActorFacts,n:Date){return canReadOwnNovaConversation(a,r,n)&&r.createdAt<=n&&(r.title===null||isNovaTitle(r.title));}
function parent(s:NovaFixtureState,a:AdvancedActorFacts,v:unknown,n:Date){const i=id(v),rows=s.conversations.filter(r=>r.id===i&&validParent(r,a,n));return rows.length===1?rows[0]!:deny();}
function page<T extends {id:bigint},D extends {id:string}>(rows:T[],limit:number,cursor:string|null,map:(r:T)=>D){if(!Number.isInteger(limit)||limit<1||limit>100||(cursor!==null&&!isAdvancedApiId(cursor)))return invalid();const sorted=rows.slice().sort((a,b)=>a.id>b.id?-1:a.id<b.id?1:0);if(cursor!==null&&!sorted.some(r=>r.id.toString()===cursor))return {items:[],nextCursor:null};const eligible=cursor===null?sorted:sorted.filter(r=>r.id<BigInt(cursor));const items=eligible.slice(0,limit);return toAdvancedPageDto({items,nextCursor:eligible.length>limit?items.at(-1)!.id.toString():null},map);}
const cv=(r:NovaConversationRecord,a:AdvancedActorFacts)=>({...toNovaConversationDto(r,a.userId),previewOnly:true as const});
const msg=(r:NovaMessageRecord,p:NovaConversationRecord,a:AdvancedActorFacts)=>({...toNovaMessageDto(r,p,a.userId),previewOnly:true as const});
function allowedMessage(r:NovaMessageRecord,p:NovaConversationRecord,a:AdvancedActorFacts,n:Date){return canReadOwnNovaMessage(a,r,p,n)&&Object.values(NOVA_GUIDES).some(g=>r.content===(r.sender==='USER'?g.question:g.answer));}
export function createNovaFixtureService(repo:NovaFixtureRepository,clock:()=>Date){const now=()=>{const n=clock();if(!(n instanceof Date)||!Number.isFinite(n.getTime()))return invalid();return new Date(n);};return Object.freeze({
 create:(a:AdvancedActorFacts,title:unknown)=>repo.run(s=>{const n=now();gate(a,n);if(title!==null&&!isNovaTitle(title))return invalid();const i=takeId(s.nextConversationId,s.conversations);const r:NovaConversationRecord={id:i,userId:a.userId,title,deletedAt:null,createdAt:n};s.nextConversationId=i+1n;s.conversations.push(r);return cv(r,a);}),
 list:(a:AdvancedActorFacts,limit:number,cursor:string|null)=>repo.run(s=>{const n=now();gate(a,n);return page(s.conversations.filter(r=>validParent(r,a,n)),limit,cursor,r=>cv(r,a));}),
 rename:(a:AdvancedActorFacts,v:unknown,title:unknown)=>repo.run(s=>{const n=now();gate(a,n);const r=parent(s,a,v,n);if(title!==null&&!isNovaTitle(title))return invalid();const updated={...r,title};s.conversations=s.conversations.map(x=>x.id===r.id?updated:x);return cv(updated,a);}),
 remove:(a:AdvancedActorFacts,v:unknown)=>repo.run(s=>{const n=now();gate(a,n);const r=parent(s,a,v,n);s.conversations=s.conversations.map(x=>x.id===r.id?{...r,deletedAt:n}:x);return null;}),
 messages:(a:AdvancedActorFacts,v:unknown,limit:number,cursor:string|null)=>repo.run(s=>{const n=now();gate(a,n);const r=parent(s,a,v,n);return page(s.messages.filter(m=>allowedMessage(m,r,a,n)),limit,cursor,m=>msg(m,r,a));}),
 send:(a:AdvancedActorFacts,v:unknown,key:unknown)=>repo.run(s=>{const n=now();gate(a,n);const r=parent(s,a,v,n),g=buildNovaContext(key);if(!g)return invalid();const i=takeId(s.nextMessageId,s.messages),j=takeId(i+1n,s.messages);const user:NovaMessageRecord={id:i,conversationId:r.id,sender:'USER',content:g.question,createdAt:n},assistant:NovaMessageRecord={id:j,conversationId:r.id,sender:'ASSISTANT',content:g.answer,createdAt:n};s.messages.push(user,assistant);s.nextMessageId=j+1n;return {user:msg(user,r,a),assistant:msg(assistant,r,a),provider:'OFFLINE_GUIDE' as const,previewOnly:true as const};}),
 suggestions:(a:AdvancedActorFacts)=>repo.run(()=>{gate(a,now());return Object.entries(NOVA_GUIDES).map(([key,g])=>({key,label:g.question,type:'SYSTEM_GUIDE' as const,previewOnly:true as const}));}),
 classify:(a:AdvancedActorFacts,key:unknown)=>repo.run(()=>{gate(a,now());const result=classifyNovaFixture(key);return result??invalid();})
 });}
export type NovaFixtureService=ReturnType<typeof createNovaFixtureService>;
