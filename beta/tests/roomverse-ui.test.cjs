'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/roomverse-ui.js'),'utf8');
const env=new Function('document',src+';return {rvPayload,rvError,rvShield,rvResources,rvEmblems,rvPageContent,setState:s=>{rvState=s}}')({addEventListener(){}});
test('retries reuse the request nonce; a changed identity or room uses a new nonce',()=>{
 let next=0;const uuid=()=>String(++next),s={draft:{name:'Forest',description:'',visibility:'invite',language:'ru',emblem:'oak',attach:false},room:'room-a',attempt:null};
 const p=env.rvPayload(s,uuid);assert.equal(p.nonce,'1');assert.equal(p.eventId,null);assert.deepEqual(env.rvPayload(s,uuid),p);assert.equal(next,1);
 s.draft.attach=true;const linked=env.rvPayload(s,uuid);assert.equal(linked.nonce,'2');assert.equal(linked.eventId,'room-a');
 s.draft.name='New forest';assert.equal(env.rvPayload(s,uuid).nonce,'3');assert.equal(next,3);
});
test('only vetted emblem presets and known resources are rendered',()=>{
 assert.equal(Object.keys(env.rvEmblems).length,6);
 assert.deepEqual(Object.keys(env.rvResources),['gold','food','wood','stone']);
 assert.equal(env.rvShield('invalid'),env.rvShield('oak'));
 assert.ok(!env.rvShield('<img src=x>').includes('<img'));
});
