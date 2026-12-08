import {organizationHttpEnabled} from './organization-http.config.js';
import {ORGANIZATION_APPROVAL_ENABLED} from './verification.policy.js';
import {ORGANIZATION_ENROLLMENT_ENABLED} from './membership-registration.policy.js';
export function membershipHttpEnabled(env:Record<string,string|undefined>):boolean {
 return organizationHttpEnabled(env) && env.ORGANIZATION_MEMBERSHIP_ENABLED==='true';
}
export function membershipManagementEnabled():boolean {
 return Boolean(ORGANIZATION_APPROVAL_ENABLED) && Boolean(ORGANIZATION_ENROLLMENT_ENABLED);
}
