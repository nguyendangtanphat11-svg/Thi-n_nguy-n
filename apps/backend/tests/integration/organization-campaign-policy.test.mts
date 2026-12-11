import assert from 'node:assert/strict';
import test from 'node:test';
import { canReadManagedCampaigns } from '../../src/modules/campaigns/campaign-draft.policy.js';
import { canCreateCampaignDraft } from '../../src/modules/campaigns/campaign.policy.js';
import { organizationReviewActions } from '../../src/modules/organizations/organization-http.config.js';
import { canReviewPendingOrganization, canSubmitOrganizationVerification } from '../../src/modules/organizations/verification.policy.js';
import { canCreateDraft } from '../../src/modules/organizations/profile.policy.js';
import { mapInteractionDatabaseError } from '../../src/modules/interactions/interaction-error.policy.js';

const flags = {
  NODE_ENV: 'production',
  ORGANIZATION_MANAGEMENT_ENABLED: 'true',
  PROD_ORGANIZATION_TRANSACTION_ENABLED: 'true',
  PROD_ORGANIZATION_API_ENABLED: 'true',
  PROD_ORGANIZATION_REVIEW_READ_ENABLED: 'true',
  PROD_ORGANIZATION_EVIDENCE_ENABLED: 'true',
  PROD_R2_READ_ENABLED: 'true',
  PROD_R2_WRITE_ENABLED: 'true',
  ORGANIZATION_EVIDENCE_SUBMISSION_ENABLED: 'true',
  ORGANIZATION_EVIDENCE_INSPECTION_ENABLED: 'true',
};

test('review detail exposes only organization review operations mounted in the current environment', () => {
  assert.deepEqual(organizationReviewActions(flags), {inspect:true, approvalMode:null, reject:false});
  assert.deepEqual(organizationReviewActions({...flags,PROD_ORGANIZATION_APPROVAL_ENABLED:'true'}),
    {inspect:true, approvalMode:'production', reject:true});
  assert.deepEqual(organizationReviewActions({...flags,PROD_ORGANIZATION_REVIEW_READ_ENABLED:'false'}),
    {inspect:false, approvalMode:null, reject:false});
  assert.deepEqual(organizationReviewActions({NODE_ENV:'development',ORGANIZATION_MANAGEMENT_ENABLED:'true'}),
    {inspect:false, approvalMode:null, reject:true});
});

test('only independent MFA reviewers can decide and the owner can resubmit a rejected organization', () => {
  const pending = {id:10n,createdBy:1n,status:'PENDING'};
  const reviewer = {userId:2n,active:true,emailVerified:true,roles:['ADMIN'],permissions:['verification.review'],mfaVerified:true};
  assert.equal(canReviewPendingOrganization(reviewer,pending,'PENDING',[]),true);
  assert.equal(canReviewPendingOrganization({...reviewer,mfaVerified:false},pending,'PENDING',[]),false);
  assert.equal(canReviewPendingOrganization(reviewer,pending,'PENDING',[reviewer.userId]),false);
  const owner = {userId:1n,active:true,emailVerified:true,roles:['USER'],permissions:['verification.submit'],mfaVerified:false};
  const membership = {organizationId:pending.id,userId:owner.userId,memberRole:'OWNER',status:'ACTIVE'};
  const rejected = {...pending,status:'REJECTED'};
  assert.equal(canCreateDraft(owner),true);
  assert.equal(canCreateDraft({...owner,roles:['ADMIN']}),false);
  assert.equal(canSubmitOrganizationVerification(owner,rejected,membership,true,true,'REJECTED'),true);
  assert.equal(canSubmitOrganizationVerification({...owner,roles:['ADMIN']},rejected,membership,true,true,'REJECTED'),false);
  assert.equal(canSubmitOrganizationVerification(owner,rejected,membership,true,true,'PENDING'),false);
});

test('campaign management requires an active owner or manager in the requested organization', () => {
  const user = {userId:2n,active:true,emailVerified:true,roles:['USER'],permissions:[],mfaVerified:false};
  const org = {id:10n,createdBy:1n,status:'APPROVED'};
  const manager = {organizationId:org.id,userId:user.userId,memberRole:'MANAGER',status:'ACTIVE'};
  const now = new Date('2026-12-12T00:00:00.000Z');
  const current = {status:'APPROVED',reviewedAt:new Date('2026-12-11'),expiresAt:new Date('2026-12-13')};
  const scope = {organizationAreaActive:true,campaignAreaActive:true,categoryEligible:true};
  assert.equal(canReadManagedCampaigns(user,org,manager),true);
  assert.equal(canCreateCampaignDraft(user,org,manager,current,now,scope),true);
  assert.equal(canReadManagedCampaigns(user,org,{...manager,memberRole:'MEMBER'}),false);
  assert.equal(canReadManagedCampaigns(user,org,{...manager,organizationId:11n}),false);
  assert.equal(canReadManagedCampaigns({...user,roles:['ADMIN']},org,manager),false);
  assert.equal(canCreateCampaignDraft({...user,roles:['ADMIN']},org,manager,current,now,scope),false);
  assert.equal(canCreateCampaignDraft(user,org,manager,{...current,expiresAt:now},now,scope),false);
});

test('database column grants surface as a controlled service error', () => {
  const error = Object.assign(new Error('raw database diagnostic'), {
    name:'PrismaClientKnownRequestError', code:'P2010',
    meta:{driverAdapterError:{cause:{originalCode:'1143'}}},
  });
  assert.equal((mapInteractionDatabaseError(error) as {code:string}).code,'COMMUNITY_SERVICE_UNAVAILABLE');
  error.meta.driverAdapterError.cause.originalCode='1064';
  assert.equal(mapInteractionDatabaseError(error),error);
});
