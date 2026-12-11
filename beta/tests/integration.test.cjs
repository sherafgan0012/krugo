'use strict';
// Deliberately uses only a disposable local database, never the deployed beta database.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {Pool}=require('pg');
const {randomBytes}=require('node:crypto');
const path=require('node:path');
const database=process.env.TEST_DATABASE_URL;
const url=database?new URL(database):null;
if(!url||!['localhost','127.0.0.1'].includes(url.hostname)||url.pathname!=='/krugo_test')throw Error('Use an empty local krugo_test database via TEST_DATABASE_URL.');
const pool=new Pool({connectionString:database});
const code=randomBytes(24).toString('hex'),adminCode=randomBytes(32).toString('hex');
const port=18742,base='http://127.0.0.1:'+port;
const pass='Fictional-test-password-2026';
let child;
function client(){let cookie='';return {async call(route,body,status=200){const res=await fetch(base+route,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});const c=res.headers.get('set-cookie');if(c)cookie=c.split(';')[0];const data=await res.json();if(Array.isArray(status)){assert.ok(status.includes(res.status),route+' '+res.status+' '+JSON.stringify(data));return {status:res.status,data}}assert.equal(res.status,status,route+' '+JSON.stringify(data));return data}}}
async function wait(){for(let i=0;i<100;i++){if(child.exitCode!==null)throw Error('Server exited');try{const r=await fetch(base+'/health');if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,200))}throw Error('Server startup timed out')}
test('isolated multi-user beta acceptance workflow',{timeout:90000},async t=>{
  const tables=await pool.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'");assert.equal(tables.rows[0].n,0,'Test DB must be empty; existing data is never deleted');
  child=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,DATABASE_URL:database,BETA_ACCESS_CODE:code,ADMIN_ACCESS_CODE:adminCode,PORT:String(port),NODE_ENV:'test'},stdio:['ignore','inherit','inherit']});
  try{
    await wait();
    const A=client(),B=client(),C=client(),admin=client();
    let a,b,c,event,poll,second;
    const register=(x,name)=>x.call('/api/account/register',{username:name,password:pass,adult:true,synthetic:true},200);
    const route=(id,s)=>'/api/events/'+id+'/'+s;
    await t.test('authentication and persistent sign-in',async()=>{
      await A.call('/api/me',undefined,401);
      await A.call('/api/account/register',{username:'tester_invalid',password:pass,adult:true},403);await C.call('/api/session',{adult:false,synthetic:true},403);a=await register(A,'tester_alpha');assert.ok(!(await A.call('/api/events')).some(e=>e.id.startsWith('sample-')));b=await register(B,'tester_beta');c=await C.call('/api/session',{adult:true,synthetic:true});
      const upgraded=await C.call('/api/account/upgrade',{username:'tester_gamma',password:pass});assert.equal(upgraded.id,c.id);
      await C.call('/api/logout',{});const logged=await C.call('/api/account/login',{username:'tester_gamma',password:pass});assert.equal(logged.id,c.id);
      await A.call('/api/admin/overview',undefined,401);
    });
    await t.test('six independent bot users: concurrent joining, capacity, chat and membership',async()=>{
      const D=client(),E=client(),F=client();
      const names=['Aurora Demo','Бот Луна','Nova-Test'];
      const newClients=[D,E,F];
      const registrations=await Promise.all(newClients.map((x,i)=>x.call('/api/account/register',{username:names[i],password:pass,adult:true,synthetic:true},[200,429])));
      const extra=[];
      for(let i=0;i<registrations.length;i++){
        const result=registrations[i];
        if(result.status===429){
          assert.equal(result.data.error,'Please retry shortly');
          extra.push(await register(newClients[i],names[i]));
        }else extra.push(result.data);
      }
      const clients=[A,B,C,D,E,F];
      const identities=[a,b,c,...extra];
      assert.equal(new Set(identities.map(x=>x.id)).size,6);
      for(let i=0;i<extra.length;i++){
        const x=clients[i+3];
        await x.call('/api/logout',{});
        const logged=await x.call('/api/account/login',{username:names[i],password:pass});
        assert.equal(logged.id,extra[i].id);
      }
      const small=(await A.call('/api/events',{title:'Fictional six-bot capacity check',capacity:4,join_mode:'open'},201)).id;
      const candidates=clients.slice(1);
      const results=await Promise.all(candidates.map(x=>x.call(route(small,'join'),{},[200,409])));
      const admitted=candidates.filter((_,i)=>results[i].status===200);
      const refused=candidates.filter((_,i)=>results[i].status===409);
      assert.equal(admitted.length,3);
      assert.equal(refused.length,2);
      assert.ok(results.filter(r=>r.status===409).every(r=>r.data.error==='Group full'));
      assert.equal((await A.call('/api/events')).find(e=>e.id===small).count,4);
      await refused[0].call(route(small,'messages'),undefined,403);
      await admitted[0].call(route(small,'leave'),{});
      await refused[0].call(route(small,'join'),{});
      assert.equal((await A.call('/api/events')).find(e=>e.id===small).count,4);
      await A.call(route(small,'delete'),{});
      const full=(await D.call('/api/events',{title:'Fictional six-bot chat check',capacity:6,join_mode:'open'},201)).id;
      await Promise.all(clients.filter(x=>x!==D).map(x=>x.call(route(full,'join'),{})));
      assert.equal((await D.call('/api/events')).find(e=>e.id===full).count,6);
      await Promise.all(clients.map((x,i)=>x.call(route(full,'messages'),{message:'Fictional bot message '+(i+1)},201)));
      const messages=await F.call(route(full,'messages'));
      for(let i=1;i<=6;i++)assert.ok(messages.some(m=>m.body==='Fictional bot message '+i));
      await E.call(route(full,'delete'),{},403);
      await E.call(route(full,'leave'),{});
      await E.call(route(full,'messages'),undefined,403);
      await D.call(route(full,'delete'),{});
      assert.ok(!(await F.call('/api/events')).some(e=>e.id===full));
    });
    await t.test('optimized bootstrap and safe public asset compression',async()=>{
      await client().call('/api/bootstrap',undefined,401);
      const boot=await A.call('/api/bootstrap');
      assert.equal(boot.me.id,a.id);
      assert.deepEqual(boot.events,await A.call('/api/events'));
      assert.deepEqual(boot.savedEvents,await A.call('/api/saved'));
      const original=await fetch(base+'/app.js?v=337',{headers:{'Accept-Encoding':'identity'}});
      const packed=await fetch(base+'/app.js?v=337',{headers:{'Accept-Encoding':'br'}});
      assert.equal(original.status,200);assert.equal(packed.status,200);
      assert.equal(packed.headers.get('content-encoding'),'br');
      assert.match(packed.headers.get('cache-control'),/public, max-age=300/);
      assert.match(packed.headers.get('vary'),/Accept-Encoding/i);
      assert.ok(Number(packed.headers.get('content-length'))<Number(original.headers.get('content-length')),'Compressed asset should be smaller');
      assert.equal(await packed.text(),await original.text());
      console.log('PERF app.js bytes: '+original.headers.get('content-length')+' -> '+packed.headers.get('content-length')+' (Brotli)');
      const apiRes=await fetch(base+'/api/bootstrap');
      assert.equal(apiRes.headers.get('cache-control'),'no-store');
      assert.equal(apiRes.headers.get('content-encoding'),null);
      const home=await fetch(base+'/');
      assert.equal(home.headers.get('cache-control'),'no-store');
      const sw=await fetch(base+'/sw.js');
      assert.equal(sw.headers.get('cache-control'),'no-store');
    });
    await t.test('restricted activity and host authorization',async()=>{
      event=(await A.call('/api/events',{title:'Fictional coffee',join_mode:'approval',area:'Central'},201)).id;
      await B.call(route(event,'messages'),undefined,403);
      assert.equal((await B.call(route(event,'join'),{})).status,'pending');
      await B.call(route(event,'requests'),undefined,403);
      await B.call(route(event,'request'),{action:'accept',target:b.id},403);
      assert.equal((await A.call(route(event,'requests')))[0].id,b.id);
      await A.call(route(event,'request'),{action:'accept',target:b.id});
      await B.call(route(event,'messages'));
      await B.call(route(event,'delete'),{},403);
    });
    await t.test('test pictures, participant fallback and host-only covers',async()=>{
      const sharp=require('sharp');
      const jpeg=async(w,h)=>'data:image/jpeg;base64,'+(await sharp({create:{width:w,height:h,channels:3,background:'#bf6c35'}}).jpeg().toBuffer()).toString('base64');
      const avatar=await jpeg(256,256),cover=await jpeg(1200,400);
      await B.call('/api/media/avatar',{image:avatar},400);
      await B.call('/api/media/avatar',{image:avatar,synthetic:true});
      assert.equal((await B.call('/api/profile')).has_photo,true);
      let e=(await A.call('/api/events')).find(e=>e.id===event);
      assert.equal(e.has_cover,false);
      assert.ok(e.participants.some(p=>p.id===b.id&&p.has_photo));
      await B.call('/api/media/cover/'+event,{image:cover,synthetic:true},403);
      await A.call('/api/media/cover/'+event,{image:cover,synthetic:true});
      assert.equal((await B.call('/api/events')).find(e=>e.id===event).has_cover,true);
      assert.equal((await fetch(base+'/api/media/cover/'+event)).status,401);
      await B.call('/api/media/cover/'+event+'/report',{});
      await A.call('/api/media/cover/'+event,{image:null});
      assert.equal((await B.call('/api/events')).find(e=>e.id===event).has_cover,false);
      await B.call('/api/media/avatar',{image:null});
      assert.equal((await B.call('/api/profile')).has_photo,false);
      let created=(await A.call('/api/events',{title:'Fictional cover test',cover,synthetic:true},201)).id;
      assert.equal((await A.call('/api/events')).find(e=>e.id===created).has_cover,true);
      await A.call(route(created,'delete'),{});
      assert.equal((await pool.query('SELECT cover_jpeg IS NULL AS cleared FROM beta_events WHERE id=$1',[created])).rows[0].cleared,true);
    });
    await t.test('member-only game lobby and cooperative codebreaker',async()=>{
      await B.call('/api/pilot-feedback',{rating:5,category:'experience',comment:'Fictional test feedback',synthetic:true});assert.equal((await B.call('/api/pilot-feedback')).feedback.rating,5);
      await B.call('/api/pilot-feedback',{rating:9,category:'idea',comment:'Invalid',synthetic:true},400);
      const endpoint=route(event,'game');
      await C.call(endpoint,undefined,403);
      await B.call(endpoint,{action:'create',kind:'codebreaker'},409);
      await B.call(endpoint,{action:'request',kind:'codebreaker'});
      await B.call(endpoint,{action:'request',kind:'codebreaker'},409);
      assert.ok((await A.call('/api/game-notifications')).some(n=>n.kind==='game_request'&&n.game_kind==='codebreaker'));
      await A.call(endpoint,{action:'create',kind:'codebreaker'});
      assert.ok(!(await A.call('/api/game-notifications')).some(n=>n.kind==='game_request'));
      assert.ok((await B.call('/api/game-notifications')).some(n=>n.kind==='game_invite'));
      await C.call(route(event,'scoreboard'),undefined,403);
      await B.call(endpoint,{action:'join'});
      await A.call(endpoint,{action:'start'},409);
      await C.call(route(event,'join'),{});
      await A.call(route(event,'request'),{action:'accept',target:c.id});
      await C.call(endpoint,{action:'join'});
      await B.call(endpoint,{action:'start'},409);
      await A.call(endpoint,{action:'start'});
      const notice=(await B.call('/api/game-notifications')).find(n=>n.kind==='game_started');assert.ok(notice);assert.equal(notice.game_kind,'codebreaker');await B.call('/api/game-notifications/read',{id:notice.notice_key});assert.ok(!(await B.call('/api/game-notifications')).some(n=>n.kind==='game_started'));
      for(let round=1;round<=3;round++){
        const views=await Promise.all([A,B,C].map(client=>client.call(endpoint)));
        assert.ok(views.every(v=>v.game.round===round&&!Object.hasOwn(v.game,'puzzles')));
        const nums=views.map(v=>Number(v.game.clue[0].match(/\d+$/)[0]));
        const x=nums[0],y=nums[1]-x,z=nums[2]-y;
        await A.call(endpoint,{action:'guess',answer:''+x+y+z});
      }
      const result=(await B.call(endpoint)).game;assert.equal(result.phase,'finished');assert.equal(result.solved,3);assert.equal(result.points,15);const scoreboard=await B.call(route(event,'scoreboard'));assert.equal(scoreboard.total.points,45);assert.equal(scoreboard.total.games,1);assert.equal(scoreboard.members.filter(m=>m.points===15).length,3);await B.call(endpoint,{action:'guess',answer:'123'},409);assert.equal((await B.call(route(event,'scoreboard'))).total.points,45);
      await C.call(route(event,'leave'),{});
      await C.call(endpoint,undefined,403);
    });
    await t.test('chat, unread markers, polls and plan changes',async()=>{
      await A.call(route(event,'messages'),{message:'Fictional hello'},201);
      assert.ok((await B.call('/api/activity-notifications')).some(n=>n.event_id===event&&n.kind==='group_message'));
      const messages=await B.call(route(event,'messages'));await B.call(route(event,'read'),{message_id:String(messages.at(-1).id)});
      assert.ok(!(await B.call('/api/activity-notifications')).some(n=>n.event_id===event&&n.kind==='group_message'));
      poll=(await A.call(route(event,'polls'),{kind:'place',question:'Which fictional place?',options:['A','B']},201)).id;
      await B.call(route(event,'vote'),{poll_id:poll,option:1});await A.call(route(event,'closepoll'),{poll_id:poll});
      await A.call(route(event,'plan'),{location:'Fictional cafe',area:'Central'});
      assert.ok((await B.call('/api/activity-notifications')).some(n=>n.event_id===event&&n.kind==='plan_change'));
    });
    await t.test('confirmed attendance and feedback visibility',async()=>{
      const feedback={target:b.id,tone:'positive',comment:'Fictional respectful participant'};
      await A.call(route(event,'feedback'),feedback,409);
      await A.call(route(event,'complete'),{});
      await A.call(route(event,'attendance'),{action:'self'});await B.call(route(event,'attendance'),{action:'self'});
      await A.call(route(event,'attendance'),{action:'confirm',target:b.id});
      await A.call(route(event,'feedback'),feedback,201);await A.call(route(event,'feedback'),feedback,409);
      second=(await C.call('/api/events',{title:'Fictional next event',join_mode:'approval'},201)).id;
      await B.call(route(second,'join'),{});
      const read=await C.call(route(second,'requests/'+b.id+'/feedback'));assert.equal(read.length,1);
      await A.call(route(second,'requests/'+b.id+'/feedback'),undefined,403);
      await B.call('/api/feedback/'+read[0].id+'/report',{reason:'false'});
      assert.equal((await C.call(route(second,'requests/'+b.id+'/feedback'))).length,0);
    });
    await t.test('connection invitations retain consent and restrictions',async()=>{
      await C.call('/api/people/'+a.id+'/connect',{action:'request'});
      await A.call('/api/people/'+c.id+'/connect',{action:'accept'});
      const list=await C.call(route(second,'invite-connections'));assert.ok(list.some(u=>u.id===a.id));
      assert.equal((await C.call(route(second,'invite-connections'),{targets:[a.id]})).sent,1);
      assert.equal((await C.call(route(second,'invite-connections'),{targets:[a.id]})).sent,0);
      assert.ok((await A.call('/api/invitations')).some(e=>e.event_id===second));
      assert.equal((await A.call(route(second,'join'),{})).status,'pending');
      await A.call(route(second,'invitation-response'),{action:'joined'});
      await A.call(route(second,'messages'),undefined,403);
      await C.call(route(second,'request'),{action:'accept',target:a.id});
      await C.call(route(second,'delete'),{});
      await A.call(route(second,'messages'),undefined,403);
      assert.ok(!(await A.call('/api/events')).some(e=>e.id===second));
      assert.ok((await A.call('/api/activity-notifications')).some(n=>n.event_id===second&&n.kind==='activity_cancelled'));
    });
    await t.test('administrator boundaries, moderation and suspension',async()=>{
      await admin.call('/api/admin/login',{code},403);
      await admin.call('/api/admin/login',{code:adminCode});
      const reports=await admin.call('/api/admin/reports');const report=reports.find(r=>r.kind==='feedback');assert.ok(report);
      await admin.call('/api/admin/action',{action:'keep_hidden',feedback_id:report.feedback_id,note:'Fictional test'});
      await admin.call('/api/admin/action',{action:'suspend_account',target_id:b.id,note:'Fictional test'});
      await B.call('/api/me',undefined,401);await B.call('/api/account/login',{username:'tester_beta',password:pass},401);
      await admin.call('/api/admin/action',{action:'restore_account',target_id:b.id,note:'Fictional test'});
      const logged=await B.call('/api/account/login',{username:'tester_beta',password:pass});assert.equal(logged.id,b.id);
      assert.ok((await admin.call('/api/admin/audit')).length>=3);
    });
    await t.test('recovery, personal export and irreversible account deletion',async()=>{
      const backup=await C.call('/api/account/recovery-code',{password:pass});
      assert.match(backup.code,/^[a-f0-9]{64}$/);
      const exported=await C.call('/api/account/export');
      assert.equal(exported.profile[0].id,c.id);
      assert.ok(!JSON.stringify(exported).includes('password_hash'));
      assert.ok(!JSON.stringify(exported).includes('recovery_hash'));
      await C.call('/api/logout',{});
      const next='Fictional-recovered-password';
      const recovered=await C.call('/api/account/recover',{username:'tester_gamma',code:backup.code,password:next});
      assert.equal(recovered.id,c.id);
      await C.call('/api/account/recover',{username:'tester_gamma',code:backup.code,password:next},401);
      await C.call('/api/account/delete',{password:next,confirm:'NO'},400);
      await C.call('/api/account/delete',{password:next,confirm:'DELETE'});
      await C.call('/api/me',undefined,401);
      await C.call('/api/account/login',{username:'tester_gamma',password:next},401);
      await admin.call('/api/admin/action',{action:'restore_account',target_id:c.id,note:'Fictional test'},409);
      const tombstone=await pool.query('SELECT username,password_hash,recovery_hash,account_deleted_at FROM beta_users WHERE id=$1',[c.id]);
      assert.equal(tombstone.rows[0].username,null);assert.equal(tombstone.rows[0].password_hash,null);assert.ok(tombstone.rows[0].account_deleted_at);
    });
  }finally{if(child)child.kill('SIGTERM');await pool.end()}
});
