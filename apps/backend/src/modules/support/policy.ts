import {CommunityError} from '../../errors/community.error.js';
import {quantityToMillis,millisToQuantity} from '../mutual-aid/quantity.js';

export function assertOwner(actor:bigint, owner:bigint) {
  if(actor!==owner) throw new CommunityError('NOT_FOUND');
}
export function assertStatus(current:string, allowed:readonly string[]) {
  if(!allowed.includes(current)) throw new CommunityError('CONFLICT');
}
export function nextReserved(needed:string, received:string, reserved:string, quantity:string, release:boolean) {
  const delta=quantityToMillis(quantity);
  const result=quantityToMillis(reserved)+(release?-delta:delta);
  if(delta<=0n || result<0n || result+quantityToMillis(received)>quantityToMillis(needed)) throw new CommunityError('CONFLICT');
  return millisToQuantity(result);
}
