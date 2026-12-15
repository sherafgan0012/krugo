'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/roomverse-ui.js'),'utf8');
const env=new Function('document',src+';return {rvPayload,rvError,rvShield,rvResources,rvEmblems,rvPageContent,rvSetRoom,rvAccessDenied,rvTerrainPreview,setState:s=>{rvState=s}}')({addEventListener(){}});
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

test('founding room consent is cleared on navigation to a different room',()=>{const s={room:'a',draft:{attach:true}};env.rvSetRoom(s,'a');assert.equal(s.draft.attach,true);env.rvSetRoom(s,'b');assert.equal(s.draft.attach,false);s.draft.attach=true;env.rvSetRoom(s,null);assert.equal(s.draft.attach,false)});
test('pilot revocation clears cached membership without treating ordinary unavailable kingdom as revoked',()=>{for(const e of [{status:401},{status:404,message:'roomverse_unavailable'},{status:404,message:'kingdom_unavailable'},{status:503}]){const s={access:true,kingdom:{name:'private'},attempt:{},membershipPanel:{},applicationNonces:new Map([['x','y']]),invitationNonces:new Map([['x','y']]),draft:{attach:true}};const denied=e.status===401||e.message==='roomverse_unavailable';assert.equal(env.rvAccessDenied(s,e),denied);assert.equal(s.kingdom===null,denied);assert.equal(s.applicationNonces.size,denied?0:1);assert.equal(s.invitationNonces.size,denied?0:1)}});
test('unknown prototype emblem names fall back to a safe preset',()=>{assert.equal(env.rvShield('constructor'),env.rvShield('oak'));assert.equal(env.rvShield('__proto__'),env.rvShield('oak'))});
test('saved plot grid sorts nine real slots and refuses missing or malformed data',()=>{const render=new Function('document','t',src+';return rvTerrainPreview')({addEventListener(){}},a=>a);const plots=Array.from({length:9},(_,i)=>({slot:9-i,terrain:i===0?'mountain':'forest'}));const view=render(plots);assert.ok(view.includes('9 SAVED PLOTS'));assert.equal((view.match(/data-rv-plot=/g)||[]).length,9);assert.ok(view.indexOf('data-rv-plot="1"')<view.indexOf('data-rv-plot="9"'));for(const invalid of [null,[],plots.slice(1),[...plots.slice(1),plots[1]],plots.map(p=>({...p,terrain:'constructor'}))]){const html=render(invalid);assert.ok(html.includes('Territory data is unavailable'));assert.ok(!html.includes('data-rv-plot='))}});

test('gathering limits derive from snapshot and capped reward is displayed',()=>{const render=new Function('document','t','esc',src+';return {rvGatherRemaining,rvGatherHTML}')({addEventListener(){}},a=>a,String);const kingdom={actions_used:2,profession:'woodcutter',treasury:{gold:5000,food:200,wood:4998,stone:150}};assert.equal(render.rvGatherRemaining(kingdom),1);assert.equal(render.rvGatherRemaining({actions_used:3}),0);assert.equal(render.rvGatherRemaining({}),null);const html=render.rvGatherHTML({kingdom},{selected:'wood',busy:false});assert.ok(html.includes('Confirm gathering +2'));assert.ok(html.includes('data-rv-members-id="gold" aria-pressed="false" disabled'));assert.ok(render.rvGatherHTML({kingdom:{...kingdom,actions_used:3}},{selected:'wood',busy:false}).includes('All daily actions used'))});

test('profession cards describe matching bonus and disable changes during cooldown',()=>{const render=new Function('document','t','esc','lang',src+';return {rvProfessionEntry,rvProfessionHTML}')({addEventListener(){}},a=>a,String,'en');const kingdom={profession:null,profession_can_change:true,reputation:0};const html=render.rvProfessionHTML({kingdom},{selected:'woodcutter'});assert.equal((html.match(/data-rv-members-action="profession-select"/g)||[]).length,4);assert.ok(html.includes('+5 Wood'));assert.ok(html.includes('Confirm profession'));const locked=render.rvProfessionHTML({kingdom:{...kingdom,profession:'farmer',profession_can_change:false,profession_changed_at:'2026-12-15T00:00:00Z'}},{selected:'miner'});assert.ok(locked.includes('Next change:'));assert.ok(!locked.includes('profession-confirm'));assert.equal((locked.match(/disabled/g)||[]).length,4)});
