'use strict';
// Two independent Chromium contexts with a real HTTP EventSource transport and synthetic data.
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../public'),users=['stream-a','stream-b'].map((id,i)=>({id,alias:'Synthetic '+(i?'B':'A'),persistent:true,profile_language:'any',profile_city:'Saint Petersburg',avatar:'purple',interests:[],status:'accepted'}));
const room={id:'stream-room',title:'Synthetic room',category:'discussion',discussion_only:true,city:'All cities',capacity:6,count:2,joined:true,join_mode:'open',join_locked:false,language:'ru',live_topic:'social',live_active:true,live_ends_at:new Date(Date.now()+3600000).toISOString(),live_host_id:users[0].id,host_alias:users[0].alias,participants:users};
const messages={group:[],private:[]},streams={group:new Set(),private:new Set()};let serial=100;
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost'),uid=(req.headers.cookie||'').includes('pilot=stream-b')?'stream-b':'stream-a',me=users.find(x=>x.id===uid),peer=users.find(x=>x.id!==uid),event={...room,host:uid===users[0].id};
 if(u.pathname.startsWith('/api/')){
  const scope=u.pathname.startsWith('/api/events/')?'group':'private';
  if(u.pathname.endsWith('/chat-stream')){
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'});res.write('retry: 2000\n: connected\n\n');streams[scope].add(res);res.on('close',()=>streams[scope].delete(res));return;
  }
  res.setHeader('Content-Type','application/json');
  if(u.pathname.endsWith('/messages')){
   if(req.method==='POST'){
    let raw='';for await(const chunk of req)raw+=chunk;
    messages[scope].push({id:String(++serial),user_id:uid,alias:me.alias,body:JSON.parse(raw).message,kind:'chat',sent_at:new Date().toISOString(),reactions:[],host:uid===users[0].id});
    res.statusCode=201;res.end(JSON.stringify({ok:true}));
    for(const stream of streams[scope])stream.write('event: chat\ndata: 1\n\n');return;
   }
   return res.end(JSON.stringify(messages[scope].map(m=>({...m,mine:m.user_id===uid}))));
  }
  const fixture={'/api/bootstrap':{me,events:[event],savedEvents:[]},'/api/me':me,'/api/profile':me,'/api/people':[peer],'/api/events':[event],'/api/saved':[],'/api/events/stream-room/plan':{...event,live_reactions:[],live_gifts:[]},'/api/events/stream-room/members':users.map(x=>({...x,mine:x.id===uid})),'/api/events/stream-room/polls':[],'/api/roomverse/config':{enabled:false},'/api/account/chat-presence':{enabled:false},'/api/live/wallet':{balance:0,claimed:true}};
  return res.end(JSON.stringify(fixture[u.pathname]??[]));
 }
 const f=u.pathname==='/'?'index.html':u.pathname.slice(1),full=path.resolve(root,f);if(!full.startsWith(root+path.sep)){res.statusCode=404;return res.end()}res.setHeader('Content-Type',types[path.extname(full)]||'application/octet-stream');res.end(await readFile(full));
}catch{res.statusCode=500;res.end()}});
(async()=>{let browser;try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({headless:true});
 const pages=[],errors=[];
 for(const user of users){
  const ctx=await browser.newContext({viewport:{width:393,height:800},serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.addCookies([{name:'pilot',value:user.id,url:base}]);
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base);await page.locator('.live-first').waitFor();
  await page.waitForFunction(()=>people.length>0&&!socialLoading);
  pages.push(page);
 }
 const [a,b]=pages;
 for(const p of pages){
  await p.evaluate(()=>chat('stream-room'));
  await p.waitForFunction(()=>chatStream?.readyState===1&&!groupChatFlight&&!chatStreamTimer);
  // Disable only periodic fetches in this isolated test so a passing assertion
  // cannot accidentally be attributed to the ordinary polling fallback.
  await p.evaluate(()=>{clearInterval(timer);clearInterval(socialTimer)});
 }
 assert.equal(streams.group.size,2);
 await a.locator('#messageinput').fill('Synthetic immediate group message');await a.locator('#sendbutton').click();
 await b.locator('#messages').getByText('Synthetic immediate group message',{exact:true}).waitFor({timeout:3000});
 assert.equal(messages.group.length,1);
 for(const p of pages){
  await p.evaluate(()=>{active=null;person=me.id==='stream-a'?'stream-b':'stream-a';tab='chats';chatMode='private';render()});
  await p.waitForFunction(()=>chatStream?.readyState===1&&!chatStreamTimer&&!socialLoading);
  await p.evaluate(()=>{clearInterval(privatePollTimer);clearInterval(socialTimer)});
 }
 assert.equal(streams.private.size,2);
 await a.locator('#dmtext').fill('Synthetic immediate direct message');await a.locator('#socialdm .kc-send').click();
 await b.locator('#dmessages').getByText('Synthetic immediate direct message',{exact:true}).waitFor({timeout:3000});
 assert.equal(messages.private.length,1);
 for(const p of pages)await p.evaluate(()=>{tab='events';active=null;person=null;render()});
 await b.waitForFunction(()=>chatStream===null);
 for(let i=0;i<20&&(streams.group.size||streams.private.size);i++)await new Promise(r=>setTimeout(r,25));
 assert.equal(streams.group.size,0);assert.equal(streams.private.size,0);assert.deepEqual(errors,[]);
 console.log('PASS two Chromium contexts: group and direct message delivery without polling, stream cleanup');
}catch(e){console.error(e);process.exitCode=1}finally{if(browser)await browser.close();for(const set of Object.values(streams))for(const r of set)r.end();server.close()}})();
