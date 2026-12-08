import {z} from 'zod';
import {LIFECYCLE_ACTIONS} from './campaign-lifecycle.policy.js';
export const campaignLifecycleSchema=z.strictObject({action:z.enum(LIFECYCLE_ACTIONS),expectedUpdatedAt:z.iso.datetime({precision:3})});
