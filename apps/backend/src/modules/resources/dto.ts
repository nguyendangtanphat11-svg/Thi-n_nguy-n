import type {ResourceRow} from './repository.js';
import {quantityChange} from './policy.js';
import type {ResourceItemDto} from './repository.js';

export function resourceDto(r:ResourceRow,privateView=false,items:ResourceItemDto[]=[]){
  const total=r.quantity_total.toFixed(3), reserved=r.quantity_reserved.toFixed(3),delivered=r.quantity_delivered.toFixed(3);
  return {id:String(r.id),workflowVersion:r.workflow_version,categoryId:String(r.category_id),areaId:r.area_id?.toString()??null,name:r.name,items,
    createdAt:r.created_at.toISOString(),unit:r.unit==='gÃ³i'?'gói':r.unit,status:r.status,availableUntil:r.available_until?.toISOString()??null,
    available:quantityChange(total,reserved,delivered,0n).available,
    ...(privateView&&{description:r.description,conditionNote:r.condition_note,total,reserved,delivered,updatedAt:r.updated_at.toISOString()})};
}
