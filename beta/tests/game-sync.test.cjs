'use strict';
// Delayed chess action responses must not replace a different or reopened dialog.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const source=readFileSync(path.join(__dirname,'../public/games-ui.js'),'utf8');
const action=source.split('\n').find(l=>l.startsWith('async function gameAction('));
assert.ok(action);
function harness(){
 const pending=[],rendered=[],refreshes=[],premoves=[],err={textContent:''};
 const api=(url,body)=>new Promise((resolve,reject)=>pending.push({url,body,resolve,reject}));
 const build=new Function('api','rendered','refreshes','premoves','err',`
 let panel={},me={id:'a'},gameEvent='room',gameBusy=false,gameRequest=0,gameRefreshPending=false,lastGameData={game:{id:'match'}},gameScreen='live',chessPractice=null,active=null;
 const $=id=>id==='gamepanel'?panel:id==='gameerror'&&panel?err:null;
 const renderGame=data=>rendered.push(data),gameMenu=()=>rendered.push(lastGameData),processChessPremove=()=>premoves.push(true),refreshGame=(force,signal)=>{refreshes.push([force,signal]);gameRefreshPending=false},syncSocial=()=>{},loadChat=()=>{},practiceAction=()=>{};
 ${action}
 return {gameAction,reopen:(id='room')=>{gameEvent=id;gameRequest++;panel={};gameRefreshPending=true},close:()=>{panel=null},replacePanel:()=>{panel={}},setUser:id=>{me={id}},signal:()=>{gameRefreshPending=true},busy:()=>gameBusy};
 `);
 return {...build(api,rendered,refreshes,premoves,err),pending,rendered,refreshes,premoves,err};
}
test('current successful chess move renders exactly once and then handles premove',async()=>{
 const h=harness(),p=h.gameAction('chess_move',{move:'e2e4',ply:0,revision:0});
 assert.equal(h.busy(),true);assert.equal(h.pending[0].body.game_id,'match');h.signal();const data={game:{id:'match',ply:1}};h.pending[0].resolve(data);await p;
 assert.deepEqual(h.rendered,[data]);assert.deepEqual(h.premoves,[true]);assert.deepEqual(h.refreshes,[[false,true]]);assert.equal(h.busy(),false);
});
test('reopening the same room while a move is pending ignores the old result',async()=>{
 const h=harness(),p=h.gameAction('chess_move');h.reopen();h.pending[0].resolve({game:{id:'old'}});await p;
 assert.deepEqual(h.rendered,[]);assert.deepEqual(h.premoves,[]);assert.deepEqual(h.refreshes,[[false,true]]);assert.equal(h.busy(),false);
});
test('failed action in another room never displays its error in the new room',async()=>{
 const h=harness(),p=h.gameAction('chess_move');h.reopen('room2');h.pending[0].reject(Error('obsolete'));await p;
 assert.equal(h.err.textContent,'');assert.deepEqual(h.refreshes,[[false,true]]);
});
test('server conflict refreshes immediately even without an SSE signal; no automatic move replay',async()=>{
 const h=harness(),p=h.gameAction('chess_move');h.pending[0].reject(Object.assign(Error('Stale move'),{status:409}));await p;
 assert.equal(h.err.textContent,'Stale move');assert.deepEqual(h.refreshes,[[false,true]]);assert.deepEqual(h.premoves,[]);assert.equal(h.pending.length,1);
});
test('replaced dialog or account cannot receive old game action data',async()=>{
 for(const change of [h=>h.replacePanel(),h=>h.setUser('other'),h=>h.close()]){
   const h=harness(),p=h.gameAction('chess_move');change(h);h.pending[0].resolve({game:{id:'old'}});await p;
   assert.deepEqual(h.rendered,[]);assert.deepEqual(h.premoves,[]);
 }
});
