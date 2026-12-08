// 11.7.2: serialized, cloned in-memory repository; no database or runtime mount.
import type { IncidentCategoryRecord, IncidentRecord, IncidentConfirmationRecord, IncidentUpdateRecord } from '../advanced/advanced.types.js';
import { isAdvancedIsolatedTest,type AdvancedTestFacts } from '../advanced/advanced-access.policy.js';
import { incidentFixtureCategories, INCIDENT_FIXTURE_CAP } from './incident-fixtures.js';
export type IncidentFixtureApproval=Readonly<{incidentId:bigint;reviewerId:bigint;approvedUpdatedAt:Date;publicationSafetyApproved:true}>;
export interface IncidentFixtureState {categories:IncidentCategoryRecord[];incidents:IncidentRecord[];approvals:IncidentFixtureApproval[];audit:{actorId:bigint;action:'SUBMIT'|'CONFIRM'|'VERIFY'|'REJECT'|'RESOLVE'|'EXPIRE'|'UPDATE';incidentId:bigint;at:Date}[];nextId:bigint;confirmations:IncidentConfirmationRecord[];updates:IncidentUpdateRecord[];nextConfirmationId:bigint;nextUpdateId:bigint;}
export class IncidentFixtureError extends Error{constructor(readonly kind:'UNAVAILABLE'|'INVALID'|'CONFLICT'){super(kind);}}
export function incidentFixtureGate(test:AdvancedTestFacts):void{const env=(globalThis as unknown as {process?:{env?:Record<string,string|undefined>}}).process?.env;if(env?.NODE_ENV!=='test'||env.INCIDENT_MANAGEMENT_ENABLED!=='true'||env.INCIDENT_FIXTURE_TEST_ENABLED!=='true'||!isAdvancedIsolatedTest(test))throw new IncidentFixtureError('UNAVAILABLE');}
export interface IncidentFixtureRepository{run<T>(work:(draft:IncidentFixtureState)=>T):Promise<T>;}
export function createIncidentFixtureRepository(test:AdvancedTestFacts,now:Date):IncidentFixtureRepository{
 incidentFixtureGate(test);if(!Number.isFinite(now.getTime()))throw new IncidentFixtureError('INVALID');
 const facts=Object.freeze({...test});let state:IncidentFixtureState={categories:incidentFixtureCategories(now),incidents:[],approvals:[],audit:[],nextId:1n,confirmations:[],updates:[],nextConfirmationId:1n,nextUpdateId:1n};let tail:Promise<unknown>=Promise.resolve();
 return Object.freeze({run<T>(work:(draft:IncidentFixtureState)=>T):Promise<T>{const result=tail.then(()=>{incidentFixtureGate(facts);const draft=structuredClone(state);const value=work(draft);if(value!==null&&typeof value==='object'&&'then' in value)throw new IncidentFixtureError('INVALID');if([draft.categories,draft.incidents,draft.approvals,draft.audit,draft.confirmations,draft.updates].some(a=>a.length>INCIDENT_FIXTURE_CAP))throw new IncidentFixtureError('UNAVAILABLE');incidentFixtureGate(facts);const output=structuredClone(value);state=structuredClone(draft);return output;});tail=result.catch(()=>undefined);return result;}});
}
