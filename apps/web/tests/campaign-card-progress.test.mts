import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCardProgress} from '../src/features/organizations/campaign-card-progress.ts';
const donation={campaignId:'10',simulation:true,targetAmount:'1000',totalAmount:'250',saved:false};
const volunteer={campaignId:'10',simulation:true,targetVolunteers:8,registeredCount:3,registered:false};
test('simulation fundraising uses integer amounts',()=>{assert.equal(parseCardProgress(donation,'10','FUNDRAISING')?.percent,25);});
test('simulation volunteer uses count, not currency',()=>{const p=parseCardProgress(volunteer,'10','VOLUNTEER');assert.equal(p?.percent,37.5);assert.match(p!.current,/người$/);});
test('zero progress is valid and over target is capped',()=>{assert.equal(parseCardProgress({...donation,totalAmount:'0'},'10','FUNDRAISING')?.percent,0);const p=parseCardProgress({...donation,totalAmount:'900719925474099300000'},'10','FUNDRAISING');assert.equal(p?.percent,100);assert.equal(p?.overTarget,true);});
test('invalid or non simulation response is unavailable',()=>{for(const v of [null,{...donation,simulation:false},{...donation,campaignId:'11'},{...donation,saved:true},{...donation,targetAmount:'0'},{...donation,totalAmount:'-1'}])assert.equal(parseCardProgress(v,'10','FUNDRAISING'),null);assert.equal(parseCardProgress({...volunteer,registeredCount:1.2},'10','VOLUNTEER'),null);});
