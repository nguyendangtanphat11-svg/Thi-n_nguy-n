import { quantityToMillis, millisToQuantity } from '../mutual-aid/quantity.js';
import { ORGANIZATION_RESOURCE_STATUSES, type OrganizationResourceStatus } from './organization-resource.policy.js';

// This is a restricted internal projection; repository must select only these columns.
export interface OrganizationResourceRow {
  id:bigint; organization_id:bigint|null; sponsor_id:bigint|null; category_id:bigint; area_id:bigint|null;
  quantity_total:{toFixed(n:number):string}; quantity_reserved:{toFixed(n:number):string}; quantity_delivered:{toFixed(n:number):string};
  status:string; available_until:Date|null; updated_at:Date;
}
export function organizationResourceDto(row:OrganizationResourceRow, authorizedOrganizationId:bigint) {
  if(authorizedOrganizationId<=0n || row.organization_id!==authorizedOrganizationId || row.sponsor_id!==null) throw new Error('Resource scope mismatch');
  if(!ORGANIZATION_RESOURCE_STATUSES.some(s=>s===row.status)) throw new Error('Unknown resource status');
  const total=quantityToMillis(row.quantity_total.toFixed(3));
  const reserved=quantityToMillis(row.quantity_reserved.toFixed(3));
  const delivered=quantityToMillis(row.quantity_delivered.toFixed(3));
  const remaining=total-reserved-delivered;
  if(remaining<0n) throw new Error('Inconsistent resource quantities');
  return {id:String(row.id),organizationId:String(authorizedOrganizationId),categoryId:String(row.category_id),areaId:row.area_id===null?null:String(row.area_id),
    status:row.status as OrganizationResourceStatus,total:millisToQuantity(total),reserved:millisToQuantity(reserved),delivered:millisToQuantity(delivered),
    unallocated:millisToQuantity(remaining),availableUntil:row.available_until?.toISOString()??null,updatedAt:row.updated_at.toISOString(),
    attribution:'ORGANIZATION_ONLY' as const};
}
