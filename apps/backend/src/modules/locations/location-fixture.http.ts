// 11.6.6 — executable HTTP contract for a trusted local fixture harness.
// No Express registration, no real HTTP authentication, no external tile provider.
import { isAdvancedApiId,isAdvancedLimit,isAdvancedText,isAdvancedTimestamp } from '../advanced/advanced-validation.rules.js';
import type { AdvancedActorFacts,AdvancedTestFacts } from '../advanced/advanced-access.policy.js';
import { fixtureGate,LocationFixtureError } from './location-fixture.repository.js';
import type { LocationFixtureSearch,LocationFixtureService } from './location-fixture.service.js';
export const LOCATION_FIXTURE_ROUTES=Object.freeze([
 {op:'categories',method:'GET',path:'/location-categories'},
 {op:'list',method:'GET',path:'/locations'},
 {op:'mapPreview',method:'GET',path:'/locations/map-preview'},
 {op:'detail',method:'GET',path:'/locations/:locationId'},
 {op:'suggest',method:'POST',path:'/me/location-suggestions'},
 {op:'ownSuggestions',method:'GET',path:'/me/location-suggestions'},
 {op:'report',method:'POST',path:'/locations/:locationId/reports'},
 {op:'ownReports',method:'GET',path:'/me/location-reports'},
 {op:'suggestionQueue',method:'GET',path:'/admin/location-suggestions/queue'},
 {op:'decideSuggestion',method:'POST',path:'/admin/location-suggestions/:suggestionId/decision'},
 {op:'reportQueue',method:'GET',path:'/admin/location-reports/queue'},
 {op:'decideReport',method:'POST',path:'/admin/location-reports/:reportId/decision'},
] as const);
export type LocationFixtureOperation=typeof LOCATION_FIXTURE_ROUTES[number]['op'];
export type LocationFixtureHttpInput={params:unknown;query:unknown;body?:unknown};
const error=(status:number,code:string)=>({status,body:{error:{code,message:status===400?'Dữ liệu không hợp lệ.':status===409?'Dữ liệu đã thay đổi hoặc bị trùng.':status===401?'Cần xác thực.':'Không thể truy cập tài nguyên.'}}});
const bad=()=>error(400,'VALIDATION_ERROR');
function object(v:unknown,required:string[],optional:string[]=[]):v is Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v))&&required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>required.includes(k)||optional.includes(k));}
function query(v:unknown,search:boolean):LocationFixtureSearch|null{
 if(!object(v,[],search?['limit','cursor','categoryId','areaId','q']:['limit','cursor']))return null;
 if(Object.hasOwn(v,'limit')&&!isAdvancedLimit(v.limit)||Object.hasOwn(v,'cursor')&&!isAdvancedApiId(v.cursor))return null;
 const p:{limit:number;cursor:string|null;categoryId?:string;areaId?:string;q?:string}={limit:typeof v.limit==='string'?Number(v.limit):20,cursor:typeof v.cursor==='string'?v.cursor:null};
 for(const key of ['categoryId','areaId'] as const){if(Object.hasOwn(v,key)){const val=v[key];if(!isAdvancedApiId(val))return null;p[key]=val;}}
 if(Object.hasOwn(v,'q')){if(!isAdvancedText(v.q,100,false))return null;p.q=v.q;}return p;
}
const open=new Set<LocationFixtureOperation>(['categories','list','detail','mapPreview']);
const paginated=new Set<LocationFixtureOperation>(['list','mapPreview','ownSuggestions','ownReports','suggestionQueue','reportQueue']);
// This is a no-network preview contract, not a map renderer. No GPS, tile URLs,
// provider credentials, address lookup, route planning or location tracking.
export async function executeLocationFixtureHttp(test:AdvancedTestFacts,op:LocationFixtureOperation,input:LocationFixtureHttpInput,actor:AdvancedActorFacts|null,service:LocationFixtureService):Promise<{status:number;body:unknown}>{
 try{
  fixtureGate(test);if(!LOCATION_FIXTURE_ROUTES.some(r=>r.op===op))return error(404,'NOT_FOUND');
  const env=(globalThis as unknown as {process?:{env?:Record<string,string|undefined>}}).process?.env;
  if(env?.LOCATION_FIXTURE_HTTP_TEST_ENABLED!=='true')return error(404,'NOT_FOUND');
  if(!open.has(op)&&!actor)return error(401,'UNAUTHENTICATED');
  const key=op==='detail'||op==='report'?'locationId':op==='decideSuggestion'?'suggestionId':op==='decideReport'?'reportId':null;
  if(!object(input.params,key?[key]:[])||(key&&!isAdvancedApiId(input.params[key])))return bad();const resourceId=key?input.params[key] as string:'';
  const p=paginated.has(op)?query(input.query,op==='list'||op==='mapPreview'):null;
  if(paginated.has(op)?!p:!object(input.query,[]))return bad();
  const b=input.body;const write=['suggest','report','decideSuggestion','decideReport'].includes(op);
  if(!write&&b!==undefined)return bad();
  if(op==='suggest'&&!object(b,['siteKey']))return bad();if(op==='report'&&!object(b,['reason']))return bad();
  if((op==='decideSuggestion'||op==='decideReport')&&(!object(b,['decision','expectedCreatedAt'])||!isAdvancedTimestamp(b.expectedCreatedAt)))return bad();
  let body:unknown;const a=actor!;const data=b as Record<string,unknown>;
  switch(op){
   case 'categories':body=await service.categories();break;
   case 'list':body=await service.list(p!);break;
   case 'mapPreview':{const result=await service.list(p!);body={provider:'NONE',previewOnly:true,externalRequests:false,items:result.items.map(x=>({id:x.id,name:x.name,latitude:x.latitude,longitude:x.longitude})),nextCursor:result.nextCursor};break;}
   case 'detail':body=await service.detail(resourceId);break;
   case 'suggest':body=await service.suggest(a,data.siteKey);break;
   case 'ownSuggestions':body=await service.ownSuggestions(a,p!);break;
   case 'report':body=await service.report(a,resourceId,data.reason);break;
   case 'ownReports':body=await service.ownReports(a,p!);break;
   case 'suggestionQueue':body=await service.suggestionQueue(a,p!);break;
   case 'decideSuggestion':body=await service.decideSuggestion(a,resourceId,data.decision,data.expectedCreatedAt);break;
   case 'reportQueue':body=await service.reportQueue(a,p!);break;
   case 'decideReport':body=await service.decideReport(a,resourceId,data.decision,data.expectedCreatedAt);break;
  }
  if(body===null)return error(404,'NOT_FOUND');return {status:op==='suggest'||op==='report'?201:200,body};
 }catch(e){return e instanceof LocationFixtureError?e.kind==='INVALID'?bad():e.kind==='CONFLICT'?error(409,'CONFLICT'):error(404,'NOT_FOUND'):error(503,'LOCATION_UNAVAILABLE');}
}
