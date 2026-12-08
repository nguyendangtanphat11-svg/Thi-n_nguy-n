import type {ProgressKind} from './campaign-progress.policy.js';
export const UPDATE_MILESTONES=['PLANNING','WORK_IN_PROGRESS','MILESTONE_REACHED','WORK_FINISHED'] as const;
export const REPORT_OUTCOMES=['GOAL_MET','PARTIALLY_MET','GOAL_NOT_MET','NOT_ASSESSED'] as const;
export type ProgressEntry = {version:1;kind:'UPDATE';milestone:typeof UPDATE_MILESTONES[number]} | {version:1;kind:'REPORT';outcome:typeof REPORT_OUTCOMES[number]};
// Only controlled, versioned values. No personal data or unreviewed free text.
export function parseProgressEntry(value:unknown):ProgressEntry|null {
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const x=value as Record<string,unknown>;
 if(x.version!==1||Object.keys(x).length!==3)return null;
 if(x.kind==='UPDATE'&&Object.hasOwn(x,'milestone')&&UPDATE_MILESTONES.some(v=>v===x.milestone))return {version:1,kind:'UPDATE',milestone:x.milestone as typeof UPDATE_MILESTONES[number]};
 if(x.kind==='REPORT'&&Object.hasOwn(x,'outcome')&&REPORT_OUTCOMES.some(v=>v===x.outcome))return {version:1,kind:'REPORT',outcome:x.outcome as typeof REPORT_OUTCOMES[number]};
 return null;
}
export function encodeProgressEntry(value:unknown):string {
 const entry=parseProgressEntry(value);
 if(!entry)throw new Error('Invalid progress entry');
 return JSON.stringify(entry);
}
export interface ProgressRow {id:bigint;campaign_id:bigint;content:string;created_at:Date;}
export function campaignProgressDto(row:ProgressRow,expectedCampaignId:bigint,kind:ProgressKind){
 if(row.id<=0n||expectedCampaignId<=0n||row.campaign_id!==expectedCampaignId)throw new Error('Invalid progress scope');
 if(!Number.isFinite(row.created_at.getTime()))throw new Error('Invalid progress date');
 let entry:ProgressEntry|null=null;
 if(row.content.length<=256){try{entry=parseProgressEntry(JSON.parse(row.content));}catch{entry=null;}}
 if(entry?.kind!==kind)entry=null;
 return {id:row.id.toString(),campaignId:row.campaign_id.toString(),kind,createdAt:row.created_at.toISOString(),entry,contentAvailable:entry!==null};
}
