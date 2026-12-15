'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/roomverse-ui.js'),'utf8');
const env=new Function('document',src+';return {rvPayload,rvError,rvShield,rvResources,rvEmblems,rvPageContent,rvSetRoom,rvDenied,setState:s=>{rvState=s}}')({addEventListener(){}});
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

test('link consent cannot carry over to another live room or profile',()=>{
 const s={room:'room-a',draft:{attach:true}};
 env.rvSetRoom(s,'room-a');assert.equal(s.draft.attach,true);
 env.rvSetRoom(s,'room-b');assert.equal(s.room,'room-b');assert.equal(s.draft.attach,false);
 s.draft.attach=true;env.rvSetRoom(s,null);assert.equal(s.room,null);assert.equal(s.draft.attach,false);
});
test('revoked pilot access clears sensitive kingdom state while network failure permits retry',()=>{
 for(const status of [401,404,503]){const s={access:true,kingdom:{name:'Private'},attempt:{nonce:'one'},status:'ready',error:'',draft:{attach:true}};assert.equal(env.rvDenied(s,{status}),status!==503);assert.equal(s.access,status===503);assert.equal(s.kingdom===null,status!==503);assert.equal(s.attempt===null,status!==503);assert.equal(s.draft.attach,status===503);}
});
