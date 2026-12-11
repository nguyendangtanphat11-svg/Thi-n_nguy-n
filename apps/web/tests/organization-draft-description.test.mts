import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
 draftPayload,
 organizationDraftDescription
} from '../src/features/organizations/organization-draft.api.ts';

const details={
 type:'Nhóm thiện nguyện',
 scope:' Hỗ trợ cộng đồng ',
 website:' https://example.org '
};

test('organization draft reserves description space for the submitted public fields',()=>{
 const empty=organizationDraftDescription('',details);
 assert.equal(empty.value,[
  'Loại hình tổ chức: Nhóm thiện nguyện',
  'Lĩnh vực hoạt động: Hỗ trợ cộng đồng',
  'Website tổ chức: https://example.org'
 ].join('\n'));
 const description='a'.repeat(empty.maxLength);
 const full=organizationDraftDescription(description,details);
 assert.equal(full.length,full.maxLength);
 assert.equal(full.value.length,4000);
 const payload={name:'QA form',areaId:'1',description:full.value};
 assert.deepEqual(draftPayload(payload),payload);

 const overflow=organizationDraftDescription(description+'a',details);
 assert.ok(overflow.length>overflow.maxLength);
 assert.throws(()=>draftPayload({...payload,description:overflow.value}));
});

test('organization draft recalculates budget without a website and keeps the full limit for edits',()=>{
 const withWebsite=organizationDraftDescription(' Mô tả ',details);
 const withoutWebsite=organizationDraftDescription(' Mô tả ',{...details,website:' '});
 assert.ok(withoutWebsite.maxLength>withWebsite.maxLength);
 assert.ok(!withoutWebsite.value.includes('Website'));
 assert.equal(withoutWebsite.length,'Mô tả'.length);
 assert.deepEqual(organizationDraftDescription(' Mô tả '),{
  value:'Mô tả',maxLength:4000,length:'Mô tả'.length
 });
});
