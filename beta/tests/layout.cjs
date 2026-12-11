'use strict';
// Browser-only UI regression tests with synthetic API fixtures; no live data or credentials.
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../public');
const me={id:'tester-a',alias:'Tester A',persistent:true};
const profile={...me,display_name:'Fictional Tester',profile_city:'Saint Petersburg',profile_language:'any',avatar:'purple',interests:['coffee'],bio:'',joined_total:1,hosted_total:1,attended_total:0};
const friend={id:'tester-b',alias:'Tester B',display_name:'Fictional Connection',profile_city:'Saint Petersburg',profile_language:'any',avatar:'purple',interests:[],status:'accepted',bio:''};
const event={id:'test-event',title:'A fictional long activity title for narrow screens',category:'coffee',city:'Saint Petersburg',area:'Central',location:'A fictional meeting place',meeting_at:null,capacity:6,count:2,host:true,host_alias:'Tester A',joined:true,join_mode:'approval',custom_title:true,language:'any',description:'Synthetic test only',pending_count:1};
const fixtures={'/api/me':me,'/api/profile':profile,'/api/people':[friend],'/api/events':[event],'/api/saved':[],'/api/notifications':[],'/api/join-notifications':[],'/api/activity-notifications':[],'/api/events/test-event/messages':[],'/api/events/test-event/members':[me,friend],'/api/events/test-event/polls':[],'/api/events/test-event/plan':{location:event.location,meeting_at:null,area:'Central',completed_at:null},'/api/people/tester-b/messages':[]};
const server=createServer(async(req,res)=>{const u=new URL(req.url,'http://localhost');try{if(u.pathname.startsWith('/api/')){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(fixtures[u.pathname]??[]))}const f=u.pathname==='/'?'index.html':u.pathname.slice(1);const full=path.resolve(root,f);if(!full.startsWith(root+path.sep)){res.statusCode=404;return res.end()}const ext=path.extname(full);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css'})[ext]||'text/plain');res.end(await readFile(full))}catch{res.statusCode=404;res.end()}});
(async()=>{let browser;try{
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({headless:true});
for(const width of [320,360,393,768,1280])for(const lang of ['en','ru']){
const context=await browser.newContext({viewport:{width,height:width>=768?900:800}});
await context.addInitScript(v=>localStorage.setItem('krugo.beta.lang',v),lang);
const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));
const fit=async(label)=>{const o=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(o.scroll<=o.w+1,width+' '+lang+' '+label+' page overflow '+JSON.stringify(o));assert.deepEqual(errors,[],label+' JS errors')};
await page.route('**/api/me',route=>route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({error:'Test sign-in required'})}));await page.goto(base);await page.locator('.welcome-hero').waitFor();await page.locator('#accountform').waitFor();await fit('Welcome');await page.locator('[data-account="register"]').click();await page.locator('input[name="code"]').waitFor();await fit('Registration');await page.unroute('**/api/me');await page.reload();await page.locator('#cards').waitFor();await fit('Explore');await page.locator('.activitycard .cardtitle').waitFor();await page.locator('.activitycard .savebtn').waitFor();await page.locator('.spontaneous button').click();assert.equal(await page.locator('.datefilters [data-discover="today"]').getAttribute('aria-pressed'),'true');await page.locator('[data-discover="reset"]').first().click();await page.locator('.activitycard .cardtitle').click();await page.locator('.detailpage').waitFor();await fit('Activity details');await page.locator('[data-detailback]').click();await page.locator('#cards').waitFor();
await page.locator('#nav [data-tab="create"]').click();await page.locator('#create').waitFor();await page.locator('#create .optional summary').click();await fit('Create expanded');await page.locator('#create [name="title"]').fill('Fictional draft');await page.locator('#create [name="area"]').fill('Central');await page.locator('#lang').click();assert.equal(await page.locator('#create [name="title"]').inputValue(),'Fictional draft');assert.equal(await page.locator('#create [name="area"]').inputValue(),'Central');await page.locator('#lang').click();await page.locator('#nav [data-tab="plans"]').click();await page.locator('.planhistory').waitFor();await fit('My plans');await page.locator('#nav [data-tab="create"]').click();assert.equal(await page.locator('#create [name="title"]').inputValue(),'Fictional draft');
await page.locator('#nav [data-tab="profile"]').click();await page.locator('#ownprofile .profilepanel').waitFor();await fit('Profile');
await page.locator('#nav [data-tab="chats"]').click();await page.locator('.inbox [data-chat="test-event"]').click();await page.locator('#messageinput').waitFor({state:'visible'});await fit('Group chat');
if(width<=680)await page.locator('[data-back]').click();await page.locator('[data-social="chatmode"][data-mode="private"]').click();
await page.locator('[data-social="dm"][data-person="tester-b"]').first().click();await page.locator('#dmtext').waitFor({state:'visible'});await fit('Private chat');
console.log('PASS '+width+'px '+lang+' Explore / Create / Profile / Group / Private chat');await context.close();
}
}catch(e){console.error(e);process.exitCode=1}finally{if(browser)await browser.close();server.close()}})();
