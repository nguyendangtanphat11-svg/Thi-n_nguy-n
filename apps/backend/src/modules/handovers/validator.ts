import {z} from 'zod';
import {mutualAidIdSchema as id,mutualAidPageSchema as page} from '../mutual-aid/validator.js';

export const createBody=z.strictObject({kind:z.enum(['SUPPORT','RESOURCE']),sourceId:id});
export const listQuery=page.extend({status:z.enum(['PENDING','COMPLETED','CANCELLED','DISPUTED']).optional(),sourceId:id.optional()});
export const confirmationBody=z.strictObject({decision:z.enum(['CONFIRMED','DISPUTED'])});
