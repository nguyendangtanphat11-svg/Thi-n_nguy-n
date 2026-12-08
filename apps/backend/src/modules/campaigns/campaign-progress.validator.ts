import {z} from 'zod';
import {campaignIdSchema} from './campaign.validator.js';
import {UPDATE_MILESTONES,REPORT_OUTCOMES} from './campaign-progress.dto.js';
export const campaignUpdateCreateSchema=z.strictObject({milestone:z.enum(UPDATE_MILESTONES)});
export const campaignReportCreateSchema=z.strictObject({outcome:z.enum(REPORT_OUTCOMES)});
export const campaignProgressQuerySchema=z.strictObject({beforeId:campaignIdSchema.optional(),limit:z.string().regex(/^(?:[1-9]|[1-4][0-9]|50)$/).default('20')});
