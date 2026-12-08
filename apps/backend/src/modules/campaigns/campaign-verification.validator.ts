import {z} from 'zod';
import {campaignIdSchema} from './campaign.validator.js';
export const campaignVerificationSubmitSchema=z.strictObject({expectedUpdatedAt:z.iso.datetime({precision:3})});
export const campaignVerificationDecisionSchema=z.strictObject({verificationId:campaignIdSchema,expectedUpdatedAt:z.iso.datetime({precision:3}),decision:z.literal('REJECTED'),reason:z.enum(['INSUFFICIENT_EVIDENCE','INCONSISTENT_INFORMATION','OUT_OF_SCOPE'])});
export const campaignVerificationQuerySchema=z.strictObject({beforeId:campaignIdSchema.optional(),limit:z.string().regex(/^(?:[1-9]|[1-4][0-9]|50)$/).default('20')});
