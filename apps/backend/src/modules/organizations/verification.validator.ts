import { z } from 'zod';
import { organizationIdSchema } from './foundation.validator.js';

const version = z.iso.datetime({precision:3});
export const submitVerificationSchema = z.strictObject({expectedUpdatedAt:version});
export const reviewVerificationSchema = z.strictObject({
  verificationId:organizationIdSchema,
  expectedUpdatedAt:version,
  decision:z.enum(['APPROVED','REJECTED']),
  // Fixed, non-sensitive reasons; no free-form private data in this phase.
  reason:z.enum(['INSUFFICIENT_EVIDENCE','INCONSISTENT_INFORMATION','OUT_OF_SCOPE']).optional(),
}).superRefine((v,ctx)=>{
  if(v.decision==='REJECTED' && !v.reason) ctx.addIssue({code:'custom',path:['reason'],message:'Required for rejection'});
  if(v.decision==='APPROVED' && v.reason) ctx.addIssue({code:'custom',path:['reason'],message:'Not allowed for approval'});
});
