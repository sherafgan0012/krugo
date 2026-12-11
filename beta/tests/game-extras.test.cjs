'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {score,key}=require('../game-extras');
const {fresh,act,view}=require('../games');
test('points awarded for finished games only and per eligible player',()=>{
 const players=['a','b','c'];
 const code={kind:'codebreaker',phase:'finished',players,solved:3};
 assert.equal(score(code,'a'),15);assert.equal(score(code,'x'),0);
 assert.equal(score({...code,phase:'cancelled'},'a'),0);
 const mission={kind:'mission',phase:'finished',players,confirmed:{a:'b',b:'c',c:'a'}};
 assert.equal(score(mission,'b'),10);
 const imp={kind:'impostor',phase:'finished',players,winner:'group',impostor:'a'};
 assert.equal(score(imp,'a'),0);assert.equal(score(imp,'b'),10);
 assert.equal(score({...imp,winner:'impostor'},'a'),10);
 assert.equal(score({...imp,winner:'impostor'},'b'),0);
});
test('game leader starts and leader or host can cancel',()=>{
 const s=fresh('codebreaker','a');act(s,'b',false,{action:'join'},true);act(s,'c',false,{action:'join'},true);
 assert.throws(()=>act(s,'b',true,{action:'start'},true));assert.throws(()=>act(s,'c',false,{action:'cancel'},true));
 assert.equal(view(s,'a',false,{}).owner,true);act(s,'a',false,{action:'start'},true);assert.equal(s.phase,'playing');act(s,'b',true,{action:'cancel'},true);assert.equal(s.phase,'cancelled');
 assert.notEqual(key(s),key(fresh('codebreaker','a')));
});
