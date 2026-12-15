'use strict';
// Exercise the real chat loaders with deferred API responses and a minimal DOM.
// The loaders currently live as single-line functions in app.js.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const source=readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const loaders=['function replaceGroupChatContent(','function loadChat(','async function loadDM('].map(prefix=>{
 const line=source.split('\n').find(l=>l.startsWith(prefix));
 assert.ok(line,'missing '+prefix);return line;
}).join('\n');
function harness(){
 const pending=[],painted=[],errors=[];
 const api=(url)=>{
   if(url.endsWith('/messages'))return new Promise((resolve,reject)=>pending.push({url,resolve,reject}));
   if(url.endsWith('/members')||url.endsWith('/polls'))return Promise.resolve([]);
   if(url.endsWith('/plan'))return Promise.resolve({completed_at:null});
   if(url.endsWith('/read'))return Promise.resolve({});
   throw Error('Unexpected API '+url);
 };
 const build=new Function('api','painted','errors',`
 let active='room',person='peer',seq=0,groupChatFlight=null,privateChatRequest=0,members=[],polls=[],chatGesture=null;
 const readMarkers={},room={completed_at:null,joined:true},el={innerHTML:'',scrollHeight:100,scrollTop:0,clientHeight:100},count={};
 const document={hidden:true,querySelector:()=>null};
 const $=id=>id==='messages'||id==='dmessages'?el:id==='membercount'?count:null;
 const get=()=>room,t=(en)=>en,personOf=()=>({}),esc=String;
 const noop=()=>{},syncLiveChatChrome=noop,voiceMount=noop,render=noop,liveCommentScroll=noop,chatToolbar=noop,dmScrollState=noop,animateNewMessages=noop;
 const refresh=async()=>{},error=e=>errors.push(e.message),planHTML=()=>'',groupBadgeHTML=()=>'',pollsHTML=()=>'',chatMessage=m=>m.id,privateMessageRows=rows=>rows.map(m=>m.id).join(''),messageMotionSnapshot=()=>[];
 const chatSetRows=(scope,id,rows)=>{painted.push([scope,id,rows.map(m=>m.id)]);return {}};
 ${loaders}
 return {loadChat,loadDM,navigate:()=>{seq++},setActive:id=>{active=id;seq++},setPerson:id=>{person=id;seq++}};
 `);
 return {...build(api,painted,errors),pending,painted,errors};
}
const msg=id=>[{id}];
test('forced group refresh supersedes a pending poll; stale completion cannot unlock a newer poll',async()=>{
 const h=harness(),old=h.loadChat(),fresh=h.loadChat(true);
 assert.equal(h.pending.length,2);
 h.pending[0].resolve(msg('old'));await old;
 await h.loadChat();assert.equal(h.pending.length,2);
 h.pending[1].resolve(msg('new'));await fresh;
 assert.deepEqual(h.painted,[['group','room',['new']]]);
});
test('late group response cannot replace newer messages or show a stale error',async()=>{
 const h=harness(),old=h.loadChat(),fresh=h.loadChat(true);
 h.pending[1].resolve(msg('new'));await fresh;
 h.pending[0].reject(Error('obsolete request'));await old;
 assert.deepEqual(h.painted,[['group','room',['new']]]);assert.deepEqual(h.errors,[]);
 const a=h.loadChat(),b=h.loadChat(true);h.pending[3].resolve(msg('latest'));await b;h.pending[2].resolve(msg('older'));await a;
 assert.deepEqual(h.painted.at(-1),['group','room',['latest']]);assert.equal(h.painted.length,2);
});
test('navigation starts a fresh group load while the old room is still loading',async()=>{
 const h=harness(),old=h.loadChat();h.setActive('room2');const fresh=h.loadChat();
 assert.equal(h.pending.length,2);h.pending[0].resolve(msg('old'));await old;h.pending[1].resolve(msg('new'));await fresh;
 assert.deepEqual(h.painted,[['group','room2',['new']]]);
});
test('private messages never paint an older concurrent response',async()=>{
 const h=harness(),old=h.loadDM(),fresh=h.loadDM();
 h.pending[1].resolve(msg('new'));await fresh;h.pending[0].resolve(msg('old'));await old;
 assert.deepEqual(h.painted,[['private','peer',['new']]]);
});
test('obsolete private request failure is ignored; current failure still surfaces',async()=>{
 const h=harness(),old=h.loadDM(),fresh=h.loadDM();h.pending[0].reject(Error('obsolete'));await old;
 h.pending[1].reject(Error('current'));await assert.rejects(fresh,/current/);
});
test('leaving a private chat prevents its pending response from painting',async()=>{
 const h=harness(),old=h.loadDM();h.setPerson('peer2');h.pending[0].resolve(msg('old'));await old;
 assert.deepEqual(h.painted,[]);
});
