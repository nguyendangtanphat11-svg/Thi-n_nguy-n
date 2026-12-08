import { quantityToMillis } from '../mutual-aid/quantity.js';
import { organizationResourceDto, type OrganizationResourceRow } from './organization-resource.dto.js';
import { ORGANIZATION_RESOURCE_STATUSES, type OrganizationResourceStatus } from './organization-resource.policy.js';

// Only controlled labels leave the service. Never return arbitrary stored unit text.
const STANDARD_UNITS = ['kg','g','l','ml','cái','chiếc','bộ','hộp','quyển','cuốn','gói','chai','túi','thùng','phần'] as const;
type StandardUnit = typeof STANDARD_UNITS[number];
export const MAX_STATISTICS_ROWS = 2000;
export type StatisticsRow = OrganizationResourceRow & {unit:string};
type Group = { categoryId:string; unit:StandardUnit; status:OrganizationResourceStatus; count:number; total:bigint; reserved:bigint; delivered:bigint; unallocated:bigint };
// Aggregates may exceed DECIMAL(12,3) even when each source value is valid.
function aggregateQuantity(n:bigint):string {
  if(n<0n)throw new Error('Negative aggregate');
  return `${n/1000n}.${String(n%1000n).padStart(3,'0')}`;
}
export function organizationResourceStatisticsDto(rows:readonly StatisticsRow[],organizationId:bigint){
  if(organizationId<=0n||rows.length>MAX_STATISTICS_ROWS)throw new Error('Statistics scope or limit');
  const byStatus:Record<OrganizationResourceStatus,number>={PENDING:0,AVAILABLE:0,CANCELLED:0,REJECTED:0};
  const seen=new Set<bigint>(), groups=new Map<string,Group>();
  let unsupportedUnitCount=0;
  for(const row of rows){
    if(seen.has(row.id)||row.id<=0n||row.category_id<=0n)throw new Error('Invalid resource identity');
    seen.add(row.id);
    const d=organizationResourceDto(row,organizationId);
    byStatus[d.status]++;
    const unit=STANDARD_UNITS.find(x=>x===row.unit);
    if(!unit){unsupportedUnitCount++;continue;}
    const key=JSON.stringify([d.categoryId,unit,d.status]);
    let group=groups.get(key);
    if(!group){group={categoryId:d.categoryId,unit,status:d.status,count:0,total:0n,reserved:0n,delivered:0n,unallocated:0n};groups.set(key,group);}
    group.count++;
    group.total+=quantityToMillis(d.total);group.reserved+=quantityToMillis(d.reserved);
    group.delivered+=quantityToMillis(d.delivered);group.unallocated+=quantityToMillis(d.unallocated);
  }
  const items=[...groups.values()].sort((a,b)=>{
    const left=BigInt(a.categoryId),right=BigInt(b.categoryId);
    return left<right?-1:left>right?1:a.unit<b.unit?-1:a.unit>b.unit?1:ORGANIZATION_RESOURCE_STATUSES.indexOf(a.status)-ORGANIZATION_RESOURCE_STATUSES.indexOf(b.status);
  }).map(g=>({...g,total:aggregateQuantity(g.total),reserved:aggregateQuantity(g.reserved),delivered:aggregateQuantity(g.delivered),unallocated:aggregateQuantity(g.unallocated)}));
  return {organizationId:String(organizationId),attribution:'ORGANIZATION_ONLY' as const,resourceCount:rows.length,byStatus,unsupportedUnitCount,groups:items};
}
