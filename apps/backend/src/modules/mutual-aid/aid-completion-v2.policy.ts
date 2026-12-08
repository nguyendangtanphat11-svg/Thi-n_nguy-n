
// QA-MA-005.5

import {z} from 'zod';

import {
  mutualAidIdSchema
} from './validator.js';

import {
  quantityPattern,
  quantityToMillis,
  millisToQuantity
} from './quantity.js';

import {
  aidBalanceV2
} from './aid-registration-v2.policy.js';

export const aidCompletionV2Schema=z.strictObject({

  confirmed:z.literal(true),

  items:z.array(

    z.strictObject({

      itemId:mutualAidIdSchema,

      quantity:z.string().regex(
        quantityPattern
      )

    })

  ).min(1).max(50)

}).refine(

  value=>new Set(
    value.items.map(item=>item.itemId)
  ).size===value.items.length,

  {
    path:['items'],
    message:'Vật phẩm bị trùng.'
  }

).refine(

  value=>value.items.some(
    item=>quantityPattern.test(item.quantity)&&quantityToMillis(item.quantity)>0n
  ),

  {
    path:['items'],
    message:'Phải có ít nhất một vật phẩm hoàn thành.'
  }

);

export type AidCompletionV2Input=

  z.infer<typeof aidCompletionV2Schema>;

export function planCompletionV2(

  total:string,

  reserved:string,

  completed:string,

  approved:string,

  actual:string

){

  const balance=aidBalanceV2(

    total,reserved,completed

  );

  const allocation=quantityToMillis(
    approved
  );

  const result=quantityToMillis(
    actual
  );

  const held=quantityToMillis(
    balance.reserved
  );

  const previous=quantityToMillis(
    balance.completed
  );

  if(

    allocation<=0n||

    result<0n||

    result>allocation||

    allocation>held

  ){

    throw new RangeError(
      'INVALID_COMPLETION_QUANTITY'
    );

  }

  const next=aidBalanceV2(

    total,

    millisToQuantity(held-allocation),

    millisToQuantity(previous+result)

  );

  return {

    ...next,

    actual:millisToQuantity(result),

    released:millisToQuantity(
      allocation-result
    )

  };

}

export function isAidFullyCompletedV2(

  items:readonly {

    total:string;

    reserved:string;

    completed:string;

  }[]

):boolean{

  return items.length>0&&

    items.every(item=>{

      const balance=aidBalanceV2(

        item.total,

        item.reserved,

        item.completed

      );

      return (

        quantityToMillis(balance.reserved)===0n&&

        quantityToMillis(balance.completed)===

          quantityToMillis(balance.total)

      );

    });

}
