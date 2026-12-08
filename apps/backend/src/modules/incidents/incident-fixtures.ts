// 11.7.1: synthetic IDs and scenarios, not live administrative-area/category seeds.
import type { IncidentCategoryRecord, IncidentRecord } from '../advanced/advanced.types.js';
export const INCIDENT_FIXTURE_CAP=1000;
export const INCIDENT_FIXTURE_TTL_MS=7*24*60*60*1000;
export const INCIDENT_FIXTURE_AREAS=Object.freeze([1n,2n]);
export const INCIDENT_FIXTURE_USERS=Object.freeze([1n,2n,3n]);
export const INCIDENT_FIXTURE_SCENARIOS=Object.freeze([
 Object.freeze({key:'SIGNAGE_A',categoryId:1n,areaId:1n,title:'Biển chỉ dẫn mẫu',description:'Dữ liệu minh họa về biển chỉ dẫn cần cập nhật.'}),
 Object.freeze({key:'ACCESS_B',categoryId:2n,areaId:2n,title:'Thông tin tiếp cận mẫu',description:'Dữ liệu minh họa về thông tin tiếp cận công cộng.'}),
 Object.freeze({key:'NOTICE_A',categoryId:3n,areaId:1n,title:'Thông báo công cộng mẫu',description:'Dữ liệu minh họa về thông báo cần cập nhật.'}),
] as const);
export type IncidentFixtureScenario=typeof INCIDENT_FIXTURE_SCENARIOS[number];
export function incidentFixtureCategories(now:Date):IncidentCategoryRecord[]{return [ ['FIXTURE_SIGNAGE','Biển chỉ dẫn (mẫu)'],['FIXTURE_ACCESS','Thông tin tiếp cận (mẫu)'],['FIXTURE_NOTICE','Thông báo công cộng (mẫu)'] ].map(([code,name],i)=>({id:BigInt(i+1),code:code!,name:name!,isActive:true,createdAt:new Date(now)}));}
export function makeIncidentFixture(id:bigint,reporterId:bigint,scenario:IncidentFixtureScenario,now:Date):IncidentRecord{return {id,reporterId,categoryId:scenario.categoryId,areaId:scenario.areaId,reviewedBy:null,title:scenario.title,description:scenario.description,severity:'LOW',latitude:null,longitude:null,publicRadiusM:200,publicLandmark:null,isAnonymous:true,observedAt:new Date(now),status:'PENDING',reviewNote:null,reviewedAt:null,resolvedAt:null,expiresAt:new Date(now.getTime()+INCIDENT_FIXTURE_TTL_MS),createdAt:new Date(now),updatedAt:new Date(now)};}
export function matchesIncidentFixture(r:IncidentRecord):boolean{return INCIDENT_FIXTURE_USERS.includes(r.reporterId)&&r.severity==='LOW'&&r.latitude===null&&r.longitude===null&&r.publicLandmark===null&&r.isAnonymous===true&&r.publicRadiusM===200&&INCIDENT_FIXTURE_SCENARIOS.some(s=>r.categoryId===s.categoryId&&r.areaId===s.areaId&&r.title===s.title&&r.description===s.description)&&r.observedAt instanceof Date&&r.createdAt instanceof Date&&r.updatedAt instanceof Date&&r.expiresAt instanceof Date&&Number.isFinite(r.observedAt.getTime())&&r.observedAt.getTime()===r.createdAt.getTime()&&r.updatedAt>=r.createdAt&&r.expiresAt.getTime()===r.createdAt.getTime()+INCIDENT_FIXTURE_TTL_MS;}

// Synthetic reviewer scope; never derive real assignments from these IDs.
export const INCIDENT_FIXTURE_REVIEWERS=Object.freeze([Object.freeze({userId:90n,areaId:1n,active:true}),Object.freeze({userId:90n,areaId:2n,active:true}),Object.freeze({userId:91n,areaId:2n,active:true})]);
