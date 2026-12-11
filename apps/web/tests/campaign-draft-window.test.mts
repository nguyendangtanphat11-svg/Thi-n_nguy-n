import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
 draftPayload,
 validCampaignDraftWindow
} from '../src/features/organizations/campaign-draft.api.ts';

test('campaign drafts reject a past start or a non-increasing interval',()=>{
 const now=Date.parse('2026-12-11T10:00:00.000Z');
 const startsAt='2026-12-11T10:00:00.000Z';
 const endsAt='2026-12-11T10:01:00.000Z';

 assert.equal(validCampaignDraftWindow(startsAt,endsAt,now),true);
 assert.equal(validCampaignDraftWindow(startsAt,endsAt,now+1),false);
 assert.equal(validCampaignDraftWindow(startsAt,startsAt,now),false);
 assert.equal(validCampaignDraftWindow(endsAt,startsAt,now),false);
 assert.equal(validCampaignDraftWindow('',endsAt,now),false);

 const draft={title:'Draft',description:'Description',goal:'',categoryId:'1',areaId:'2',startsAt,endsAt};
 assert.deepEqual(draftPayload(draft,draft.areaId,now),draft);
 assert.throws(()=>draftPayload(draft,draft.areaId,now+1));
});
