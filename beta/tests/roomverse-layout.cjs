'use strict';
// Browser-only test against static app + synthetic API responses. No real data/media.
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../public');
const me={id:'pilot-a',alias:'Fictional Pilot',persistent:true};
const profile={...me,display_name:'Fictional Pilot',profile_city:'Saint Petersburg',profile_language:'any',avatar:'purple',interests:[],bio:''};
const room={id:'test-live',title:'Fictional pilot room',category:'discussion',discussion_only:true,city:'All cities',area:'',location:'',meeting_at:null,capacity:6,count:1,host:true,host_alias:me.alias,joined:true,join_mode:'open',join_locked:false,language:'ru',description:'Fictional test only',live_topic:'social',live_active:true,live_ends_at:new Date(Date.now()+3600000).toISOString(),live_host_id:me.id,live_following:false,participants:[me]};
const fixtures={'/api/bootstrap':{me,events:[room],savedEvents:[]},'/api/me':me,'/api/profile':profile,'/api/events':[room],'/api/saved':[],'/api/events/test-live/plan':{...room,live_reactions:[],live_gifts:[]},'/api/events/test-live/members':[me],'/api/events/test-live/messages':[],'/api/events/test-live/polls':[],'/api/live/share/test-live':{id:room.id,title:room.title,topic:'social',host_alias:me.alias,state:'live',joined:true,capacity:6,count:1,language:'ru',ends_at:room.live_ends_at},'/api/live/wallet':{balance:0,claimed:true},'/api/live/creator-invite':{eligible:false},'/api/roomverse/config':{enabled:false}};
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{const u=new URL(req.url,'http://localhost');try{if(u.pathname.endsWith('/chat-stream')){res.statusCode=204;return res.end()}if(u.pathname.startsWith('/api/')){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(fixtures[u.pathname]??[]))}const f=u.pathname==='/'?'index.html':u.pathname.slice(1),full=path.resolve(root,f);if(!full.startsWith(root+path.sep)){res.statusCode=404;return res.end()}res.setHeader('Content-Type',types[path.extname(full)]||'application/octet-stream');res.end(await readFile(full))}catch{res.statusCode=404;res.end()}});
(async()=>{let browser;try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});
 const disabled=await browser.newContext({viewport:{width:320,height:800},serviceWorkers:'block'});
 const off=await disabled.newPage();await off.goto(base);await off.locator('#nav [data-tab="profile"]').click();await off.waitForFunction(()=>rvState?.access===false);assert.equal(await off.locator('[data-rv-open]').count(),0);await disabled.close();
 for(const width of [320,393,768,1280])for(const language of ['ru','en'])for(const palette of ['orange','cream','premium']){
  const context=await browser.newContext({viewport:{width,height:800},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:width<500?2:1,serviceWorkers:'block',reducedMotion:'reduce'});
  await context.addInitScript(({language,palette})=>{localStorage.setItem('krugo.beta.lang',language);localStorage.setItem('krugo.beta.palette.v3',palette)},{language,palette});
  const page=await context.newPage(),errors=[],requests=[];let kingdom=null,applications=[],departures=[],gathers=[],professions=[],buildRequests=[],candidate={id:'pilot-b',alias:'Fictional connection',invitation_id:null},inbound=[{id:'00000000-0000-4000-8000-000000000004',kingdom_id:'00000000-0000-4000-8000-000000000005',name:'Fictional private kingdom',emblem:'star'}],queue=[{id:'00000000-0000-4000-8000-000000000003',alias:'Fictional <citizen>'}];const realm={id:'00000000-0000-4000-8000-000000000002',name:'Fictional public realm',description:'Synthetic discovery',level:1,citizens:1,emblem:'oak'};
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/roomverse/**',async route=>{
   const request=route.request(),pathname=new URL(request.url()).pathname;
   if(pathname.endsWith('/config'))return route.fulfill({json:{enabled:true}});
   if(pathname.endsWith('/me'))return route.fulfill({json:{kingdom}});
   if(kingdom&&pathname==='/api/roomverse/kingdoms/'+kingdom.id+'/buildings'){const body=request.postDataJSON();buildRequests.push(body);assert.equal(body.kind,'farm');assert.equal(body.slot,1);if(buildRequests.length===1)return route.fulfill({status:503,json:{error:'network'}});const b={id:'00000000-0000-4000-8000-000000000009',kind:'farm',slot:1,status:'building',ready_at:'2026-12-15T00:10:00Z',can_complete:false,progress_pct:0};kingdom={...kingdom,buildings:[b],treasury:{...kingdom.treasury,wood:kingdom.treasury.wood-50}};return route.fulfill({status:201,json:{kingdom,building_id:b.id}})}
   if(kingdom?.buildings?.length&&pathname==='/api/roomverse/kingdoms/'+kingdom.id+'/buildings/'+kingdom.buildings[0].id+'/complete'){kingdom={...kingdom,xp:kingdom.xp+20,buildings:kingdom.buildings.map(b=>({...b,status:'completed',can_complete:false}))};return route.fulfill({json:{kingdom,building_id:kingdom.buildings[0].id}})}
   if(kingdom&&pathname==='/api/roomverse/kingdoms/'+kingdom.id+'/profession'){const body=request.postDataJSON();professions.push(body);assert.equal(body.profession,'woodcutter');if(professions.length===1)return route.fulfill({status:503,json:{error:'network'}});kingdom={...kingdom,profession:body.profession,profession_can_change:false,profession_changed_at:'2026-12-15T00:00:00Z'};return route.fulfill({status:201,json:{kingdom,result:{profession:body.profession,changed_at:kingdom.profession_changed_at}}})}
   if(kingdom&&pathname==='/api/roomverse/kingdoms/'+kingdom.id+'/actions'){const body=request.postDataJSON();gathers.push(body);assert.equal(body.resource,'wood');if(gathers.length===1)return route.fulfill({status:503,json:{error:'network'}});kingdom={...kingdom,actions_used:kingdom.actions_used+1,xp:kingdom.xp+1,reputation:kingdom.reputation+1,treasury:{...kingdom.treasury,wood:kingdom.treasury.wood+15}};return route.fulfill({status:201,json:{kingdom,result:{resource:'wood',amount:15,xp:1,day:'2026-12-15'}}})}
   if(kingdom&&pathname==='/api/roomverse/kingdoms/'+kingdom.id+'/ledger'){const after=new URL(request.url()).searchParams.get('after');const entry={id:after?'second':'first',resource:after?'wood':'gold',delta:200,reason:'founding',created_at:'2026-12-15T00:00:00Z'};return route.fulfill({json:{entries:[entry],nextCursor:after?null:'first'}})}
   if(pathname==='/api/roomverse/invitations')return route.fulfill({json:{invitations:inbound}});
   if(inbound.length&&pathname==='/api/roomverse/kingdoms/'+inbound[0].kingdom_id+'/invitations/'+inbound[0].id){assert.equal(request.postDataJSON().action,'decline');const invitation={...inbound[0],status:'declined'};inbound=[];return route.fulfill({json:{invitation}})}
   if(kingdom&&pathname==='/api/roomverse/kingdoms/'+kingdom.id+'/invitations'){if(request.method()==='GET')return route.fulfill({json:{candidates:[candidate]}});const body=request.postDataJSON();assert.equal(body.target,candidate.id);candidate.invitation_id=body.nonce;return route.fulfill({status:201,json:{invitation:{id:body.nonce,status:'pending'}}})}
   if(kingdom&&candidate.invitation_id&&pathname==='/api/roomverse/kingdoms/'+kingdom.id+'/invitations/'+candidate.invitation_id){assert.equal(request.postDataJSON().action,'revoke');candidate.invitation_id=null;return route.fulfill({json:{invitation:{status:'revoked'}}})}
   if(kingdom&&pathname==='/api/roomverse/kingdoms/'+kingdom.id+'/leave'){const body=request.postDataJSON();departures.push(body);assert.equal(body.confirm,true);if(departures.length===1)return route.fulfill({status:503,json:{error:'network'}});kingdom=null;return route.fulfill({json:{left:true}})}
   if(pathname.endsWith('/kingdoms')&&request.method()==='GET')return route.fulfill({json:{kingdoms:[realm],nextCursor:null}});
   if(pathname==='/api/roomverse/applications')return route.fulfill({json:{applications}});
   if(pathname==='/api/roomverse/kingdoms/'+realm.id+'/applications'&&request.method()==='POST'){const body=request.postDataJSON();applications=[{id:body.nonce,kingdom_id:realm.id,status:'pending'}];return route.fulfill({status:201,json:{application:applications[0]}})}
   if(applications.length&&pathname==='/api/roomverse/kingdoms/'+realm.id+'/applications/'+applications[0].id){assert.equal(request.postDataJSON().action,'withdraw');applications[0].status='withdrawn';return route.fulfill({json:{application:applications[0]}})}
   if(kingdom&&pathname==='/api/roomverse/kingdoms/'+kingdom.id+'/applications'&&request.method()==='GET')return route.fulfill({json:{applications:queue}});
   if(kingdom&&queue.length&&pathname==='/api/roomverse/kingdoms/'+kingdom.id+'/applications/'+queue[0].id){assert.equal(request.postDataJSON().action,'approve');const application={...queue[0],status:'approved'};queue=[];return route.fulfill({json:{application}})}
   if(pathname.endsWith('/kingdoms')&&request.method()==='POST'){
    const body=request.postDataJSON();requests.push(body);
    if(requests.length===1)return route.fulfill({status:503,json:{error:'network'}});
    kingdom={id:'00000000-0000-4000-8000-000000000001',name:body.name,description:body.description,language:body.language,visibility:body.visibility,emblem:body.emblem,role:'governor',founder:true,xp:0,level:1,buildings:[],building_catalog:{farm:{wood:50},sawmill:{wood:40,stone:30},quarry:{wood:60},market:{wood:100,stone:50},townhall:{wood:150,stone:100}},construction_minutes:10,actions_used:0,profession:null,profession_can_change:true,profession_changed_at:null,reputation:0,plots:Array.from({length:9},(_,i)=>({slot:i+1,terrain:['forest','meadow','mountain'][i%3]})),treasury:{gold:200,food:200,wood:200,stone:150}};
    return route.fulfill({status:201,json:{kingdom}});
   }
   return route.fulfill({status:404,json:{error:'unavailable'}});
  });
  const fit=async label=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),width+' '+language+' '+palette+' '+label+' page overflow');assert.ok(await page.locator('#rv-page').evaluate(el=>el.scrollWidth<=el.clientWidth+1),label+' kingdom overflow');assert.deepEqual(errors,[],label+' JS errors')};
  await page.goto(base);
  await page.locator('#nav [data-tab="profile"]').click();
  await page.locator('[data-rv-slot="profile"] [data-rv-open]').waitFor();
  await page.locator('#nav [data-tab="events"]').click();
  await page.locator('.wn-thumb[data-live-id="test-live"]').click();
  await page.locator('.bp-panel [data-live-action="creatorjoin"]').click();
  await page.locator('#messageinput').fill('Fictional unsent draft');
  await page.locator('.lv-info').click();
  await page.locator('[data-rv-slot="room"] [data-rv-open]').click();
  await page.locator('#rv-found').waitFor();
  await page.locator('[data-rv-members-view="invites"]').click();await page.locator('[data-rv-members-action="decline-invite"]:enabled').waitFor();await fit('incoming invitation');
  await page.locator('[data-rv-members-action="decline-invite"]').click();await page.waitForFunction(()=>rvState.membershipPanel&&!rvState.membershipPanel.busy&&rvState.membershipPanel.invitations.length===0);assert.equal(inbound.length,0);
  await page.locator('[data-rv-members-view="home"]').click();await page.locator('#rv-found').waitFor();
  await page.locator('[data-rv-members-view="discover"]').click();await page.locator('[data-rv-members-action="apply"]:enabled').waitFor();await fit('kingdom discovery');
  await page.locator('#rv-member-search input').fill('Fictional');await page.locator('#rv-member-search button').click();await page.locator('[data-rv-members-action="apply"]:enabled').waitFor();
  await page.locator('[data-rv-members-action="apply"]').click();await page.locator('[data-rv-members-action="withdraw"]:enabled').waitFor();assert.equal(applications[0].status,'pending');
  await page.locator('[data-rv-members-action="withdraw"]').click();await page.locator('[data-rv-members-action="apply"]:enabled').waitFor();assert.equal(applications[0].status,'withdrawn');
  await page.locator('[data-rv-members-view="home"]').click();await page.locator('#rv-found').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),language);
  assert.equal(await page.locator('html').getAttribute('data-palette'),palette);
  assert.equal(await page.locator('#rv-found [name="attach"]').isChecked(),false);
  assert.equal(await page.locator('#rv-found [name="emblem"]').count(),6);
  assert.equal(await page.locator('#rv-found [name="name"]').evaluate(el=>getComputedStyle(el).fontSize),'16px');
  await page.locator('#rv-found [name="name"]').fill('Fictional <realm>');
  await page.locator('#rv-found [name="description"]').fill('Synthetic kingdom description');
  await page.locator('.rv-emblem-choice:has([name="emblem"][value="mountain"])').click();
  assert.equal(await page.locator('#rv-found [name="emblem"][value="mountain"]').isChecked(),true);
  await page.locator('#rv-found [name="language"]').selectOption('any');
  await page.locator('#rv-found [name="attach"]').check();
  await fit('founding form');
  await page.locator('#rv-found button[type="submit"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-rv-error]')?.textContent.length>0);
  assert.equal(await page.locator('#rv-found [name="name"]').inputValue(),'Fictional <realm>');
  await page.locator('#rv-found button[type="submit"]').click();
  await page.locator('[data-rv-name]').waitFor();
  assert.equal(requests.length,2);assert.deepEqual(requests[0],requests[1]);assert.equal(requests[0].eventId,'test-live');
  assert.match(requests[0].nonce,/^[a-f0-9-]{36}$/);
  assert.equal(await page.locator('[data-rv-name]').textContent(),'Fictional <realm>');
  assert.equal(await page.locator('#rv-page realm').count(),0);
  for(const [key,value] of Object.entries(kingdom.treasury))assert.equal(await page.locator('[data-rv-resource="'+key+'"] b').textContent(),String(value));
  await page.locator('.rv-terrain-options summary').first().click();assert.equal(await page.locator('.rv-terrain-options details').first().getAttribute('open'),'');
  assert.equal(await page.locator('.rv-terrain-options details').count(),9);assert.equal(await page.locator('[data-rv-plot="9"]').count(),1);await fit('saved settlement');
  await page.locator('.rv-terrain-options summary').first().click();
  await fit('treasury');
  await page.locator('[data-rv-members-view="profession"]').click();assert.equal(await page.locator('.rv-profession-card').count(),4);await fit('profession selection');
  await page.locator('[data-rv-members-action="profession-select"][data-rv-members-id="woodcutter"]').click();
  await page.locator('[data-rv-members-action="profession-confirm"]').click();await page.locator('#rv-page [role="alert"]').waitFor();
  await page.locator('[data-rv-members-action="profession-confirm"]').click();await page.locator('[data-rv-profession-receipt]').waitFor();
  assert.equal(professions.length,2);assert.deepEqual(professions[0],professions[1]);assert.equal(await page.locator('.rv-profession-card:disabled').count(),4);await fit('profession cooldown');
  await page.locator('[data-rv-members-view="home"]').click();await page.locator('[data-rv-name]').waitFor();
  await page.locator('[data-rv-members-view="gather"]').click();await fit('gather resources');
  await page.locator('[data-rv-members-action="gather-select"][data-rv-members-id="wood"]').click();
  await page.locator('[data-rv-members-action="gather-confirm"]').click();await page.locator('#rv-page [role="alert"]').waitFor();
  await page.locator('[data-rv-members-action="gather-confirm"]').click();await page.locator('[data-rv-gather-receipt]').waitFor();
  assert.equal(gathers.length,2);assert.deepEqual(gathers[0],gathers[1]);assert.equal(kingdom.actions_used,1);await fit('gather receipt');
  await page.locator('[data-rv-members-view="home"]').click();await page.locator('[data-rv-name]').waitFor();assert.equal(await page.locator('[data-rv-resource="wood"] b').textContent(),'215');
  await page.locator('[data-rv-members-view="ledger"]').click();await page.locator('.rv-ledger-row').waitFor();
  assert.equal(await page.locator('.rv-ledger-row strong').textContent(),'+200');await page.locator('[data-rv-members-more]').click();
  await page.waitForFunction(()=>document.querySelectorAll('.rv-ledger-row').length===2);await fit('treasury history');
  await page.locator('[data-rv-members-view="home"]').click();await page.locator('[data-rv-plot="9"]').waitFor();
  await page.locator('[data-rv-members-view="build"]').click();await fit('construction catalog');
  await page.locator('[data-rv-members-action="build-slot"][data-rv-members-id="1"]').click();
  await page.locator('[data-rv-members-action="build-kind"][data-rv-members-id="farm"]').click();
  await page.locator('[data-rv-members-action="build-start"]').click();await page.locator('#rv-page [role="alert"]').waitFor();
  await page.locator('[data-rv-members-action="build-start"]').click();await page.locator('[data-rv-build-receipt]').waitFor();assert.equal(buildRequests.length,2);assert.deepEqual(buildRequests[0],buildRequests[1]);
  assert.equal(await page.locator('[data-rv-members-action="build-complete"]').isDisabled(),true);assert.equal(await page.locator('.rv-build-progress').getAttribute('value'),'0');await fit('construction in progress');
  kingdom.buildings[0].can_complete=true;kingdom.buildings[0].progress_pct=100;await page.locator('[data-rv-members-refresh]').click();await page.locator('[data-rv-members-action="build-complete"]:enabled').click();
  await page.waitForFunction(()=>rvState.kingdom.buildings[0].status==='completed');await fit('construction complete');
  await page.locator('[data-rv-members-view="home"]').click();await page.locator('[data-rv-plot="1"]').waitFor();assert.equal(await page.locator('[data-rv-resource="wood"] b').textContent(),'165');
  await page.locator('[data-rv-members-view="invite-send"]').click();await page.locator('[data-rv-members-action="invite"]:enabled').waitFor();await fit('invite citizens');
  await page.locator('[data-rv-members-action="invite"]').click();await page.locator('[data-rv-members-action="revoke-invite"]:enabled').waitFor();assert.match(candidate.invitation_id,/^[a-f0-9-]{36}$/);
  await page.locator('[data-rv-members-action="revoke-invite"]').click();await page.locator('[data-rv-members-action="invite"]:enabled').waitFor();assert.equal(candidate.invitation_id,null);
  await page.locator('[data-rv-members-view="home"]').click();await page.locator('[data-rv-name]').waitFor();
  await page.locator('[data-rv-members-view="queue"]').click();await page.locator('[data-rv-members-action="approve"]:enabled').waitFor();assert.equal(await page.locator('.rv-member-row b').textContent(),'Fictional <citizen>');await fit('application queue');
  await page.locator('[data-rv-members-action="approve"]').click();await page.waitForFunction(()=>rvState.membershipPanel&&!rvState.membershipPanel.busy&&rvState.membershipPanel.applications.length===0);assert.equal(queue.length,0);
  await page.locator('[data-rv-members-view="home"]').click();await page.locator('[data-rv-name]').waitFor();
  await page.locator('[data-rv-refresh]').click();await page.locator('[data-rv-name]').waitFor();
  assert.equal(await page.locator('[data-rv-resource="gold"] b').textContent(),'200');
  await page.locator('[data-rv-members-view="leave"]').click();await fit('departure confirmation');
  await page.locator('[data-rv-members-view="home"]').click();await page.locator('[data-rv-name]').waitFor();assert.equal(departures.length,0);
  await page.locator('[data-rv-members-view="leave"]').click();
  await page.locator('[data-rv-members-action="leave"]').click();await page.locator('#rv-page [role="alert"]').waitFor();
  await page.locator('[data-rv-members-action="leave"]').click();await page.locator('#rv-found').waitFor();
  assert.equal(departures.length,2);assert.deepEqual(departures[0],departures[1]);assert.match(departures[0].nonce,/^[a-f0-9-]{36}$/);
  await page.locator('[data-rv-back]').click();await page.locator('#messageinput').waitFor();
  assert.equal(await page.locator('#messageinput').inputValue(),'Fictional unsent draft');
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS ROOMVERSE '+width+' '+language+' '+palette+' invitations, discovery, application, withdrawal, founding, retry, treasury, approval, departure, return draft');
 }
}catch(e){console.error(e);process.exitCode=1}finally{if(browser)await browser.close();server.close()}})();
