
// QA-MA-005.4

import {z} from 'zod';

import {
  quantityToMillis,
  millisToQuantity
} from './quantity.js';

import {
  aidBalanceV2
} from './aid-registration-v2.policy.js';

export const aidReviewV2Schema=z.strictObject({

  decision:z.enum([
    'APPROVED',
    'REJECTED',
    'CANCELLED'
  ])

});

export type AidReviewDecisionV2=

  z.infer<typeof aidReviewV2Schema>['decision'];

export type AidReviewRoleV2=

  'OWNER'|'APPLICANT';

export function canReviewTransitionV2(

  role:AidReviewRoleV2,

  current:string,

  decision:AidReviewDecisionV2

):boolean{

  if(decision==='APPROVED'||
     decision==='REJECTED'){

    return role==='OWNER'&&
           current==='PENDING';

  }

  if(decision==='CANCELLED'){

    return (

      role==='APPLICANT'&&

      ['PENDING','APPROVED'].includes(current)

    )||(

      role==='OWNER'&&current==='APPROVED'

    );

  }

  return false;

}

export function planReservationV2(

  total:string,

  reserved:string,

  completed:string,

  requested:string,

  release:boolean

){

  const balance=aidBalanceV2(
    total,reserved,completed
  );

  const amount=quantityToMillis(requested);

  if(amount<=0n){

    throw new RangeError('INVALID_QUANTITY');

  }

  const current=quantityToMillis(
    balance.reserved
  );

  if(release&&amount>current){

    throw new RangeError(
      'INSUFFICIENT_RESERVATION'
    );

  }

  if(

    !release&&

    amount>quantityToMillis(balance.available)

  ){

    throw new RangeError(
      'INSUFFICIENT_QUANTITY'
    );

  }

  const next=release

    ?current-amount

    :current+amount;

  return aidBalanceV2(

    total,

    millisToQuantity(next),

    completed

  );

}
