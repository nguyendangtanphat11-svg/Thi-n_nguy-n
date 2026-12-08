import {z} from 'zod';
export const memberDecisionSchema=z.strictObject({
 action:z.enum(['APPROVE','REJECT','PROMOTE','DEMOTE','REMOVE']),
 expectedStatus:z.enum(['PENDING','ACTIVE']),
 expectedRole:z.enum(['MEMBER','MANAGER']),
});
