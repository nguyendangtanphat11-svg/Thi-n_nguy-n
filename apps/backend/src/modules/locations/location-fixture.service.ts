// 11.6.3–5 — synthetic institution directory, suggestions and moderation.
// Actor facts come from a trusted test harness, never HTTP data. No Prisma adapter.
import type { LocationRecord,LocationSuggestionRecord,LocationReportRecord,LocationVerificationRecord } from '../advanced/advanced.types.js';
import { isAdvancedActorActive,canPublishLocation,canReviewLocationSuggestion,canReadOwnLocationSuggestion,type AdvancedActorFacts } from '../advanced/advanced-access.policy.js';
import { toLocationCategoryDto,toPublicLocationDto,toOwnLocationSuggestionDto,toOwnLocationReportDto,apiId,apiDate } from '../advanced/advanced.dto.js';
import { isAdvancedApiId,isAdvancedTimestamp,isAdvancedText } from '../advanced/advanced-validation.rules.js';
import { LOCATION_FIXTURE_SITES,findLocationFixtureSite,LOCATION_FIXTURE_REASONS,LOCATION_FIXTURE_REVIEW_DAYS } from './location-fixtures.js';
import { LocationFixtureError,type LocationFixtureRepository,type LocationFixtureState,type LocationAudit } from './location-fixture.repository.js';
const invalid=():never=>{throw new LocationFixtureError('INVALID');};
const denied=():never=>{throw new LocationFixtureError('UNAVAILABLE');};
const conflict=():never=>{throw new LocationFixtureError('CONFLICT');};
const id=(x:unknown):bigint=>isAdvancedApiId(x)?BigInt(x):invalid();
export type LocationFixturePage=Readonly<{limit:number;cursor:string|null}>;
export type LocationFixtureSearch=LocationFixturePage & Readonly<{categoryId?:string;areaId?:string;q?:string}>;
function page<T extends {id:string}>(rows:T[],p:LocationFixturePage){
 if(!Number.isInteger(p.limit)||p.limit<1||p.limit>100||(p.cursor!==null&&!isAdvancedApiId(p.cursor)))return invalid();
 const ordered=rows.sort((a,b)=>BigInt(a.id)>BigInt(b.id)?-1:BigInt(a.id)<BigInt(b.id)?1:0);
 if(new Set(ordered.map(x=>x.id)).size!==ordered.length)return denied();
 if(p.cursor!==null&&!ordered.some(x=>x.id===p.cursor))return {items:[],nextCursor:null};
 const visible=p.cursor===null?ordered:ordered.filter(x=>BigInt(x.id)<BigInt(p.cursor!));
 const items=visible.slice(0,p.limit);return {items,nextCursor:visible.length>items.length?items.at(-1)!.id:null};
}
function active(a:AdvancedActorFacts,now:Date,admin:boolean){
 if(!isAdvancedActorActive(a,now)||a.roles.includes('ADMIN')!==admin)return denied();
 if(admin&&(!a.permissions.includes('community.moderate')||!a.permissions.includes('verification.review')))return denied();
}
// Fixture reviewer assignments are deterministic and not real RBAC assignments.
function areaScope(a:AdvancedActorFacts,areaId:bigint){return (a.userId===90n&&areaId===1n)||(a.userId===91n&&areaId===2n);}
const area=(id:bigint)=>({id,isActive:id===1n||id===2n});
const audit=(s:LocationFixtureState,a:AdvancedActorFacts,action:LocationAudit['action'],resourceId:bigint,now:Date)=>s.audit.push({actorId:a.userId,action,resourceId,at:now});
const alloc=(s:LocationFixtureState)=>s.nextId++;
function visible(s:LocationFixtureState,l:LocationRecord,now:Date){
 const site=LOCATION_FIXTURE_SITES.find(x=>x.categoryId===l.categoryId&&x.areaId===l.areaId&&x.name===l.name&&x.address===l.address&&x.latitude===l.latitude&&x.longitude===l.longitude);
 if(!site||s.reports.some(r=>r.locationId===l.id&&r.status!=='DISMISSED'))return null;
 const vs=s.verifications.filter(v=>v.locationId===l.id).sort((a,b)=>a.id>b.id?-1:a.id<b.id?1:0), v=vs[0];
 const reviewed=s.reviewed.filter(r=>r.locationId===l.id), category=s.categories.find(c=>c.id===l.categoryId);
 if(!v||reviewed.length!==1||!reviewed[0]||!category||l.areaId===null||v.reviewedBy===null||!(v.reviewedBy===90n&&l.areaId===1n||v.reviewedBy===91n&&l.areaId===2n))return null;
 const facts={location:l,verification:v,reviewed:reviewed[0],category,area:area(l.areaId),latestVerificationConfirmed:true,publicationSafetyApproved:true};
 return canPublishLocation(facts,now)?{...toPublicLocationDto(l,v,reviewed[0],now),previewOnly:true as const}:null;
}
function siteFor(r:LocationSuggestionRecord){return findLocationFixtureSite(r.proposedData);}
function canReview(s:LocationFixtureState,a:AdvancedActorFacts,r:LocationSuggestionRecord,now:Date){
 const site=siteFor(r),cat=s.categories.find(c=>c.id===r.categoryId);
 if(!site||!cat||site.categoryId!==r.categoryId||!areaScope(a,site.areaId))return false;
 return canReviewLocationSuggestion(a,r,area(site.areaId),cat,[{userId:a.userId,areaId:site.areaId,active:true}],site.areaId,now);
}
function expected(value:unknown,at:Date){if(!isAdvancedTimestamp(value))return invalid();if(value!==apiDate(at))return conflict();}
export function createLocationFixtureService(repo:LocationFixtureRepository,clock:()=>Date=()=>new Date()){
 const now=()=>{const n=clock();if(!(n instanceof Date)||!Number.isFinite(n.getTime()))return denied();return new Date(n);};
 return {
 categories:()=>repo.run(s=>s.categories.filter(c=>c.isActive).map(toLocationCategoryDto)),
 list:(p:LocationFixtureSearch)=>repo.run(s=>{
  const n=now(),cat=p.categoryId===undefined?null:id(p.categoryId),ar=p.areaId===undefined?null:id(p.areaId);
  if(p.q!==undefined&&!isAdvancedText(p.q,100,false))return invalid();const q=p.q?.normalize('NFC').toLocaleLowerCase('vi');
  const rows=s.locations.flatMap(l=>{if(cat!==null&&l.categoryId!==cat||ar!==null&&l.areaId!==ar)return [];const v=visible(s,l,n);return v&&(!q||v.name.normalize('NFC').toLocaleLowerCase('vi').includes(q))?[v]:[];});return page(rows,p);
 }),
 detail:(locationId:string)=>repo.run(s=>{const target=id(locationId);const l=s.locations.find(x=>x.id===target);return l?visible(s,l,now()):null;}),
 suggest:(a:AdvancedActorFacts,key:unknown)=>repo.run(s=>{
  const n=now();active(a,n,false);const site=findLocationFixtureSite(key);if(!site)return invalid();
  if(!s.categories.some(c=>c.id===site.categoryId&&c.isActive)||!area(site.areaId).isActive)return denied();
  if(s.suggestions.some(r=>r.submittedBy===a.userId&&r.proposedData===key&&r.status!=='REJECTED')||s.locations.some(l=>l.name===site.name))return conflict();
  const r:LocationSuggestionRecord={id:alloc(s),submittedBy:a.userId,locationId:null,categoryId:site.categoryId,proposedData:site.key,status:'PENDING',reviewedBy:null,createdAt:n};s.suggestions.push(r);audit(s,a,'SUGGEST',r.id,n);return toOwnLocationSuggestionDto(r,a.userId);
 }),
 ownSuggestions:(a:AdvancedActorFacts,p:LocationFixturePage)=>repo.run(s=>{const n=now();active(a,n,false);return page(s.suggestions.filter(r=>canReadOwnLocationSuggestion(a,r,n)).map(r=>toOwnLocationSuggestionDto(r,a.userId)),p);}),
 suggestionQueue:(a:AdvancedActorFacts,p:LocationFixturePage)=>repo.run(s=>{const n=now();active(a,n,true);return page(s.suggestions.filter(r=>canReview(s,a,r,n)).map(r=>({id:apiId(r.id),categoryId:apiId(r.categoryId),areaId:apiId(siteFor(r)!.areaId),siteKey:siteFor(r)!.key,status:'PENDING' as const,createdAt:apiDate(r.createdAt),previewOnly:true as const})),p);}),
 decideSuggestion:(a:AdvancedActorFacts,suggestionId:string,decision:unknown,expectedCreatedAt:unknown)=>repo.run(s=>{
  const n=now();active(a,n,true);if(decision!=='APPROVE'&&decision!=='REJECT')return invalid();const target=id(suggestionId);const i=s.suggestions.findIndex(r=>r.id===target);const r=s.suggestions[i];if(!r||!canReview(s,a,r,n))return denied();expected(expectedCreatedAt,r.createdAt);if(n<r.createdAt)return denied();
  const site=siteFor(r)!;let locationId:bigint|null=null;
  if(decision==='APPROVE'){
   if(s.locations.some(l=>l.name===site.name))return conflict();locationId=alloc(s);
   const l:LocationRecord={id:locationId,categoryId:site.categoryId,areaId:site.areaId,organizationId:null,createdBy:r.submittedBy,name:site.name,address:site.address,latitude:site.latitude,longitude:site.longitude,contactPhone:null,openingHours:null,description:null,mediaId:null,status:'VERIFIED',createdAt:n,updatedAt:n};
   const v:LocationVerificationRecord={id:alloc(s),locationId,reviewedBy:a.userId,status:'VERIFIED',reviewNote:null,reviewedAt:n,expiresAt:new Date(n.getTime()+LOCATION_FIXTURE_REVIEW_DAYS*86400000),createdAt:n};
   s.locations.push(l);s.verifications.push(v);s.reviewed.push({locationId,updatedAt:n,name:site.name,address:site.address,latitude:site.latitude,longitude:site.longitude,approvedPublicInstitution:true});
   if(!visible(s,l,n))return denied();
  }
  s.suggestions[i]={...r,locationId,status:decision==='APPROVE'?'APPROVED':'REJECTED',reviewedBy:a.userId};audit(s,a,decision,r.id,n);return {id:apiId(r.id),status:s.suggestions[i]!.status,locationId:locationId===null?null:apiId(locationId),previewOnly:true as const};
 }),
 report:(a:AdvancedActorFacts,locationId:string,reason:unknown)=>repo.run(s=>{
  const n=now();active(a,n,false);if(!LOCATION_FIXTURE_REASONS.some(v=>v===reason))return invalid();const target=id(locationId);const l=s.locations.find(r=>r.id===target);if(!l)return denied();
  if(s.reports.some(r=>r.locationId===l.id&&r.reporterId===a.userId))return conflict();if(!visible(s,l,n)||l.createdBy===a.userId)return denied();
  const r:LocationReportRecord={id:alloc(s),locationId:l.id,reporterId:a.userId,reason:reason as string,status:'PENDING',createdAt:n};s.reports.push(r);audit(s,a,'REPORT',r.id,n);return toOwnLocationReportDto(r,a.userId);
 }),
 ownReports:(a:AdvancedActorFacts,p:LocationFixturePage)=>repo.run(s=>{active(a,now(),false);return page(s.reports.filter(r=>r.reporterId===a.userId).map(r=>toOwnLocationReportDto(r,a.userId)),p);}),
 reportQueue:(a:AdvancedActorFacts,p:LocationFixturePage)=>repo.run(s=>{active(a,now(),true);return page(s.reports.flatMap(r=>{const l=s.locations.find(x=>x.id===r.locationId);return l&&l.areaId!==null&&areaScope(a,l.areaId)&&a.userId!==l.createdBy&&a.userId!==r.reporterId&&r.status==='PENDING'?[{id:apiId(r.id),locationId:apiId(r.locationId),reason:r.reason,createdAt:apiDate(r.createdAt),previewOnly:true as const}]:[];}),p);}),
 decideReport:(a:AdvancedActorFacts,reportId:string,decision:unknown,expectedCreatedAt:unknown)=>repo.run(s=>{
  const n=now();active(a,n,true);if(decision!=='UPHELD'&&decision!=='DISMISSED')return invalid();const target=id(reportId);const i=s.reports.findIndex(r=>r.id===target),r=s.reports[i];if(!r||r.status!=='PENDING')return denied();const j=s.locations.findIndex(l=>l.id===r.locationId),l=s.locations[j];
  if(!l||l.areaId===null||!areaScope(a,l.areaId)||a.userId===r.reporterId||a.userId===l.createdBy||n<r.createdAt)return denied();expected(expectedCreatedAt,r.createdAt);
  s.reports[i]={...r,status:decision};if(decision==='UPHELD')s.locations[j]={...l,status:'HIDDEN',updatedAt:n};audit(s,a,decision==='UPHELD'?'UPHOLD':'DISMISS',r.id,n);return {id:apiId(r.id),status:decision,previewOnly:true as const};
 }),
 };
}
export type LocationFixtureService=ReturnType<typeof createLocationFixtureService>;
