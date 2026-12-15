'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const rv=require('../roomverse');
test('playtest defaults and XP boundaries',()=>{
 assert.deepEqual(rv.DEFAULTS.treasury,{gold:200,food:200,wood:200,stone:150});
 assert.equal(rv.DEFAULTS.dailyActions,3);assert.equal(rv.DEFAULTS.maxCitizens,50);
 assert.deepEqual([0,99,100,299,300,749,750,1499,1500,2999,3000,4000].map(rv.levelForXp),[1,1,2,2,3,3,4,4,5,5,6,6]);
 for(const value of [-1,1.5,NaN,Infinity,'100'])assert.throws(()=>rv.levelForXp(value),RangeError);
});
test('UTC calendar boundary is independent of offset',()=>{
 assert.equal(rv.utcDay('2026-12-15T00:01:00+03:00'),'2026-12-14');
 assert.equal(rv.utcDay('2026-12-14T23:59:00-03:00'),'2026-12-15');
 assert.equal(rv.utcDay(0),'1970-01-01');
 for(const value of [null,false,true,undefined,[],{},{valueOf:()=>0},NaN,Infinity,'invalid','',new Date(NaN)])assert.throws(()=>rv.utcDay(value),RangeError);
});
test('flag fails closed; explicit persistent-account allowlist is required',()=>{
 const user={id:'pilot-a',persistent:true};
 for(const env of [{},{ROOMVERSE_ENABLED:'1',ROOMVERSE_PILOT_USER_IDS:'pilot-a'},{ROOMVERSE_ENABLED:'true'},{ROOMVERSE_ENABLED:'true',ROOMVERSE_PILOT_USER_IDS:'*'}])assert.equal(rv.allowed(user,rv.pilotConfig(env)),false);
 const cfg=rv.pilotConfig({ROOMVERSE_ENABLED:'true',ROOMVERSE_PILOT_USER_IDS:' pilot-a, pilot-b, * '});
 assert.equal(rv.allowed(user,cfg),true);assert.equal(rv.allowed({...user,persistent:false},cfg),false);assert.equal(rv.allowed({id:'stranger',persistent:true},cfg),false);
});
test('authenticated config discloses only per-account access',()=>{
 let handler;const auth=()=>{};rv.register({get(path,middleware,fn){assert.equal(middleware,auth);if(path==='/api/roomverse/config')handler=fn},post(){}},null,auth,rv.pilotConfig({ROOMVERSE_ENABLED:'true',ROOMVERSE_PILOT_USER_IDS:'pilot-a'}));
 const output=user=>{let result;handler({user},{json:data=>{result=data}});return result};
 assert.deepEqual(output({id:'pilot-a',persistent:true}),{enabled:true});
 assert.deepEqual(output({id:'stranger',persistent:true}),{enabled:false});
});
test('migration uses one transaction with an advisory lock, rolls back and releases on failure',async()=>{
 for(const failure of [false,true]){
  const calls=[];let released=false;
  const pool={connect:async()=>({query:async sql=>{calls.push(sql);if(failure&&sql.includes('CREATE TABLE'))throw Error('DDL failure')},release(){released=true}})};
  if(failure)await assert.rejects(rv.migrate(pool),/DDL failure/);else await rv.migrate(pool);
  assert.equal(calls[0],'BEGIN');assert.ok(calls[1].includes('pg_advisory_xact_lock'));assert.ok(calls[2].includes('rv_members_one_citizenship'));assert.equal(calls.at(-1),failure?'ROLLBACK':'COMMIT');assert.equal(released,true);
 }
});

const nonce='00000000-0000-4000-8000-000000000001';
const input={name:'  Лесное   королевство  ',description:'  Fictional   realm ',language:'ru',visibility:'invite',emblem:'oak',nonce};
test('founding input normalizes Unicode and whitespace without accepting client balances or user IDs',()=>{
 assert.deepEqual(rv.foundingInput(input),{name:'Лесное королевство',description:'Fictional realm',visibility:'invite',language:'ru',emblem:'oak',eventId:null,nonce});
 assert.equal(rv.foundingInput({...input,gold:9999}),null);
 assert.equal(rv.foundingInput({...input,userId:'other'}),null);
 assert.equal(rv.foundingInput({...input,description:null}),null);
 assert.equal(rv.foundingInput({...input,name:'ab'}),null);
 assert.equal(rv.foundingInput({...input,name:'a'.repeat(41)}),null);
 assert.equal(rv.foundingInput({...input,name:'king\u202e dom'}),null);
 assert.equal(rv.foundingInput({...input,description:'bad\ntext'}),null);
 assert.equal(rv.foundingInput({...input,visibility:'secret'}),null);
 assert.equal(rv.foundingInput({...input,emblem:'javascript:foo'}),null);
 assert.equal(rv.foundingInput({...input,nonce:'wrong'}),null);
 assert.equal(rv.foundingInput({...input,eventId:'../../other'}),null);
});
test('slug is bounded, unique by generated ID, and works for non-Latin names',()=>{
 assert.equal(rv.kingdomSlug('  Forest & River  ',nonce),'forest-river-'+nonce);
 assert.equal(rv.kingdomSlug('Лесное королевство',nonce),'kingdom-'+nonce);
 assert.ok(rv.kingdomSlug('x'.repeat(40),nonce).length<=80);
});
test('all non-config routes are behind the same fail-closed account guard',()=>{
 const handlers=new Map(),auth=()=>{};
 const app={get:(p,...h)=>handlers.set(p,h),post:(p,...h)=>handlers.set(p,h)};
 rv.register(app,null,auth,rv.pilotConfig({ROOMVERSE_ENABLED:'true',ROOMVERSE_PILOT_USER_IDS:'pilot-a'}));
 for(const path of ['/api/roomverse/me','/api/roomverse/kingdoms']){
  const [authenticate,guard]=handlers.get(path);assert.equal(authenticate,auth);
  let status,next=0;const res={status:n=>{status=n;return res},json(){}};
  guard({user:{id:'other',persistent:true}},res,()=>next++);assert.equal(status,404);assert.equal(next,0);
  guard({user:{id:'pilot-a',persistent:false}},res,()=>next++);assert.equal(next,0);
  guard({user:{id:'pilot-a',persistent:true}},res,()=>next++);assert.equal(next,1);
 }
});

