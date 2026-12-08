import type {Prisma} from '../../generated/prisma/client.js';
import {requestSelect} from './repository.js';
import {quantityToMillis,millisToQuantity} from '../mutual-aid/quantity.js';

export function requestDto(row:Prisma.support_requestsGetPayload<{select:typeof requestSelect}>, owner=false) {
  return {id:String(row.id),workflowVersion:row.workflow_version,title:row.title,categoryId:String(row.category_id),areaId:row.area_id?.toString()??null,
    createdAt:row.created_at.toISOString(),priority:row.priority,status:row.status,...(owner?{description:row.description}:{})};
}
export function itemDto(row:Pick<Prisma.support_request_itemsGetPayload<object>,'id'|'name'|'unit'|'quantity_needed'|'quantity_reserved'|'quantity_received'>) {
  const needed=row.quantity_needed.toFixed(3),reserved=row.quantity_reserved.toFixed(3),received=row.quantity_received.toFixed(3);
  return {id:String(row.id),name:row.name,unit:row.unit,needed,reserved,received,
    remaining:millisToQuantity(quantityToMillis(needed)-quantityToMillis(reserved)-quantityToMillis(received))};
}
