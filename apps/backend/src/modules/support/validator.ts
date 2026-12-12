import {z} from 'zod';
import {mutualAidIdSchema as id, mutualAidPageSchema, itemSchema, positiveQuantitySchema, supportPrioritySchema} from '../mutual-aid/validator.js';

const title = z.string().trim().min(1).max(200);
const text = z.string().trim().min(1).max(4000);
export const requestBody = z.strictObject({title,description:text,categoryId:id,areaId:id,priority:supportPrioritySchema.default('NORMAL')});
// CHAT04_C0405A: only editable public metadata, never item or quantity changes.
const publishedText=(max:number)=>z.string().trim().min(1).max(max)
  .refine(value=>!/[\p{L}\d._%+-]+@[\p{L}\d.-]+\.[\p{L}]{2,}|(?:\d[ .()+-]*){9,}/u.test(value));
export const publishedContentBody=z.strictObject({
  expectedUpdatedAt:z.iso.datetime({precision:3}),
  title:publishedText(200),description:publishedText(4000)
});
export const browseQuery = mutualAidPageSchema.extend({categoryId:id.optional(),areaId:id.optional(),priority:supportPrioritySchema.optional(),q:title.optional()});
export const itemBody = itemSchema.extend({categoryId:id.optional()});
export const mediaBody = z.strictObject({mediaId:id,order:z.number().int().min(0).max(19)});
export const decisionBody = z.strictObject({decision:z.enum(['APPROVED','REJECTED'])});
export const pledgeBody = z.strictObject({items:z.array(z.strictObject({itemId:id,quantity:positiveQuantitySchema})).min(1).max(50)})
  .refine(({items})=>new Set(items.map(i=>i.itemId)).size===items.length);
export const progressBody = z.strictObject({content:text});
export const assignmentBody = z.strictObject({assigneeId:id});

// AID.02: create all item rows in the same transaction as the request.
export const completeRequestBody = requestBody.extend({items:z.array(itemSchema).min(1).max(50),publish:z.boolean().default(false)});

export const personalStatusQuery = browseQuery.extend({
 status:z.enum([
  'PENDING','APPROVED','REJECTED',
  'IN_PROGRESS','COMPLETED','CANCELLED','CLOSED'
 ]).optional()
});

export const personalPledgeQuery = mutualAidPageSchema.extend({
 status:z.enum([
  'PENDING','APPROVED','REJECTED',
  'IN_PROGRESS','COMPLETED','CANCELLED'
 ]).optional()
});
export const publicFeedQuery = browseQuery.extend({
 progress:z.enum([
  'OPEN',
  'RESERVED',
  'RECEIVED'
 ]).optional()
});