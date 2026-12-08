import {z} from 'zod';
import {campaignDraftSchema,campaignIdSchema} from './campaign.validator.js';
export const campaignEditSchema=z.strictObject({expectedUpdatedAt:z.iso.datetime({precision:3}),draft:campaignDraftSchema});
export const managedCampaignQuerySchema=z.strictObject({
 q:z.string().trim().min(1).max(100).optional(),
 categoryId:campaignIdSchema.optional(),
 beforeId:campaignIdSchema.optional(),
 limit:z.string().regex(/^(?:[1-9]|[1-4][0-9]|50)$/).default('20'),
});
