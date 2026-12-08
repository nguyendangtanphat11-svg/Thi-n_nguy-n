import {isCurrentVerification} from './foundation.policy.js';
import type {PrincipalFacts,OrganizationFacts,VerificationFacts} from './foundation.types.js';
// Remains closed until verified-organization enrollment and participant protection are accepted.
export const ORGANIZATION_ENROLLMENT_ENABLED = false;
export function canRequestMembership(p:PrincipalFacts,o:OrganizationFacts,v:VerificationFacts|null,areaActive:boolean,existing:boolean,now:Date,enabled:boolean):boolean {
 return enabled===true && p.active===true && p.emailVerified===true && p.userId>0n &&
 p.userId!==o.createdBy && o.status==='APPROVED' && areaActive===true && !existing && isCurrentVerification(v,now);
}
