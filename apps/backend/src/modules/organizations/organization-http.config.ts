import { getR2ReadConfig } from '../../config/storage.js';
import { mediaUploadEnabled } from '../media/media-write.config.js';

// Disabled by default; isolated development/test only.
export function organizationHttpEnabled(env: Record<string, string | undefined>): boolean {
  return (env.NODE_ENV === 'development' || env.NODE_ENV === 'test') &&
    env.ORGANIZATION_MANAGEMENT_ENABLED === 'true';
}

export function organizationProductionApiEnabled(env: NodeJS.ProcessEnv): boolean {
  return env.NODE_ENV === 'production' && env.ORGANIZATION_MANAGEMENT_ENABLED === 'true' &&
    env.PROD_ORGANIZATION_TRANSACTION_ENABLED === 'true' && env.PROD_ORGANIZATION_API_ENABLED === 'true';
}

export function organizationPendingClosureEnabled(env: NodeJS.ProcessEnv): boolean {
  return organizationHttpEnabled(env) ||
    (organizationProductionApiEnabled(env) && env.PROD_ORGANIZATION_DRAFT_ENABLED === 'true');
}

export function organizationBrandingCapabilities(env: NodeJS.ProcessEnv = process.env) {
  const read = env.NODE_ENV === 'production'
    ? organizationProductionApiEnabled(env) && env.PROD_ORGANIZATION_DRAFT_ENABLED === 'true' &&
      getR2ReadConfig(env) !== null
    : organizationHttpEnabled(env);
  return { read, write: read && mediaUploadEnabled(env) };
}

// Test-only approval. The service must also check SELECT DATABASE() inside its transaction.
export const ORGANIZATION_APPROVAL_TEST_DATABASE = 'community_connect_phase10_review_test';
export function organizationTestApprovalEnabled(env: Record<string,string|undefined>): boolean {
  return env.NODE_ENV==='test' && organizationHttpEnabled(env) &&
    env.ORGANIZATION_EVIDENCE_SUBMISSION_ENABLED==='true' &&
    env.ORGANIZATION_EVIDENCE_INSPECTION_ENABLED==='true' &&
    env.ORGANIZATION_APPROVAL_TEST_ENABLED==='true';
}

// Evidence endpoints are limited to the same isolated test environment as approval.
export function organizationEvidenceTestEnabled(env: Record<string,string|undefined>, mode:'submission'|'inspection'): boolean {
  return env.NODE_ENV==='test' && organizationHttpEnabled(env) &&
    env[mode==='submission'?'ORGANIZATION_EVIDENCE_SUBMISSION_ENABLED':'ORGANIZATION_EVIDENCE_INSPECTION_ENABLED']==='true';
}


// ORG-008.3

export function organizationEvidenceDevelopmentEnabled(
 env:Record<string,string|undefined>
):boolean{

 if(
  env.NODE_ENV!=='development'||
  !organizationHttpEnabled(env)||
  env.ORGANIZATION_EVIDENCE_DEVELOPMENT_ENABLED!=='true'
 )return false;

 try{

  const url=new URL(env.DATABASE_URL??'');

  return url.protocol==='mysql:'&&
   ['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&
   url.pathname==='/community_connect';

 }catch{

  return false;

 }

}

export function organizationEvidenceEnabled(
 env:Record<string,string|undefined>,
 mode:'submission'|'inspection'
):boolean{

 if (env.NODE_ENV === "production") {
    return (
      env.PROD_ORGANIZATION_TRANSACTION_ENABLED === "true" &&
      env.PROD_ORGANIZATION_API_ENABLED === "true" &&
      env.PROD_ORGANIZATION_EVIDENCE_ENABLED === "true" &&
      env.PROD_R2_READ_ENABLED === "true" &&
      env.PROD_R2_WRITE_ENABLED === "true" &&
      env[
        mode === "submission"
          ? "ORGANIZATION_EVIDENCE_SUBMISSION_ENABLED"
          : "ORGANIZATION_EVIDENCE_INSPECTION_ENABLED"
      ] === "true"
    );
  }

  return organizationEvidenceTestEnabled(env,mode)||
  (
   organizationEvidenceDevelopmentEnabled(env)&&
   env[
    mode==='submission'
     ?'ORGANIZATION_EVIDENCE_SUBMISSION_ENABLED'
     :'ORGANIZATION_EVIDENCE_INSPECTION_ENABLED'
   ]==='true'
  );

}


// ORG-008.4A

export function organizationDevelopmentApprovalEnabled(
 env:Record<string,string|undefined>
):boolean{

 return organizationEvidenceDevelopmentEnabled(env)&&
  env.ORGANIZATION_EVIDENCE_SUBMISSION_ENABLED==='true'&&
  env.ORGANIZATION_EVIDENCE_INSPECTION_ENABLED==='true'&&
  env.ORGANIZATION_APPROVAL_DEVELOPMENT_ENABLED==='true';

}


// PROD-02.8D
export function organizationProductionApprovalEnabled(
  env: Record<string, string | undefined>
): boolean {
  return (
    env.NODE_ENV === "production" &&
    env.PROD_ORGANIZATION_APPROVAL_ENABLED === "true" &&
    organizationEvidenceEnabled(env, "submission") &&
    organizationEvidenceEnabled(env, "inspection")
  );
}

export function organizationReviewActions(env: NodeJS.ProcessEnv = process.env) {
  const production = env.NODE_ENV === 'production';
  const review = production
    ? organizationProductionApiEnabled(env) && env.PROD_ORGANIZATION_REVIEW_READ_ENABLED === 'true'
    : organizationHttpEnabled(env);
  const inspect = review && organizationEvidenceEnabled(env, 'inspection');
  const productionApproval = review && organizationProductionApprovalEnabled(env);
  const approvalMode = productionApproval ? 'production'
    : inspect && organizationDevelopmentApprovalEnabled(env) ? 'development'
    : inspect && organizationTestApprovalEnabled(env) ? 'test'
    : null;
  return { inspect, approvalMode, reject: production ? productionApproval : review };
}