test('discovery input is bounded, normalized and rejects arbitrary filters',()=>{
 assert.deepEqual(rv.discoveryInput({}),{q:'',limit:20,after:null});
 assert.deepEqual(rv.discoveryInput({q:'  Лес  ',limit:'1',after:nonce}),{q:'Лес',limit:1,after:nonce});
 for(const q of [{limit:'0'},{limit:'31'},{limit:'01'},{limit:['2']},{after:'invalid'},{q:'a'.repeat(41)},{q:'bad\ntext'},{visibility:'invite'}])assert.equal(rv.discoveryInput(q),null);
});
test('discovery requests bounded rows and returns a keyset cursor with no extra row',async()=>{
 const rows=[{id:'one',name:'One'},{id:'two',name:'Two'}];let params;
 const db={query:async(sql,args)=>{assert.ok(sql.includes("k.visibility='public'"));assert.ok(sql.includes('beta_blocks'));params=args;return {rows}}};
 assert.deepEqual(await rv.discoverKingdoms(db,'pilot-a',{q:'%',limit:'1'}),{kingdoms:[rows[0]],nextCursor:'one'});
 assert.deepEqual(params,['pilot-a',null,'%',2]);
 assert.deepEqual(await rv.discoverKingdoms(db,'pilot-a',{limit:'2'}),{kingdoms:rows,nextCursor:null});
});

test('application and decision accept only the defined payload',()=>{
 assert.equal(rv.applicationInput({nonce:nonce.toUpperCase()}),nonce);
 for(const body of [null,[],{}, {nonce:'bad'}, {nonce,user_id:'other'}, {nonce,status:'approved'}])assert.equal(rv.applicationInput(body),null);
 for(const action of ['approve','decline','withdraw'])assert.equal(rv.decisionInput({action}),action);
 for(const body of [null,{}, {action:'join'}, {action:'approve',role:'governor'}])assert.equal(rv.decisionInput(body),null);
});
test('membership operations are gated and reject malformed input before database access',async()=>{
 await assert.rejects(rv.applyCitizenship(null,'a',nonce,{nonce:'bad'},{}),e=>e.status===400);
 await assert.rejects(rv.decideCitizenship(null,'a',nonce,nonce,{action:'join'},{}),e=>e.status===400);
 const handlers=new Map(),auth=()=>{};
 rv.register({get:(p,...h)=>handlers.set(p,h),post:(p,...h)=>handlers.set(p,h)},null,auth,rv.pilotConfig({}));
 for(const p of ['/api/roomverse/applications','/api/roomverse/kingdoms/:id/applications','/api/roomverse/kingdoms/:id/applications/:applicationId']){
  const [authenticate,guard]=handlers.get(p);assert.equal(authenticate,auth);let status;
  const res={status:n=>{status=n;return res},json(){}};
  guard({user:{id:'a',persistent:true}},res,()=>{throw Error('must not pass')});assert.equal(status,404);
 }
});

test('departure requires explicit confirmation and rejects spoofed account identifiers',async()=>{
 assert.equal(rv.leaveInput({confirm:true,nonce}),nonce);
 for(const body of [null,{}, {confirm:'true',nonce},{confirm:false,nonce},{confirm:true,nonce,userId:'other'},{confirm:true},{confirm:true,nonce:'bad'}])assert.equal(rv.leaveInput(body),null);
 await assert.rejects(rv.leaveKingdom(null,'a',nonce,{confirm:false}),e=>e.status===400);
});

