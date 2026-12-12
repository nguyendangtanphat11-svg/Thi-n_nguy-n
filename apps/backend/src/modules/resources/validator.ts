import {z} from 'zod';
import {mutualAidIdSchema as id,mutualAidPageSchema as page,positiveQuantitySchema} from '../mutual-aid/validator.js';
const label=(max:number)=>z.string().trim().min(1).max(max);
// Reject obvious contact information. Scoped manual review is still required.
const listingText=(max:number)=>label(max).refine(value=>!/[\p{L}\d._%+-]+@[\p{L}\d.-]+\.[\p{L}]{2,}|(?:\d[ .()+-]*){9,}/u.test(value));
export const filters=page.extend({q:label(100).optional(),categoryId:id.optional(),areaId:id.optional()});
const commonResourceBody={
  name:listingText(200),description:listingText(4000).optional(),conditionNote:listingText(255).optional(),
  categoryId:id,areaId:id,
  availableUntil:z.iso.datetime({precision:3}).optional(),
};
// CHAT04_C0405A: resource name is intentionally immutable here (may identify an item).
export const publishedContentBody=z.strictObject({
  expectedUpdatedAt:z.iso.datetime({precision:3}),
  description:listingText(4000).nullable(),conditionNote:listingText(255).nullable()
});
const resourceItem=z.strictObject({name:listingText(200),quantity:positiveQuantitySchema,unit:listingText(30)});
export const resourceBody=z.union([
  z.strictObject({...commonResourceBody,unit:listingText(30),quantity:positiveQuantitySchema}),
  z.strictObject({...commonResourceBody,items:z.array(resourceItem).min(1).max(50)}),
]);
export const registrationBody=z.strictObject({quantity:positiveQuantitySchema,message:label(1000).optional()});
export const reviewBody=z.strictObject({decision:z.enum(['APPROVED','REJECTED'])});
export const listingReviewBody=reviewBody.extend({expectedUpdatedAt:z.iso.datetime({precision:3})});
export const mediaBody=z.strictObject({mediaId:id});
export const registrationQuery=page.extend({status:z.enum(['PENDING','APPROVED','REJECTED','CANCELLED','COMPLETED']).optional(),q:id.optional()});

export const personalResourceFilters = filters.extend({
 status:z.enum([
  'PENDING','AVAILABLE','RESERVED',
  'IN_PROGRESS','COMPLETED',
  'REJECTED','CANCELLED','CLOSED'
 ]).optional()
});
export const publicResourceFeedQuery=filters.extend({
 progress:z.enum([
  'OPEN',
  'RESERVED',
  'RECEIVED'
 ]).optional()
});