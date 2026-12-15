'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const src=readFileSync(path.join(__dirname,'../public/live-ui.js'),'utf8');
const submit=src.split('\n').find(l=>l.startsWith('async function submitLiveRoom('));
assert.ok(submit);
function harness({dialog=false,timing='now',cover=null}={}){
 const pending=[],opened=[],notices={submit:{textContent:''},cover:{textContent:''}},button={disabled:false},drafts=new Map(),initial={removed:false,remove(){this.removed=true}},other={removed:false,remove(){this.removed=true}};
 const f={isConnected:true,dataset:{},values:{title:'Synthetic room',topic:'games',duration:'60',capacity:'12',language:'ru',synthetic:'on',timing,weeklyCount:'2',startsAt:'2026-12-17T12:00'},closest:()=>dialog?initial:null,querySelector:s=>s==='button.primary'?button:s==='[data-gc-error]'?notices.cover:notices.submit};
 if(cover)drafts.set(f,cover);
 const api=(url,body)=>new Promise((resolve,reject)=>pending.push({url,body,resolve,reject}));
 const build=new Function('api','f','drafts','opened','initial','other','dialog',`
 let me={id:'a'},liveBusy=false,events=['old'],savedEvents=[],tab='create',liveFilter='',liveSearch='',upcomingOwner=null,upcomingFilter='',overlay=dialog?initial:null;
 const liveCoverDrafts=drafts,document={querySelector:()=>overlay},t=en=>en,chat=id=>opened.push(id),render=()=>opened.push('home'),window={scrollTo(){}};
 class FormData{constructor(form){this.values=form.values}get(k){return this.values[k]??null}has(k){return Object.hasOwn(this.values,k)}}
 ${submit}
 return {submitLiveRoom,openOther:()=>{overlay=other},navigate:()=>{f.isConnected=false;overlay=other},logout:()=>{me={id:'other'}},eventState:()=>events};
 `);
 return {...build(api,f,drafts,opened,initial,other,dialog),f,pending,opened,notices,button,initial,other};
}
async function created(h,data){h.pending[0].resolve(data);await Promise.resolve();assert.equal(h.pending[1].url,'/events');assert.equal(h.pending[2].url,'/saved');h.pending[1].resolve(['new']);h.pending[2].resolve([])}
test('current dialog creates a room and only closes its own overlay',async()=>{
 const h=harness({dialog:true}),p=h.submitLiveRoom(h.f);assert.equal(h.pending[0].body.synthetic,true);await created(h,{id:'room'});await p;
 assert.deepEqual(h.opened,['room']);assert.equal(h.initial.removed,true);assert.equal(h.other.removed,false);assert.equal(h.button.disabled,true);
});
test('successful delayed response never closes an unrelated dialog or forces navigation',async()=>{
 const h=harness({dialog:true}),p=h.submitLiveRoom(h.f);h.navigate();await created(h,{id:'room'});await p;
 assert.deepEqual(h.opened,[]);assert.equal(h.other.removed,false);assert.deepEqual(h.eventState(),['new']);
});
test('root form with a new overlay does not dismiss the overlay after success',async()=>{
 const h=harness(),p=h.submitLiveRoom(h.f);h.openOther();await created(h,{id:'room'});await p;
 assert.deepEqual(h.opened,[]);assert.equal(h.other.removed,false);
});
test('server validation error appears at submit button rather than cover field',async()=>{
 const h=harness(),p=h.submitLiveRoom(h.f);h.pending[0].reject(Error('Room already active'));await p;
 assert.equal(h.notices.submit.textContent,'Room already active');assert.equal(h.notices.cover.textContent,'');assert.equal(h.button.disabled,false);
});
test('successful creation followed by refresh failure stays acknowledged and cannot repost',async()=>{
 const h=harness(),p=h.submitLiveRoom(h.f);h.pending[0].resolve({id:'room'});await Promise.resolve();h.pending[1].reject(Error('Network'));h.pending[2].resolve([]);await p;await h.submitLiveRoom(h.f);
 assert.equal(h.pending.length,3);assert.equal(h.button.disabled,true);assert.ok(h.notices.submit.textContent.includes('Room created'));
});
test('account change during refresh cannot overwrite the next account or navigate',async()=>{
 const h=harness(),p=h.submitLiveRoom(h.f);h.pending[0].resolve({id:'room'});await Promise.resolve();h.logout();h.pending[1].resolve(['new']);h.pending[2].resolve([]);await p;
 assert.deepEqual(h.eventState(),['old']);assert.deepEqual(h.opened,[]);
});
test('scheduled creation retains existing schedule payload and routes to Home',async()=>{
 const h=harness({timing:'later'}),p=h.submitLiveRoom(h.f);assert.equal(h.pending[0].body.weeklyCount,2);assert.ok(h.pending[0].body.startsAt);await created(h,{scheduled:true});await p;
 assert.deepEqual(h.opened,['home']);
});
test('pending cover blocks creation without disabling the form',async()=>{
 const h=harness({cover:{loading:true}});await h.submitLiveRoom(h.f);
 assert.equal(h.pending.length,0);assert.equal(h.button.disabled,false);assert.ok(h.notices.cover.textContent.includes('valid cover'));
});
