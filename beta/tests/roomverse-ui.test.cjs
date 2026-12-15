'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/roomverse-ui.js'),'utf8');
const env=new Function('document',src+';return {rvPayload,rvError,rvShield,rvResources,rvEmblems,rvPageContent,rvSetRoom,rvDenied,rvDiscoveryState,rvDiscoveryMerge,rvDiscoveryURL,setState:s=>{rvState=s}}')({addEventListener(){}});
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

test('discovery deduplicates pages and safely encodes user search and cursor',()=>{
 const a={id:'a',name:'A'},b={id:'b',name:'B'};
 assert.deepEqual(env.rvDiscoveryMerge([a],[a,b,null,{}]),[a,b]);assert.equal(env.rvDiscoveryURL('Лес & ?','id&other'),'/roomverse/kingdoms?q='+encodeURIComponent('Лес & ?')+'&limit=20&after=id%26other');
 assert.deepEqual(env.rvDiscoveryState(),{query:'',rows:[],cursor:null,status:'idle',request:0,retryMore:false});assert.equal(env.rvShield('constructor'),env.rvShield('oak'));assert.equal(env.rvShield('__proto__'),env.rvShield('oak'));
});
test('stale discovery results cannot replace a later search or a closed discovery view',async()=>{
 const pending=[],state={owner:'pilot-a',access:true,discovery:null};let paint=0;
 const run=new Function('document','api','me','tab','profileSection','$',src+';rvState=arguments[6];return {rvDiscover,rvDiscoveryState}')({addEventListener(){}},url=>new Promise((resolve,reject)=>pending.push({url,resolve,reject})),{id:'pilot-a'},'profile','roomverse',()=>null,state);
 state.discovery=run.rvDiscoveryState();const old=run.rvDiscover(state,'old'),fresh=run.rvDiscover(state,'fresh');
 pending[1].resolve({kingdoms:[{id:'fresh'}],nextCursor:'page2'});await fresh;pending[0].resolve({kingdoms:[{id:'old'}],nextCursor:null});await old;assert.deepEqual(state.discovery.rows,[{id:'fresh'}]);
 const more=run.rvDiscover(state,'fresh',true);pending[2].resolve({kingdoms:[{id:'fresh'},{id:'second'}],nextCursor:null});await more;assert.deepEqual(state.discovery.rows,[{id:'fresh'},{id:'second'}]);
 const closed=run.rvDiscover(state,'closed');state.discovery=null;pending[3].resolve({kingdoms:[{id:'private'}],nextCursor:null});await closed;assert.equal(state.discovery,null);
});