test('invitation targets and responses are constrained to the approved API fields',async()=>{
 assert.deepEqual(rv.invitationInput({target:'pilot-b',nonce:nonce.toUpperCase()}),{target:'pilot-b',nonce});
 for(const body of [null,{}, {target:'../other',nonce},{target:'pilot-b',nonce,role:'governor'},{target:'pilot-b',nonce:'bad'}])assert.equal(rv.invitationInput(body),null);
 for(const action of ['accept','decline','revoke'])assert.equal(rv.invitationDecision({action}),action);
 assert.equal(rv.invitationDecision({action:'approve'}),null);
 assert.equal(rv.invitationDecision({action:'accept',userId:'other'}),null);
 await assert.rejects(rv.sendInvitation(null,'pilot-b',nonce,{target:'pilot-b',nonce},{}),e=>e.status===400);
});

test('ledger limits and cursors are bounded and strictly typed',()=>{assert.deepEqual(rv.ledgerInput({}),{limit:20,after:null});assert.deepEqual(rv.ledgerInput({limit:'50',after:nonce}),{limit:50,after:nonce});for(const q of [null,[],{limit:'0'},{limit:'51'},{limit:['2']},{after:'bad'},{owner:'other'}])assert.equal(rv.ledgerInput(q),null)});
test('ledger membership and cursor are checked before returning paginated data',async()=>{const entries=[{id:'one'},{id:'two'}];const db={query:async(sql,args)=>{assert.ok(sql.includes("m.status='citizen'"));assert.ok(sql.includes('anchor.kingdom_id=k.id'));assert.deepEqual(args,['pilot-a',nonce,null,2]);return {rows:[{valid_cursor:true,entries}]}}};assert.deepEqual(await rv.ownLedger(db,'pilot-a',nonce,{limit:'1'}),{entries:[entries[0]],nextCursor:'one'});await assert.rejects(rv.ownLedger({query:async()=>({rows:[]})},'pilot-a',nonce,{}),e=>e.status===404);await assert.rejects(rv.ownLedger({query:async()=>({rows:[{valid_cursor:false,entries:[]}]})},'pilot-a',nonce,{after:nonce}),e=>e.status===400)});

test('gathering rejects arbitrary amounts and prototype resource names',()=>{assert.deepEqual(rv.gatherInput({resource:'wood',nonce}),{resource:'wood',nonce});for(const input of [null,{}, {resource:'constructor',nonce},{resource:'wood',nonce,amount:1000},{resource:'wood',nonce:'bad'}])assert.equal(rv.gatherInput(input),null)});
test('gathering reward observes profession bonus, caps, daily actions and XP budget',()=>{assert.deepEqual(rv.gatherReward('wood',null,200,0,0),{amount:10,xp:1});assert.deepEqual(rv.gatherReward('wood','woodcutter',200,2,49),{amount:15,xp:1});assert.deepEqual(rv.gatherReward('wood','woodcutter',4997,1,50),{amount:3,xp:0});assert.throws(()=>rv.gatherReward('gold',null,5000,0,0),/resource_capacity/);assert.throws(()=>rv.gatherReward('food',null,20,3,0),/daily_actions_exhausted/);assert.throws(()=>rv.gatherReward('constructor',null,20,0,0),RangeError)});

test('profession choice accepts only the four supported occupations and a UUID nonce',()=>{for(const profession of ['farmer','miner','woodcutter','merchant'])assert.deepEqual(rv.professionInput({profession,nonce}),{profession,nonce});for(const input of [null,{}, {profession:'governor',nonce},{profession:'constructor',nonce},{profession:'farmer',nonce,bonus:100},{profession:'farmer',nonce:'bad'}])assert.equal(rv.professionInput(input),null)});
test('first profession is free, same occupation is a no-op, changing requires elapsed cooldown',()=>{assert.equal(rv.professionDecision(null,'farmer',false),true);assert.equal(rv.professionDecision('farmer','farmer',false),false);assert.equal(rv.professionDecision('farmer','miner',true),true);assert.throws(()=>rv.professionDecision('farmer','miner',false),/profession_cooldown/);assert.throws(()=>rv.professionDecision(null,'governor',true),/invalid_profession/)});

test('construction accepts only catalog kind, integer plot and nonce',()=>{assert.deepEqual(rv.buildingInput({kind:'farm',slot:1,nonce}),{kind:'farm',slot:1,nonce});for(const input of [null,{}, {kind:'constructor',slot:1,nonce},{kind:'farm',slot:0,nonce},{kind:'farm',slot:10,nonce},{kind:'farm',slot:'1',nonce},{kind:'farm',slot:1,nonce,cost:0}])assert.equal(rv.buildingInput(input),null)});
test('building costs are immutable and require every resource',()=>{assert.deepEqual(rv.buildingCost('sawmill',{wood:40,stone:30}),{wood:40,stone:30});assert.throws(()=>rv.buildingCost('sawmill',{wood:40,stone:29}),/insufficient_resources/);assert.throws(()=>rv.buildingCost('market',{wood:99,stone:999}),/insufficient_resources/);assert.throws(()=>rv.buildingCost('constructor',{}),/invalid_building/);assert.ok(Object.isFrozen(rv.BUILDINGS.farm))});
