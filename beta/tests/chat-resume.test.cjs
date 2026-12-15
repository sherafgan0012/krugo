const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const line=src.split('\n').find(x=>x.startsWith('function resumeOpenChat('));
function setup({signed=true,hidden=false,screen='chats',group=false,dm=false,club=false,status=true,fail=false}={}){
 const calls=[];
 const fn=new Function('calls','opts','const me=opts.signed?{id:"u"}:null,document={hidden:opts.hidden},tab=opts.screen,active=opts.group?"g":null,person=opts.dm?"p":null,privateStatusPeer=opts.status?"p":null,clubRoom=opts.club?{}:null;const $=id=>id==="messages"?opts.group:id==="dmessages"?opts.dm:false;const loadChat=(...args)=>{calls.push(["group",...args]);return Promise.resolve()},loadDM=()=>{calls.push(["dm"]);return opts.fail?Promise.reject(Error("offline")):Promise.resolve()},pollPrivateStatus=()=>calls.push(["status"]),refreshClubPosts=()=>{calls.push(["club"]);return Promise.resolve()};'+line+';return resumeOpenChat')(calls,{signed,hidden,screen,group,dm,club,status,fail});
 return {calls,run:fn};
}
test('visible group refreshes immediately without forcing scroll to bottom',async()=>{const h=setup({group:true});await h.run();assert.deepEqual(h.calls,[['group']])});
test('private conversation restores message and presence refresh',async()=>{const h=setup({dm:true});await h.run();assert.deepEqual(h.calls,[['status'],['dm']])});
test('private refresh handles failure without unhandled rejection',async()=>{const h=setup({dm:true,status:false,fail:true});await h.run();assert.deepEqual(h.calls,[['dm']])});
test('open club refreshes immediately',async()=>{const h=setup({club:true});await h.run();assert.deepEqual(h.calls,[['club']])});
test('hidden, signed-out, and unrelated screens do not request messages',async()=>{for(const opts of [{hidden:true,group:true},{signed:false,dm:true},{screen:'profile',club:true}]){const h=setup(opts);await h.run();assert.deepEqual(h.calls,[])}});
