
// QA-MA-005.3B

import {z} from 'zod';

import {
  mutualAidIdSchema,
  positiveQuantitySchema
} from './validator.js';

import {
  quantityToMillis,
  millisToQuantity
} from './quantity.js';

const profileText=z.string()
  .trim()
  .min(5)
  .max(500)
  .refine(value=>{

    // Basic privacy screening.
    // This is not a complete PII detector.

    const email=/[^\s@]+@[^\s@]+\.[^\s@]+/u;

    const phone=/(?:\+?\d[\s().-]*){8,}/u;

    return !email.test(value)&&
           !phone.test(value);

  },'Không nhập email hoặc số điện thoại.');

export const aidRegistrationV2Schema=z.strictObject({

  introduction:profileText,

  reason:profileText,

  areaId:mutualAidIdSchema,

  items:z.array(

    z.strictObject({

      itemId:mutualAidIdSchema,

      quantity:positiveQuantitySchema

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

);

export type AidRegistrationV2Input=

  z.infer<typeof aidRegistrationV2Schema>;

export type AidBalanceV2={

  total:string;
  reserved:string;
  completed:string;
  available:string;

};

export function aidBalanceV2(

  total:string,

  reserved:string,

  completed:string

):AidBalanceV2{

  const t=quantityToMillis(total);

  const r=quantityToMillis(reserved);

  const c=quantityToMillis(completed);

  if(

    t<=0n||

    r<0n||

    c<0n||

    r+c>t

  ){

    throw new RangeError(
      'INVALID_AID_BALANCE'
    );

  }

  return {

    total:millisToQuantity(t),

    reserved:millisToQuantity(r),

    completed:millisToQuantity(c),

    available:millisToQuantity(t-r-c)

  };

}

export function canRegisterQuantityV2(

  quantity:string,

  balance:AidBalanceV2

):boolean{

  const amount=quantityToMillis(quantity);

  return amount>0n&&

    amount<=quantityToMillis(
      balance.available
    );

}

export function serializeAidProfileV2(

  input:AidRegistrationV2Input

):string{

  return JSON.stringify({

    schemaVersion:2,

    introduction:input.introduction,

    reason:input.reason,

    areaId:input.areaId

  });

}

export const aidProfileV2Schema=z.strictObject({

  schemaVersion:z.literal(2),

  introduction:profileText,

  reason:profileText,

  areaId:mutualAidIdSchema

});

export function parseAidProfileV2(

  value:string|null

){

  if(!value)return null;

  try{

    const result=aidProfileV2Schema.safeParse(
      JSON.parse(value)
    );

    return result.success
      ?result.data
      :null;

  }catch{

    return null;

  }

}
