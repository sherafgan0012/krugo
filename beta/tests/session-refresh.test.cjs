'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const parts=['let eventRefreshSession=','async function refresh(){','async function refreshClubInbox(){','function refreshNavigationData(){'].map(prefix=>{const line=src.split('\n').find(l=>l.startsWith(prefix));assert.ok(line,prefix);return line}).join('\n');
function harness(){
 const pending=[];const api=url=>new Promise((resolve,reject)=>pending.push({url,resolve,reject}));
 const build=new Function('api',parts+`
 let me={id:'a'},events=[],savedEvents=[],clubInbox=[],clubInboxOwner=null,clubInboxFailed=false,clubInboxRequest=0,painted=0,seq=0,navRefreshToken=0;
 const liveCards=()=>'',liveGameRooms=()=>'',inboxRows=()=>'',error=()=>{throw Error('unexpected error')};
 const $=id=>id==='unified-inbox'?true:null,syncUnifiedRows=()=>{painted++};
 return {refresh,refreshClubInbox,refreshNavigationData,account:id=>{eventRefreshSession++;me=id?{id}:null;events=[];savedEvents=[];clubInbox=[];clubInboxOwner=null;clubInboxFailed=false},state:()=>({events,savedEvents,clubInbox,clubInboxOwner,clubInboxFailed,painted})};
 `);
 return {...build(api),pending};
}
test('older event list cannot overwrite newer refresh',async()=>{
 const h=harness(),old=h.refresh(),fresh=h.refresh();
 h.pending[2].resolve(['new']);h.pending[3].resolve(['saved']);assert.equal(await fresh,true);
 h.pending[0].resolve(['old']);h.pending[1].resolve([]);assert.equal(await old,false);
 assert.deepEqual(h.state().events,['new']);assert.deepEqual(h.state().savedEvents,['saved']);
});
test('old session event response and error cannot mutate a new login',async()=>{
 const h=harness(),old=h.refresh();h.account('a');h.pending[0].resolve(['private']);h.pending[1].resolve(['private']);assert.equal(await old,false);assert.deepEqual(h.state().events,[]);
 const stale=h.refresh();h.account('b');h.pending[2].reject(Error('obsolete'));h.pending[3].resolve([]);assert.equal(await stale,false);
 const current=h.refresh();h.pending[4].reject(Error('current'));h.pending[5].resolve([]);await assert.rejects(current,/current/);
});
test('obsolete club response or error cannot update another session or repaint inbox',async()=>{
 const h=harness(),old=h.refreshClubInbox();h.account('a');h.pending[0].resolve(['private']);await old;assert.deepEqual(h.state().clubInbox,[]);assert.equal(h.state().painted,0);
 const stale=h.refreshClubInbox(),fresh=h.refreshClubInbox();h.pending[2].resolve(['new']);await fresh;h.pending[1].reject(Error('obsolete'));await stale;assert.deepEqual(h.state().clubInbox,['new']);assert.equal(h.state().clubInboxFailed,false);assert.equal(h.state().painted,1);
});

test('navigation snapshot cannot overwrite a completed explicit refresh or cross a login',async()=>{
 const h=harness(),nav=h.refreshNavigationData(),fresh=h.refresh();h.pending[2].resolve(['new']);h.pending[3].resolve([]);await fresh;h.pending[0].resolve(['old']);h.pending[1].resolve([]);await nav;assert.deepEqual(h.state().events,['new']);
 const explicit=h.refresh(),laterNav=h.refreshNavigationData();h.pending[4].resolve(['explicit']);h.pending[5].resolve([]);await explicit;h.pending[6].resolve(['stale navigation']);h.pending[7].resolve([]);await laterNav;assert.deepEqual(h.state().events,['explicit']);
 const oldSession=h.refreshNavigationData();h.account('a');h.pending[8].resolve(['private']);h.pending[9].resolve([]);await oldSession;assert.deepEqual(h.state().events,[]);
});
