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
 assert.throws(()=>rv.utcDay('invalid'),RangeError);
});
test('flag fails closed; explicit persistent-account allowlist is required',()=>{
 const user={id:'pilot-a',persistent:true};
 for(const env of [{},{ROOMVERSE_ENABLED:'1',ROOMVERSE_PILOT_USER_IDS:'pilot-a'},{ROOMVERSE_ENABLED:'true'},{ROOMVERSE_ENABLED:'true',ROOMVERSE_PILOT_USER_IDS:'*'}])assert.equal(rv.allowed(user,rv.pilotConfig(env)),false);
 const cfg=rv.pilotConfig({ROOMVERSE_ENABLED:'true',ROOMVERSE_PILOT_USER_IDS:' pilot-a, pilot-b, * '});
 assert.equal(rv.allowed(user,cfg),true);assert.equal(rv.allowed({...user,persistent:false},cfg),false);assert.equal(rv.allowed({id:'stranger',persistent:true},cfg),false);
});
test('authenticated config discloses only per-account access',()=>{
 let handler;const auth=()=>{};rv.register({get(path,middleware,fn){assert.equal(path,'/api/roomverse/config');assert.equal(middleware,auth);handler=fn}},null,auth,rv.pilotConfig({ROOMVERSE_ENABLED:'true',ROOMVERSE_PILOT_USER_IDS:'pilot-a'}));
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
