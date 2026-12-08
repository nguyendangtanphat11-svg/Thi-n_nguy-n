// 11.6.2 — transactional in-memory reference repository. No DB or runtime mount.
import type { LocationCategoryRecord, LocationRecord, LocationSuggestionRecord, LocationVerificationRecord, LocationReportRecord } from '../advanced/advanced.types.js';
import type { ReviewedPublicLocation } from '../advanced/advanced.dto.js';
import { isAdvancedIsolatedTest, type AdvancedTestFacts } from '../advanced/advanced-access.policy.js';
import { locationFixtureCategories, LOCATION_FIXTURE_CAP } from './location-fixtures.js';
export type LocationAudit = Readonly<{actorId:bigint; action:'SUGGEST'|'APPROVE'|'REJECT'|'REPORT'|'UPHOLD'|'DISMISS'; resourceId:bigint; at:Date}>;
export interface LocationFixtureState {
 categories: LocationCategoryRecord[]; suggestions: LocationSuggestionRecord[]; locations: LocationRecord[];
 verifications: LocationVerificationRecord[]; reviewed: ReviewedPublicLocation[]; reports: LocationReportRecord[]; audit: LocationAudit[]; nextId: bigint;
}
export class LocationFixtureError extends Error {constructor(readonly kind:'UNAVAILABLE'|'INVALID'|'CONFLICT'){super(kind);}}
export function fixtureGate(test:AdvancedTestFacts):void {
 const env=(globalThis as unknown as {process?:{env?:Record<string,string|undefined>}}).process?.env;
 if(env?.NODE_ENV!=='test'||env.LOCATION_MANAGEMENT_ENABLED!=='true'||env.LOCATION_FIXTURE_TEST_ENABLED!=='true'||!isAdvancedIsolatedTest(test))throw new LocationFixtureError('UNAVAILABLE');
}
export interface LocationFixtureRepository {run<T>(work:(draft:LocationFixtureState)=>T):Promise<T>;}
export function createLocationFixtureRepository(test:AdvancedTestFacts,createdAt:Date):LocationFixtureRepository {
 fixtureGate(test);
 if(!Number.isFinite(createdAt.getTime()))throw new LocationFixtureError('INVALID');
 const facts=Object.freeze({...test});
 let state:LocationFixtureState={categories:locationFixtureCategories(createdAt),suggestions:[],locations:[],verifications:[],reviewed:[],reports:[],audit:[],nextId:1n};
 let tail:Promise<unknown>=Promise.resolve();
 return Object.freeze({run<T>(work:(draft:LocationFixtureState)=>T):Promise<T>{
  const result=tail.then(()=>{
   fixtureGate(facts);
   const draft=structuredClone(state);const value=work(draft);
   // synchronous callbacks only; prevents late mutations of committed state.
   if(value!==null&&typeof value==='object'&&'then' in value)throw new LocationFixtureError('INVALID');
   if([draft.categories,draft.suggestions,draft.locations,draft.verifications,draft.reviewed,draft.reports,draft.audit].some(a=>a.length>LOCATION_FIXTURE_CAP))throw new LocationFixtureError('UNAVAILABLE');
   fixtureGate(facts);
   const output=structuredClone(value); state=structuredClone(draft);return output;
  });
  tail=result.catch(()=>undefined);return result;
 }});
}
