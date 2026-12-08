import {organizationHttpEnabled} from './organization-http.config.js';
import {ORGANIZATION_APPROVAL_ENABLED} from './verification.policy.js';
import {ORGANIZATION_ENROLLMENT_ENABLED} from './membership-registration.policy.js';
export function membershipHttpEnabled(env:Record<string,string|undefined>):boolean {
  if (env.NODE_ENV === 'production') {
    return (
      env.PROD_ORGANIZATION_TRANSACTION_ENABLED === 'true' &&
      env.PROD_ORGANIZATION_API_ENABLED === 'true' &&
      env.ORGANIZATION_MEMBERSHIP_ENABLED === 'true'
    );
  }

  return organizationHttpEnabled(env) &&
    env.ORGANIZATION_MEMBERSHIP_ENABLED === 'true';
}
export function membershipManagementEnabled():boolean {
 return Boolean(ORGANIZATION_APPROVAL_ENABLED) && Boolean(ORGANIZATION_ENROLLMENT_ENABLED);
}
