import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paths } from '../src/routes/paths';
import { getSiteLayout, getSiteSection, siteHasFooter, siteNavigation } from '../src/layouts/site-layout-contract';

test('six primary routes retain existing URLs',()=>{
  assert.deepEqual(siteNavigation.map(x=>x.section),['home','aid','community','organization','map','nova']);
  for(const item of siteNavigation) assert.equal(paths[item.id],item.href);
  const declared = new Set<string>(Object.values(paths));
  const base = 'https://community-connect.example';
  for(const item of siteNavigation) for(const link of item.links) {
    const url = new URL(link.href,base);
    assert.equal(url.origin,base,link.href);
    assert.ok(declared.has(url.pathname),link.href);
    if(url.search) {
      assert.equal(url.pathname,paths.organizations,link.href);
      assert.ok(['?view=discover','?view=mine'].includes(url.search),link.href);
    }
  }
});
test('marketplace and workspace are independent from social rails',()=>{
  for(const id of ['home','mutualAid','volunteers','request','resource','organizations','organization','campaigns','campaign'] as const) assert.equal(getSiteLayout(id),'marketplace');
  for(const id of ['feed','post','groups','groupDetail','profile','friends','search'] as const) assert.equal(getSiteLayout(id),'community');
  for(const id of ['registrations','history','privacy','notifications','organizationDashboard'] as const) assert.equal(getSiteLayout(id),'personal');
  for(const id of ['map','nova','messages','conversation'] as const) assert.equal(getSiteLayout(id),'workspace');
});
test('deep links select parent section and immersive layouts have no footer',()=>{
  assert.equal(getSiteSection('groupDetail'),'community');assert.equal(getSiteSection('request'),'aid');assert.equal(getSiteSection('campaign'),'organization');
  assert.equal(siteHasFooter('workspace'),false);assert.equal(siteHasFooter('community'),false);assert.equal(siteHasFooter('marketplace'),true);assert.equal(siteHasFooter('personal'),true);
});
