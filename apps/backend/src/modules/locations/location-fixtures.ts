// 11.6.1 — synthetic fixtures only. These IDs are NOT database seed IDs.
import type { LocationCategoryRecord } from '../advanced/advanced.types.js';
const names = ['Cơ sở y tế','Thư viện công cộng','Cơ quan hành chính','Trung tâm hỗ trợ công cộng','Cơ sở giáo dục','Trung tâm văn hóa'] as const;
export function locationFixtureCategories(now: Date): LocationCategoryRecord[] {
  return names.map((name,i)=>({id:BigInt(i+1),name,description:null,isActive:true,createdAt:new Date(now)}));
}
export const LOCATION_FIXTURE_SITES = Object.freeze([
  Object.freeze({key:'LIBRARY_A',categoryId:2n,areaId:1n,name:'Thư viện mẫu A (kiểm thử)',address:'Địa chỉ giả lập A',latitude:'0.000000',longitude:'0.000000'}),
  Object.freeze({key:'ADMIN_B',categoryId:3n,areaId:2n,name:'Cơ quan mẫu B (kiểm thử)',address:'Địa chỉ giả lập B',latitude:'0.000000',longitude:'0.000000'}),
  Object.freeze({key:'EDUCATION_A',categoryId:5n,areaId:1n,name:'Cơ sở giáo dục mẫu A (kiểm thử)',address:'Địa chỉ giả lập C',latitude:'0.000000',longitude:'0.000000'}),
] as const);
export type LocationFixtureSite = typeof LOCATION_FIXTURE_SITES[number];
export function findLocationFixtureSite(key: unknown): LocationFixtureSite|undefined {return LOCATION_FIXTURE_SITES.find(s=>s.key===key);}
export const LOCATION_FIXTURE_REASONS = Object.freeze(['OUTDATED','INCORRECT_INFORMATION','PRIVACY_CONCERN'] as const);
export const LOCATION_FIXTURE_REVIEW_DAYS=30;
export const LOCATION_FIXTURE_CAP=1000;
