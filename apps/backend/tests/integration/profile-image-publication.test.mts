import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPublishedProfileImage, needsProfileImagePublication } from '../../src/modules/users/profile-image-publication.policy.js';
import type { CommunityProfileFacts } from '../../src/modules/community/community-access.policy.js';
import type { MediaRepositoryCandidate } from '../../src/modules/media/media-repository.types.js';
import { COMMUNITY_LOCAL_STORAGE_PROVIDER } from '../../src/modules/media/media-storage-key.js';

const account = { id: 1n, status: 'ACTIVE', deletedAt: null };
const profile: CommunityProfileFacts = {account, visibility: 'PUBLIC', avatarMediaId: 10n, coverMediaId: 11n};
function candidate(status = 'APPROVED', visibility: 'PRIVATE'|'PUBLIC' = 'PUBLIC'): MediaRepositoryCandidate {
  return { purpose:'AVATAR', storage:{provider:COMMUNITY_LOCAL_STORAGE_PROVIDER,key:'test-fixture'},
    facts:{id:10n,uploader:account,status,visibility,deletedAt:null},
    metadata:{id:10n,status,visibility,mime_type:'image/png',file_size:1n,original_name:'test.png',created_at:new Date(0)} };
}
const published = () => candidate();
test('approved public current avatar is eligible for scoped delivery',()=>assert.equal(isPublishedProfileImage(profile,published(),'AVATAR'),true));
test('pending private current avatar can be published by explicit owner save, not delivered yet',()=>{const m=candidate('PENDING','PRIVATE');assert.equal(needsProfileImagePublication(profile,m,'AVATAR'),true);assert.equal(isPublishedProfileImage(profile,m,'AVATAR'),false);});
test('approved private current avatar requires explicit publication',()=>{const m=candidate('APPROVED','PRIVATE');assert.equal(needsProfileImagePublication(profile,m,'AVATAR'),true);assert.equal(isPublishedProfileImage(profile,m,'AVATAR'),false);});
test('private profile denies public delivery and publication',()=>{const p={...profile,visibility:'PRIVATE'};assert.equal(isPublishedProfileImage(p,published(),'AVATAR'),false);assert.equal(needsProfileImagePublication(p,candidate('PENDING','PRIVATE'),'AVATAR'),false);});
test('hidden and rejected media cannot be republished or delivered',()=>{for(const status of ['HIDDEN','REJECTED']){assert.equal(needsProfileImagePublication(profile,candidate(status,'PRIVATE'),'AVATAR'),false);assert.equal(isPublishedProfileImage(profile,candidate(status),'AVATAR'),false);}});
test('unlinked or replaced image denied',()=>{for(const id of [null,12n]){const p={...profile,avatarMediaId:id};assert.equal(isPublishedProfileImage(p,published(),'AVATAR'),false);assert.equal(needsProfileImagePublication(p,candidate('PENDING','PRIVATE'),'AVATAR'),false);}});
test('same media in both slots denied',()=>assert.equal(isPublishedProfileImage({...profile,coverMediaId:10n},published(),'AVATAR'),false));
test('wrong slot denied',()=>assert.equal(isPublishedProfileImage(profile,published(),'COVER'),false));
test('other owner denied',()=>{const m=published();assert.equal(isPublishedProfileImage(profile,{...m,facts:{...m.facts,uploader:{...account,id:2n}}},'AVATAR'),false);});
test('deleted media or inactive account denied',()=>{const m=published();assert.equal(isPublishedProfileImage(profile,{...m,facts:{...m.facts,deletedAt:new Date()}},'AVATAR'),false);assert.equal(isPublishedProfileImage({...profile,account:{...account,status:'SUSPENDED'}},m,'AVATAR'),false);});
test('inconsistent metadata denied',()=>{const m=published();assert.equal(isPublishedProfileImage(profile,{...m,metadata:{...m.metadata,visibility:'PRIVATE'}},'AVATAR'),false);assert.equal(isPublishedProfileImage(profile,{...m,metadata:{...m.metadata,id:99n}},'AVATAR'),false);});
test('non-image denied',()=>{const m=published();assert.equal(isPublishedProfileImage(profile,{...m,metadata:{...m.metadata,mime_type:'video/mp4'}},'AVATAR'),false);});
test('approved public cover is eligible only in cover slot',()=>{const m=published();const cover:MediaRepositoryCandidate={...m,purpose:'COVER',facts:{...m.facts,id:11n},metadata:{...m.metadata,id:11n}};assert.equal(isPublishedProfileImage(profile,cover,'COVER'),true);assert.equal(isPublishedProfileImage(profile,cover,'AVATAR'),false);});
