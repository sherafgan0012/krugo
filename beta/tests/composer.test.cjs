const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const line=name=>src.split('\n').find(x=>x.startsWith(name));
function geometry({top=350,rowTop=420,header=80,viewport=0,hidden=false}={}){
 let value;
 const sheet={style:{setProperty:(name,v)=>{assert.equal(name,'--kc-sheet-max');value=v}}};
 const node={querySelector:s=>s.includes('kc-action-sheet')?(hidden?null:sheet):{getBoundingClientRect:()=>({top:rowTop})},closest:()=>({querySelector:()=>({getBoundingClientRect:()=>({bottom:header})})}),getBoundingClientRect:()=>({top})};
 new Function('node','window',line('function positionComposeSheet(')+';positionComposeSheet(node)')(node,{visualViewport:{offsetTop:viewport}});
 return value;
}
test('sheet height follows composer rather than the lower input row',()=>assert.equal(geometry(),'258px'));
test('visual viewport scrolling and short screens cannot produce negative height',()=>{assert.equal(geometry({viewport:180}),'158px');assert.equal(geometry({top:90,viewport:100}),'0px')});
test('sheet height is capped and hidden sheets are unchanged',()=>{assert.equal(geometry({top:800}),'390px');assert.equal(geometry({hidden:true}),undefined)});
function shares(){
 const list={hidden:true,dataset:{},isConnected:true,innerHTML:''},pending=[];
 const api=()=>new Promise((resolve,reject)=>pending.push({resolve,reject}));
 const fn=new Function('api','let me={id:"u"},upcomingRooms=[],upcomingOwner=null,lang="en",events=[];const t=a=>a,esc=String,shareIdValid=()=>true,liveIsActive=()=>true,liveTopic=x=>x;'+line('async function composeShareChoices(')+';return composeShareChoices')(api);
 return {list,pending,call:()=>fn({querySelector:()=>list},'scheduled')};
}
const room=title=>({id:title,title,starts_at:'2099-01-01T10:00:00Z'});
test('reopened invitation list ignores an older successful request',async()=>{
 const h=shares();const old=h.call();await h.call();const fresh=h.call();
 h.pending[1].resolve([room('new')]);await fresh;
 h.pending[0].resolve([room('old')]);await old;
 assert.ok(h.list.innerHTML.includes('new'));assert.ok(!h.list.innerHTML.includes('old'));
});
test('closed invitation list ignores a delayed failure',async()=>{
 const h=shares();const old=h.call();await h.call();h.pending[0].reject(Error('offline'));await old;
 assert.equal(h.list.hidden,true);assert.ok(!h.list.innerHTML.includes('Could not'));
});
test('latest invitation error is still surfaced',async()=>{
 const h=shares();const call=h.call();h.pending[0].reject(Error('offline'));await call;
 assert.ok(h.list.innerHTML.includes('Could not'));
});
