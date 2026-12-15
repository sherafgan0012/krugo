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
function client(){let cookie='';return {stream(route,signal){return fetch(base+route,{headers:cookie?{Cookie:cookie}:{},signal})},async call(route,body,status=200,endpoint=base){const res=await fetch(endpoint+route,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});const c=res.headers.get('set-cookie');if(c)cookie=c.split(';')[0];const data=await res.json();if(Array.isArray(status)){assert.ok(status.includes(res.status),route+' '+res.status+' '+JSON.stringify(data));return {status:res.status,data}}assert.equal(res.status,status,route+' '+JSON.stringify(data));return data}}}
async function wait(proc=child,endpoint=base){for(let i=0;i<100;i++){if(proc.exitCode!==null||proc.signalCode!==null)throw Error('Server exited');try{const r=await fetch(endpoint+'/health');if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,200))}throw Error('Server startup timed out')}
test('isolated multi-user beta acceptance workflow',{timeout:90000},async t=>{
  const tables=await pool.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'");assert.equal(tables.rows[0].n,0,'Test DB must be empty; existing data is never deleted');
  child=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,DATABASE_URL:database,BETA_ACCESS_CODE:code,ADMIN_ACCESS_CODE:adminCode,PORT:String(port),NODE_ENV:'test',ROOMVERSE_ENABLED:'false',ROOMVERSE_PILOT_USER_IDS:''},stdio:['ignore','inherit','inherit']});
  try{
    await wait();
    const A=client(),B=client(),C=client(),admin=client();
    let a,b,c,event,poll,second;
    const register=(x,name)=>x.call('/api/account/register',{username:name,password:pass,adult:true,synthetic:true},200);
    const route=(id,s)=>'/api/events/'+id+'/'+s;
    await t.test('authentication and persistent sign-in',async()=>{
      await A.call('/api/me',undefined,401);
      assert.deepEqual(await A.call('/api/vk-id/status'),{enabled:false});await A.call('/api/vk-id/start',{},503);assert.deepEqual(await A.call('/api/yandex-id/status'),{enabled:false,pending:false});await A.call('/api/yandex-id/start',{},503);assert.deepEqual(await A.call('/api/telegram-id/status'),{enabled:false,pending:false});await A.call('/api/telegram-id/start',{},503);
      await A.call('/api/account/register',{username:'tester_invalid',password:pass,adult:true},403);await C.call('/api/session',{adult:false,synthetic:true},403);a=await register(A,'tester_alpha');assert.ok(!(await A.call('/api/events')).some(e=>e.id.startsWith('sample-')));b=await register(B,'tester_beta');c=await C.call('/api/session',{adult:true,synthetic:true});
      const upgraded=await C.call('/api/account/upgrade',{username:'tester_gamma',password:pass});assert.equal(upgraded.id,c.id);
      await C.call('/api/logout',{});const logged=await C.call('/api/account/login',{username:'tester_gamma',password:pass});assert.equal(logged.id,c.id);
      await A.call('/api/admin/overview',undefined,401);
      await A.call('/api/clubs/chess/polls',{question:'Next game?',choices:['Chess','Quiz'],hours:24},403);await A.call('/api/clubs/chess/membership',{joined:true});await B.call('/api/clubs/chess/membership',{joined:true});const post=await B.call('/api/clubs/chess/posts',{message:'Fictional club inbox'},201);const cinbox=(await A.call('/api/clubs/inbox')).find(r=>r.id==='chess');assert.equal(cinbox.last_message,'Fictional club inbox');assert.equal(cinbox.unread,1);assert.equal((await C.call('/api/clubs/inbox')).length,0);await A.call('/api/clubs/chess/read',{id:post.id});assert.equal((await A.call('/api/clubs/inbox')).find(r=>r.id==='chess').unread,0);const cp=await A.call('/api/clubs/chess/polls',{question:'Next game?',choices:['Chess','Quiz'],hours:24},201);await B.call('/api/clubs/chess/vote',{id:cp.id,choice:0});await B.call('/api/clubs/chess/vote',{id:cp.id,choice:1});const results=(await A.call('/api/clubs/chess')).polls.find(p=>p.id===cp.id);assert.equal(results.counts['1'],1);assert.equal(results.counts['0'],undefined);await C.call('/api/clubs/chess/vote',{id:cp.id,choice:0},403);await B.call('/api/clubs/chess/poll-manage',{id:cp.id,action:'close'},404);await A.call('/api/clubs/chess/poll-manage',{id:cp.id,action:'close'});await B.call('/api/clubs/chess/vote',{id:cp.id,choice:0},409);

      // Synthetic endpoint: the test server disables the delivery worker, so no external push is sent.
      const k=require('node:crypto').createECDH('prime256v1');k.generateKeys();
      const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/fictional-test-'+randomBytes(8).toString('hex'),keys:{p256dh:k.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}};
      const pub=await A.call('/api/push/key');assert.ok(pub.publicKey);
      assert.deepEqual(await A.call('/api/push/status',{endpoint:subscription.endpoint}),{registered:false,active:false});
      await A.call('/api/push/subscribe',{subscription,lang:'en',muted:[]});
      assert.deepEqual(await A.call('/api/push/status',{endpoint:subscription.endpoint}),{registered:true,active:true});
      assert.deepEqual(await B.call('/api/push/status',{endpoint:subscription.endpoint}),{registered:false,active:false});
      await B.call('/api/push/subscribe',{subscription,lang:'en',muted:[]},409);
      await A.call('/api/push/unsubscribe',{endpoint:subscription.endpoint});
      assert.deepEqual(await A.call('/api/push/status',{endpoint:subscription.endpoint}),{registered:false,active:false});

    });
    await t.test('ROOMVERSE disabled configuration and repeatable schema',async()=>{
      await client().call('/api/roomverse/config',undefined,401);
      assert.deepEqual(await A.call('/api/roomverse/config'),{enabled:false});
      await A.call('/api/roomverse/me',undefined,404);await A.call('/api/roomverse/kingdoms',undefined,404);await A.call('/api/roomverse/kingdoms',{},404);
      const rv=require('../roomverse'),{randomUUID}=require('node:crypto');
      await rv.migrate(pool);
      const id=randomUUID(),other=randomUUID(),op=randomUUID(),db=await pool.connect();
      try{
        await db.query('BEGIN');
        const insert=async(k,slug)=>db.query("INSERT INTO rv_kingdoms(id,slug,name,visibility,language,emblem,founder_id,governor_id) VALUES($1,$2,'Fictional realm','invite','ru','oak',$3,$3)",[k,slug,a.id]);
        await insert(id,'fictional-one');await insert(other,'fictional-two');
        await db.query("INSERT INTO rv_members(kingdom_id,user_id,status,joined_at,role) VALUES($1,$2,'citizen',now(),'governor')",[id,a.id]);
        await db.query("INSERT INTO rv_resources(kingdom_id,gold,food,wood,stone) VALUES($1,200,200,200,150)",[id]);
        await db.query("INSERT INTO rv_ledger(id,kingdom_id,resource,delta,reason,operation_id) VALUES($1,$2,'gold',200,'founding',$3)",[randomUUID(),id,op]);
        const reject=async(sql,args,code)=>{await db.query('SAVEPOINT rv_check');await assert.rejects(db.query(sql,args),e=>e.code===code);await db.query('ROLLBACK TO SAVEPOINT rv_check');await db.query('RELEASE SAVEPOINT rv_check')};
        await reject("INSERT INTO rv_members(kingdom_id,user_id,status,joined_at) VALUES($1,$2,'citizen',now())",[other,a.id],'23505');
        await reject('UPDATE rv_resources SET gold=-1 WHERE kingdom_id=$1',[id],'23514');
        await reject("INSERT INTO rv_ledger(id,kingdom_id,resource,delta,reason,operation_id) VALUES($1,$2,'gold',200,'founding',$3)",[randomUUID(),id,op],'23505');
        const room=randomUUID();
        await db.query("INSERT INTO beta_events(id,title,city,category,capacity,host) VALUES($1,'Fictional room','All cities','discussion',6,$2)",[room,a.id]);
        await db.query('INSERT INTO rv_room_links(event_id,kingdom_id) VALUES($1,$2)',[room,id]);
        await db.query('DELETE FROM beta_events WHERE id=$1',[room]);
        assert.equal((await db.query('SELECT gold FROM rv_resources WHERE kingdom_id=$1',[id])).rows[0].gold,200);
        assert.equal((await db.query('SELECT count(*)::int AS n FROM rv_room_links WHERE event_id=$1',[room])).rows[0].n,0);
      }finally{await db.query('ROLLBACK');db.release()}
    });
    await t.test('ROOMVERSE enabled pilot founding, retries, permissions and room independence',async()=>{
      const D=client(),E=client(),F=client(),G=client(),H=client();const d=await register(D,'rv_applicant_d'),e=await register(E,'rv_applicant_e'),f=await register(F,'rv_applicant_f'),g=await register(G,'rv_invitee_g'),h=await register(H,'rv_invitee_h');
      const endpoint='http://127.0.0.1:18743',extra=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,DATABASE_URL:database,BETA_ACCESS_CODE:code,ADMIN_ACCESS_CODE:adminCode,PORT:'18743',NODE_ENV:'test',ROOMVERSE_ENABLED:'true',ROOMVERSE_PILOT_USER_IDS:[a.id,b.id,d.id,e.id,f.id,g.id,h.id].join(',')},stdio:['ignore','inherit','inherit']});
      const {randomUUID}=require('node:crypto');
      const call=(who,route,body,status=200)=>who.call('/api/roomverse'+route,body,status,endpoint);
      try{
        await wait(extra,endpoint);
        assert.deepEqual(await call(A,'/config'),{enabled:true});assert.deepEqual(await call(C,'/config'),{enabled:false});
        await call(client(),'/me',undefined,401);await call(C,'/me',undefined,404);await call(C,'/kingdoms',{},404);
        assert.deepEqual(await call(A,'/me'),{kingdom:null});
        const room=(await A.call('/api/live/create',{title:'Fictional founding room',topic:'social',duration:30,capacity:6,language:'ru',synthetic:true},201)).id;
        const payload={name:'  Синтетическое   царство  ',description:'Fictional test only',visibility:'invite',language:'ru',emblem:'oak',eventId:room,nonce:randomUUID()};
        await call(B,'/kingdoms',payload,403);await call(A,'/kingdoms',{...payload,gold:9999},400);
        const results=await Promise.all([call(A,'/kingdoms',payload,[200,201]),call(A,'/kingdoms',payload,[200,201])]);
        assert.deepEqual(results.map(r=>r.status).sort(),[200,201]);assert.deepEqual(results[0].data,results[1].data);
        const kingdom=results[0].data.kingdom;
        assert.equal(kingdom.name,'Синтетическое царство');assert.equal(kingdom.role,'governor');assert.equal(kingdom.founder,true);
        assert.deepEqual(kingdom.treasury,{gold:200,food:200,wood:200,stone:150});
        assert.deepEqual(kingdom.plots.map(p=>p.slot),[1,2,3,4,5,6,7,8,9]);
        assert.equal(kingdom.plots[0].terrain,'forest');assert.equal(kingdom.plots[8].terrain,'mountain');
        await require('../roomverse').migrate(pool);await require('../roomverse').migrate(pool);
        assert.equal((await pool.query('SELECT count(*)::int AS n FROM rv_plots WHERE kingdom_id=$1',[kingdom.id])).rows[0].n,9);
        const ledgerPath='/kingdoms/'+kingdom.id+'/ledger';
        await call(B,ledgerPath,undefined,404);await call(C,ledgerPath,undefined,404);await call(A,ledgerPath+'?limit=51',undefined,400);
        const first=await call(A,ledgerPath+'?limit=2');assert.equal(first.entries.length,2);assert.ok(first.nextCursor);
        const second=await call(A,ledgerPath+'?limit=2&after='+first.nextCursor);assert.equal(second.entries.length,2);assert.equal(second.nextCursor,null);
        const all=[...first.entries,...second.entries];assert.equal(new Set(all.map(x=>x.id)).size,4);assert.ok(all.every(x=>x.reason==='founding'&&!Object.hasOwn(x,'operation_id')));
        await call(A,ledgerPath+'?after='+randomUUID(),undefined,400);
        assert.deepEqual((await call(A,'/me')).kingdom,kingdom);assert.deepEqual(await call(B,'/me'),{kingdom:null});
        await call(A,'/kingdoms',{...payload,name:'Changed realm'},409);await call(A,'/kingdoms',{...payload,nonce:randomUUID(),eventId:null},409);
        const ledger=await pool.query('SELECT resource,sum(delta)::int AS total,count(*)::int AS n FROM rv_ledger WHERE kingdom_id=$1 GROUP BY resource',[kingdom.id]);
        assert.equal(ledger.rows.length,4);assert.ok(ledger.rows.every(r=>r.n===1&&r.total===kingdom.treasury[r.resource]));
        const linked=await pool.query('SELECT kingdom_id FROM rv_room_links WHERE event_id=$1',[room]);assert.equal(linked.rows[0].kingdom_id,kingdom.id);
        await A.call('/api/live/'+room+'/end',{});
        await A.call('/api/events/'+room+'/delete',{});
        assert.deepEqual((await call(A,'/me')).kingdom,kingdom);
        const actions='/kingdoms/'+kingdom.id+'/actions',gatherNonce=randomUUID();
        assert.equal(kingdom.actions_used,0);
        await call(B,actions,{resource:'wood',nonce:randomUUID()},404);await call(C,actions,{resource:'wood',nonce:randomUUID()},404);
        await call(A,actions,{resource:'wood',nonce:randomUUID(),amount:1000},400);
        const duplicateGather=await Promise.all([call(A,actions,{resource:'wood',nonce:gatherNonce},[200,201]),call(A,actions,{resource:'wood',nonce:gatherNonce},[200,201])]);
        assert.deepEqual(duplicateGather.map(x=>x.status).sort(),[200,201]);assert.deepEqual(duplicateGather[0].data.result,duplicateGather[1].data.result);
        assert.equal(duplicateGather[0].data.result.amount,10);assert.equal(duplicateGather[0].data.result.xp,1);
        await call(A,actions,{resource:'gold',nonce:gatherNonce},409);
        const moreGather=await Promise.all(['gold','food','stone'].map(resource=>call(A,actions,{resource,nonce:randomUUID()},[201,409])));
        assert.deepEqual(moreGather.map(x=>x.status).sort(),[201,201,409]);
        const gathered=(await call(A,'/me')).kingdom;
        assert.equal(gathered.actions_used,3);assert.equal(gathered.xp,3);assert.equal(gathered.reputation,3);assert.equal(gathered.treasury.wood,210);
        const sums=await pool.query('SELECT resource,sum(delta)::int AS total FROM rv_ledger WHERE kingdom_id=$1 GROUP BY resource',[kingdom.id]);
        assert.ok(sums.rows.every(x=>x.total===gathered.treasury[x.resource]));
        assert.equal((await pool.query('SELECT count(*)::int AS n FROM rv_actions WHERE user_id=$1',[a.id])).rows[0].n,3);
        await call(A,actions,{resource:'wood',nonce:randomUUID()},409);
        assert.deepEqual((await call(A,actions,{resource:'wood',nonce:gatherNonce})).result,duplicateGather[0].data.result);
        const exportedActions=(await A.call('/api/account/export')).roomverse_actions;
        assert.equal(exportedActions.length,3);assert.ok(exportedActions.every(x=>x.kingdom_id===kingdom.id&&!Object.hasOwn(x,'nonce')));
        assert.deepEqual((await B.call('/api/account/export')).roomverse_actions,[]);
        const other={name:'Fictional independent realm',language:'en',visibility:'public',emblem:'tower',nonce:randomUUID()};
        const races=await Promise.all([call(B,'/kingdoms',other,[201,409]),call(B,'/kingdoms',{...other,nonce:randomUUID()},[201,409])]);
        assert.deepEqual(races.map(r=>r.status).sort(),[201,409]);
        assert.notEqual((await call(B,'/me')).kingdom.id,kingdom.id);
        assert.equal((await pool.query("SELECT count(*)::int AS n FROM rv_members WHERE status='citizen' AND user_id=$1",[b.id])).rows[0].n,1);
        const publicId=(await call(B,'/me')).kingdom.id;
        const publicList=await call(A,'/kingdoms?limit=1');
        assert.equal(publicList.kingdoms.length,1);assert.equal(publicList.kingdoms[0].id,publicId);assert.equal(publicList.nextCursor,null);assert.equal(publicList.kingdoms[0].citizens,1);
        assert.equal(Object.hasOwn(publicList.kingdoms[0],'plots'),false);assert.equal(Object.hasOwn(publicList.kingdoms[0],'treasury'),false);assert.equal(Object.hasOwn(publicList.kingdoms[0],'founder_id'),false);
        assert.deepEqual((await call(B,'/kingdoms?q='+encodeURIComponent('Синтетическое'))).kingdoms,[]);
        assert.deepEqual((await call(A,'/kingdoms?after='+publicId)).kingdoms,[]);
        assert.deepEqual((await call(A,'/kingdoms?q='+encodeURIComponent('%'))).kingdoms,[]);
        await call(A,'/kingdoms?limit=100',undefined,400);await call(C,'/kingdoms',undefined,404);
        await pool.query('INSERT INTO beta_blocks(user_id,target_id) VALUES($1,$2)',[a.id,b.id]);
        try{assert.deepEqual((await call(A,'/kingdoms')).kingdoms,[])}
        finally{await pool.query('DELETE FROM beta_blocks WHERE user_id=$1 AND target_id=$2',[a.id,b.id])}
        await pool.query('INSERT INTO beta_blocks(user_id,target_id) VALUES($1,$2)',[b.id,a.id]);
        try{assert.deepEqual((await call(A,'/kingdoms')).kingdoms,[])}
        finally{await pool.query('DELETE FROM beta_blocks WHERE user_id=$1 AND target_id=$2',[b.id,a.id])}
        const applications='/kingdoms/'+publicId+'/applications',privateApplications='/kingdoms/'+kingdom.id+'/applications',id=randomUUID(),idE=randomUUID(),idF=randomUUID();
        await call(C,applications,{nonce:randomUUID()},404);await call(D,privateApplications,{nonce:randomUUID()},404);
        await call(A,applications,{nonce:randomUUID()},409);
        await call(D,applications,{nonce:id,status:'approved'},400);
        const duplicate=await Promise.all([call(D,applications,{nonce:id},[200,201]),call(D,applications,{nonce:id},[200,201])]);
        assert.deepEqual(duplicate.map(x=>x.status).sort(),[200,201]);assert.deepEqual(duplicate[0].data,duplicate[1].data);
        assert.equal(duplicate[0].data.application.status,'pending');
        await call(D,applications,{nonce:randomUUID()},409);
        assert.equal((await call(D,'/applications')).applications[0].id,id);
        await call(D,applications,undefined,404);await call(A,applications,undefined,404);
        assert.equal((await call(B,applications)).applications[0].id,id);
        await call(A,applications+'/'+id,{action:'approve'},404);
        await call(D,applications+'/'+id,{action:'approve'},404);
        await pool.query('INSERT INTO beta_blocks(user_id,target_id) VALUES($1,$2)',[b.id,d.id]);
        try{assert.deepEqual((await call(B,applications)).applications,[]);await call(B,applications+'/'+id,{action:'approve'},404)}
        finally{await pool.query('DELETE FROM beta_blocks WHERE user_id=$1 AND target_id=$2',[b.id,d.id])}
        await call(E,applications,{nonce:idE},201);
        await call(E,applications+'/'+idE,{action:'withdraw'});await call(E,applications+'/'+idE,{action:'withdraw'});
        await call(B,applications+'/'+idE,{action:'approve'},409);
        const idE2=randomUUID();await call(E,applications,{nonce:idE2},201);
        await call(B,applications+'/'+idE2,{action:'decline'});await call(B,applications+'/'+idE2,{action:'decline'});
        await call(E,applications+'/'+idE2,{action:'withdraw'},409);
        await call(F,applications,{nonce:idF},201);
        // Insert synthetic historical departure without changing existing real accounts.
        await pool.query("INSERT INTO rv_members(kingdom_id,user_id,status,departed_at) VALUES($1,$2,'departed',now())",[kingdom.id,f.id]);
        await call(B,applications+'/'+idF,{action:'approve'},409);
        await pool.query("UPDATE rv_members SET departed_at=now()-interval '25 hours' WHERE kingdom_id=$1 AND user_id=$2",[kingdom.id,f.id]);
        // Force capacity to 49 using synthetic account rows; race two approvals for the final slot.
        await pool.query("INSERT INTO beta_users(id,alias,username,token_hash,expires) SELECT 'rv-cap-'||i,'Synthetic capacity','rv_cap_'||i,md5('rv-cap-'||i)||md5('rv-cap-token-'||i),now()+interval '1 day' FROM generate_series(1,48) i");
        await pool.query("INSERT INTO rv_members(kingdom_id,user_id,status,joined_at) SELECT $1,id,'citizen',now() FROM beta_users WHERE id LIKE 'rv-cap-%'",[publicId]);
        const approved=await Promise.all([call(B,applications+'/'+id,{action:'approve'},[200,409]),call(B,applications+'/'+idF,{action:'approve'},[200,409])]);
        assert.deepEqual(approved.map(x=>x.status).sort(),[200,409]);
        const winner=approved[0].status===200?D:F,winningId=approved[0].status===200?id:idF;
        assert.equal((await call(winner,'/me')).kingdom.id,publicId);
        assert.equal((await call(winner,'/me')).kingdom.role,'citizen');
        assert.equal((await call(B,applications+'/'+winningId,{action:'approve'})).application.status,'approved');
        assert.equal((await pool.query("SELECT count(*)::int AS n FROM rv_members WHERE kingdom_id=$1 AND status='citizen'",[publicId])).rows[0].n,50);
        assert.equal((await pool.query("SELECT count(*)::int AS n FROM rv_audit WHERE kingdom_id=$1 AND action='citizenship_approved'",[publicId])).rows[0].n,1);
        assert.deepEqual((await call(winner,'/me')).kingdom.treasury,{gold:200,food:200,wood:200,stone:150});
        // Remove only capacity fixture rows in the disposable test database, so later unrelated tests are unaffected.
        await pool.query("DELETE FROM rv_members WHERE user_id LIKE 'rv-cap-%'");
        await pool.query("DELETE FROM beta_users WHERE id LIKE 'rv-cap-%'");
        // E founds a second public kingdom, the losing capacity applicant joins it.
        const loser=winner===D?F:D,loserId=winner===D?f.id:d.id,losingApplication=winner===D?idF:id;
        const newRealm=(await call(E,'/kingdoms',{name:'Fictional succession realm',visibility:'public',language:'en',emblem:'sun',nonce:randomUUID()},201)).kingdom;
        const newPath='/kingdoms/'+newRealm.id+'/applications',newApplication=randomUUID();
        await call(loser,newPath,{nonce:newApplication},201);
        await call(E,newPath+'/'+newApplication,{action:'approve'});
        assert.equal((await call(loser,'/applications')).applications.find(a=>a.id===losingApplication).status,'withdrawn');
        assert.equal((await call(loser,'/me')).kingdom.id,newRealm.id);
        const departureNonce=randomUUID();
        await call(E,'/kingdoms/'+newRealm.id+'/leave',{confirm:false,nonce:departureNonce},400);
        await call(A,'/kingdoms/'+newRealm.id+'/leave',{confirm:true,nonce:randomUUID()},404);
        await call(E,'/kingdoms/'+newRealm.id+'/leave',{confirm:true,nonce:departureNonce});await call(E,'/kingdoms/'+newRealm.id+'/leave',{confirm:true,nonce:departureNonce});
        await call(E,'/kingdoms/'+publicId+'/leave',{confirm:true,nonce:departureNonce},409);
        assert.deepEqual(await call(E,'/me'),{kingdom:null});
        assert.equal((await call(loser,'/me')).kingdom.role,'governor');
        assert.equal((await pool.query('SELECT governor_id FROM rv_kingdoms WHERE id=$1',[newRealm.id])).rows[0].governor_id,loserId);
        await call(E,applications,{nonce:randomUUID()},409);
        const exportData=await loser.call('/api/account/export');
        assert.ok(exportData.roomverse_memberships.some(m=>m.kingdom_id===newRealm.id&&m.role==='governor'));
        assert.ok(exportData.roomverse_applications.some(a=>a.id===newApplication&&a.status==='approved'));
        await loser.call('/api/account/delete',{password:pass,confirm:'DELETE'});
        const remaining=(await pool.query('SELECT k.governor_id,k.status,r.gold FROM rv_kingdoms k JOIN rv_resources r ON r.kingdom_id=k.id WHERE k.id=$1',[newRealm.id])).rows[0];
        assert.deepEqual(remaining,{governor_id:null,status:'active',gold:200});
        assert.equal((await pool.query('SELECT status FROM rv_members WHERE kingdom_id=$1 AND user_id=$2',[newRealm.id,loserId])).rows[0].status,'departed');
        assert.equal((await pool.query("SELECT count(*)::int AS n FROM rv_audit WHERE kingdom_id=$1 AND action='governor_succession'",[newRealm.id])).rows[0].n,2);
        const invitePath='/kingdoms/'+kingdom.id+'/invitations',inviteNonce=randomUUID();
        await call(B,invitePath,{target:g.id,nonce:inviteNonce},404);
        await call(A,invitePath,{target:g.id,nonce:inviteNonce},404);
        await G.call('/api/people/'+a.id+'/connect',{action:'request'});await A.call('/api/people/'+g.id+'/connect',{action:'accept'});
        await H.call('/api/people/'+a.id+'/connect',{action:'request'});await A.call('/api/people/'+h.id+'/connect',{action:'accept'});
        assert.ok((await call(A,invitePath)).candidates.some(x=>x.id===g.id));
        assert.deepEqual(await call(G,'/invitations'),{invitations:[]});
        const invitations=await Promise.all([call(A,invitePath,{target:g.id,nonce:inviteNonce},[200,201]),call(A,invitePath,{target:g.id,nonce:inviteNonce},[200,201])]);
        assert.deepEqual(invitations.map(x=>x.status).sort(),[200,201]);
        assert.equal((await call(G,'/invitations')).invitations[0].name,kingdom.name);
        await call(H,invitePath+'/'+inviteNonce,{action:'accept'},404);
        await pool.query('INSERT INTO beta_blocks(user_id,target_id) VALUES($1,$2)',[a.id,g.id]);
        try{assert.deepEqual((await call(G,'/invitations')).invitations,[]);await call(G,invitePath+'/'+inviteNonce,{action:'accept'},404)}
        finally{await pool.query('DELETE FROM beta_blocks WHERE user_id=$1 AND target_id=$2',[a.id,g.id])}
        const accepts=await Promise.all([call(G,invitePath+'/'+inviteNonce,{action:'accept'}),call(G,invitePath+'/'+inviteNonce,{action:'accept'})]);
        assert.equal(accepts[0].invitation.status,'accepted');assert.deepEqual(accepts[0],accepts[1]);
        assert.equal((await call(G,'/me')).kingdom.id,kingdom.id);assert.equal((await call(G,'/me')).kingdom.role,'citizen');
        assert.equal((await pool.query("SELECT count(*)::int AS n FROM rv_audit WHERE kingdom_id=$1 AND action='invitation_accepted'",[kingdom.id])).rows[0].n,1);
        assert.ok(!(await call(A,invitePath)).candidates.some(x=>x.id===g.id));
        const firstH=randomUUID();await call(A,invitePath,{target:h.id,nonce:firstH},201);await call(H,invitePath+'/'+firstH,{action:'decline'});await call(H,invitePath+'/'+firstH,{action:'decline'});await call(H,invitePath+'/'+firstH,{action:'accept'},409);
        const secondH=randomUUID();await call(A,invitePath,{target:h.id,nonce:secondH},201);await call(A,invitePath+'/'+secondH,{action:'revoke'});await call(H,invitePath+'/'+secondH,{action:'accept'},409);
        assert.deepEqual(await call(H,'/me'),{kingdom:null});
        assert.ok((await G.call('/api/account/export')).roomverse_invitations.some(i=>i.id===inviteNonce&&i.status==='accepted'));




      }finally{if(extra.exitCode===null&&extra.signalCode===null){await new Promise(resolve=>{extra.once('exit',resolve);extra.kill('SIGTERM')})}}
    });
    await t.test('KruGo Live room lifecycle and access control',async()=>{
      const payload={title:'Fictional live game',topic:'games',duration:30,capacity:6,language:'ru',synthetic:true};
      const guest=client();await guest.call('/api/live/create',payload,401);
      await A.call('/api/live/create',{...payload,synthetic:false},400);await A.call('/api/live/create',{...payload,startsAt:new Date(Date.now()-60000).toISOString()},400);const future=new Date(Date.now()+3600000).toISOString();const planned=await A.call('/api/live/create',{...payload,startsAt:future},201);assert.equal(planned.scheduled,true);const invitation=await A.call('/api/live/creator-invite',{action:'create'});assert.match(invitation.code,/^[a-f0-9]{48}$/);assert.equal((await B.call('/api/live/creator-invite/'+invitation.code)).host_id,a.id);await guest.call('/api/live/creator-invite/'+invitation.code,undefined,401);assert.equal((await A.call('/api/live/creator-invite',{action:'create'})).code,invitation.code);const replacement=await A.call('/api/live/creator-invite',{action:'rotate'});assert.notEqual(replacement.code,invitation.code);await B.call('/api/live/creator-invite/'+invitation.code,undefined,404);await A.call('/api/live/creator-invite',{action:'revoke'});await B.call('/api/live/creator-invite/'+replacement.code,undefined,404);assert.equal((await B.call('/api/live/share/'+planned.id)).state,'scheduled');await guest.call('/api/live/share/'+planned.id,undefined,401);assert.ok((await B.call('/api/live/schedule')).some(x=>x.id===planned.id&&!x.mine));assert.ok((await B.call('/api/live/creators')).some(x=>x.id===a.id&&x.next_title===payload.title));assert.ok(!(await B.call('/api/events')).some(x=>x.id===planned.id));await B.call('/api/live/schedule/'+planned.id+'/cancel',{},404);await A.call('/api/live/schedule/'+planned.id+'/reminder',{enabled:true},404);await B.call('/api/live/schedule/'+planned.id+'/reminder',{enabled:true});assert.equal((await B.call('/api/live/schedule')).find(x=>x.id===planned.id).reminded,true);assert.equal((await B.call('/api/live/reminders/notices')).length,0);await pool.query("UPDATE beta_live_schedule SET starts_at=now()+interval '10 minutes' WHERE id=$1",[planned.id]);assert.equal((await B.call('/api/live/reminders/notices'))[0].schedule_id,planned.id);await B.call('/api/live/schedule/'+planned.id+'/reminder-seen',{});assert.equal((await B.call('/api/live/reminders/notices')).length,0);await B.call('/api/live/schedule/'+planned.id+'/reminder',{enabled:false});assert.equal((await B.call('/api/live/schedule')).find(x=>x.id===planned.id).reminded,false);await B.call('/api/live/schedule/'+planned.id+'/reminder',{enabled:true});await A.call('/api/live/create',{scheduledId:planned.id,synthetic:true},409);await A.call('/api/live/schedule/'+planned.id+'/cancel',{});assert.equal((await B.call('/api/live/reminders/notices')).length,0);assert.equal((await pool.query('SELECT count(*)::int AS n FROM beta_live_reminders WHERE schedule_id=$1',[planned.id])).rows[0].n,0);assert.ok(!(await A.call('/api/live/schedule')).some(x=>x.id===planned.id));await B.call('/api/live/share/'+planned.id,undefined,404);const due=await A.call('/api/live/create',{...payload,startsAt:future},201);await pool.query("UPDATE beta_live_schedule SET starts_at=now()-interval '1 minute' WHERE id=$1",[due.id]);await B.call('/api/live/create',{scheduledId:due.id,synthetic:true},409);const launched=await A.call('/api/live/create',{scheduledId:due.id,synthetic:true},201);assert.equal(launched.id,due.id);const preview=await B.call('/api/live/share/'+due.id);assert.equal(preview.state,'live');assert.ok(preview.ends_at);assert.equal(preview.language,payload.language);assert.equal(typeof preview.has_cover,'boolean');assert.equal(preview.joined,false);assert.ok(!(await A.call('/api/live/schedule')).some(x=>x.id===due.id));await A.call('/api/live/'+launched.id+'/end',{});await B.call('/api/live/share/'+due.id,undefined,404);
      await A.call('/api/live/create',{...payload,cover:'invalid'},400);const cover='data:image/jpeg;base64,'+(await require('sharp')({create:{width:600,height:800,channels:3,background:'#bf6c35'}}).jpeg().toBuffer()).toString('base64');const id=(await A.call('/api/live/create',{...payload,cover},201)).id;assert.equal((await B.call('/api/events')).find(x=>x.id===id).has_cover,true);await B.call('/api/media/cover/'+id,{image:cover,synthetic:true},403);
      await A.call('/api/live/create',payload,409);
      assert.ok((await B.call('/api/live/creators')).some(x=>x.id===a.id&&x.room_id===id));await B.call('/api/live/follow/'+a.id,{follow:true});assert.ok((await B.call('/api/live/creators')).some(x=>x.id===a.id&&x.following));assert.equal((await B.call('/api/live/wallet')).balance,0);assert.equal((await B.call('/api/live/wallet')).streak_enabled,false);await B.call('/api/live/wallet/streak',{enabled:'true'},400);await B.call('/api/live/wallet/streak',{enabled:true});let reward=await B.call('/api/live/wallet/claim',{});assert.equal(reward.balance,5);assert.equal(reward.streak_days,1);reward=await B.call('/api/live/wallet/claim',{});assert.equal(reward.balance,5);assert.equal(reward.streak_days,1);await C.call('/api/live/wallet/streak',{enabled:true});await C.call('/api/live/wallet/claim',{});await pool.query("UPDATE beta_live_wallet SET claimed_day=(now() AT TIME ZONE 'UTC')::date-1 WHERE user_id=$1",[c.id]);reward=await C.call('/api/live/wallet/claim',{});assert.equal(reward.streak_days,2);assert.equal(reward.streak_best,2);await pool.query("UPDATE beta_live_wallet SET claimed_day=(now() AT TIME ZONE 'UTC')::date-3,balance=99 WHERE user_id=$1",[c.id]);assert.equal((await C.call('/api/live/wallet')).streak_days,0);reward=await C.call('/api/live/wallet/claim',{});assert.equal(reward.balance,100);assert.equal(reward.streak_days,1);assert.equal(reward.streak_best,2);reward=await C.call('/api/live/wallet/streak',{enabled:false});assert.equal(reward.balance,100);assert.equal(reward.streak_days,0);assert.equal(reward.streak_best,0);await B.call('/api/live/'+id+'/gift',{kind:'heart'},403);assert.ok((await B.call('/api/live/following')).some(x=>x.id===a.id));
      await C.call('/api/live/'+id+'/react',{emoji:'🔥',selected:true},403);
      const e=(await B.call('/api/events')).find(x=>x.id===id);assert.equal(e.live_active,true);assert.equal(e.count,1);assert.equal(e.live_topic,'games');
      await B.call(route(id,'join'),{});await B.call(route(id,'messages'),{message:'Fictional live chat'},201);
      const audio='/api/live/audio/'+id;await A.call(audio+'/join',{consent:false,synthetic:true},403);await C.call(audio+'/join',{consent:true,synthetic:true},403);const va=await A.call(audio+'/join',{consent:true,synthetic:true,videoConsent:true});const vb=await B.call(audio+'/join',{consent:true,synthetic:true,videoConsent:true});assert.equal(va.peers.find(p=>p.mine).role,'host');assert.equal(vb.peers.find(p=>p.mine).role,'listener');await B.call(audio+'/role',{session:vb.session,action:'camera_on'},403);const cam=await A.call(audio+'/role',{session:va.session,action:'camera_on'});assert.equal(cam.peers.find(p=>p.mine).camera,true);assert.equal((await B.call(audio+'/sync',{session:vb.session})).peers.find(p=>p.role==='host').camera,true);await A.call(audio+'/role',{session:va.session,action:'camera_off'});await B.call(audio+'/role',{session:vb.session,action:'approve',target:va.session},403);await B.call(audio+'/role',{session:vb.session,action:'request'});const approved=await A.call(audio+'/role',{session:va.session,action:'approve',target:vb.session});assert.equal(approved.peers.find(p=>p.id===vb.session).role,'speaker');await A.call(audio+'/signal',{session:va.session,to:vb.session,signal:{type:'offer',sdp:'v=0\\r\\n'}});const sync=await B.call(audio+'/sync',{session:vb.session});assert.equal(sync.signals[0].from,va.session);await B.call(audio+'/sync',{session:va.session},409);await A.call(audio+'/role',{session:va.session,action:'revoke',target:vb.session});await A.call(audio+'/leave',{session:va.session});await B.call(audio+'/leave',{session:vb.session});await A.call('/api/live/'+id+'/gift',{kind:'heart'},403);assert.equal((await B.call('/api/live/'+id+'/gift',{kind:'heart'})).balance,4);assert.equal((await B.call('/api/live/'+id+'/gift',{kind:'heart'})).balance,4);await B.call('/api/live/'+id+'/gift',{kind:'trophy'},409);assert.equal((await A.call(route(id,'plan'))).live_gifts.find(x=>x.kind==='heart').count,1);const studio=await A.call('/api/live/creator');assert.equal(studio.mode,'non_cash_beta');assert.equal(studio.followers,1);assert.equal(studio.totals.gifts,1);assert.equal(studio.rooms.find(x=>x.id===id).members,1);assert.equal(studio.analytics.unique_joined_accounts,1);assert.equal(studio.analytics.recent_followers,1);assert.equal(studio.rooms.find(x=>x.id===id).joined_accounts,1);assert.equal(studio.rooms.find(x=>x.id===id).chat_messages,1);assert.equal(studio.analytics.chat_messages,1);const weekly=await A.call('/api/live/creator?days=7');assert.equal(weekly.windowDays,7);assert.equal(weekly.analytics.unique_joined_accounts,1);assert.equal(weekly.analytics.topics.find(x=>x.topic==='games').joined_accounts,1);assert.equal((await B.call('/api/live/creator')).rooms.some(x=>x.id===id),false);
      assert.equal((await A.call('/api/events')).find(x=>x.id===id).count,2);
      assert.equal((await B.call('/api/live/'+id+'/react',{emoji:'🔥',selected:true})).reactions.find(x=>x.emoji==='🔥').count,1);
      assert.equal((await B.call('/api/live/'+id+'/react',{emoji:'🔥',selected:true})).reactions.find(x=>x.emoji==='🔥').count,1);
      assert.equal((await A.call(route(id,'plan'))).live_reactions.find(x=>x.emoji==='🔥').count,1);
      await B.call('/api/live/'+id+'/end',{},403);const destination=(await C.call('/api/live/create',payload,201)).id;await B.call('/api/live/'+id+'/raid',{target:destination},403);await A.call('/api/live/'+id+'/raid',{target:destination});assert.equal((await B.call(route(id,'plan'))).live_raid.id,destination);assert.equal((await B.call('/api/events')).find(x=>x.id===destination).joined,false);await C.call(route(destination,'delete'),{});
      assert.equal((await A.call('/api/events')).find(x=>x.id===id).live_active,false);
      assert.ok(!(await C.call('/api/events')).some(x=>x.id===id));await C.call(route(id,'join'),{},409);
      assert.ok((await B.call(route(id,'messages'))).some(m=>m.body==='Fictional live chat'));
      await A.call(route(id,'delete'),{});
      const next=(await A.call('/api/live/create',payload,201)).id;assert.ok((await B.call('/api/live/notifications')).some(x=>x.event_id===next));await B.call('/api/live/'+next+'/seen',{});assert.ok(!(await B.call('/api/live/notifications')).some(x=>x.event_id===next));await B.call('/api/live/follow/'+a.id,{follow:false});assert.ok(!(await B.call('/api/live/following')).some(x=>x.id===a.id));await A.call(route(next,'delete'),{});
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
      await admitted[1].call(route(small,'capacity'),{capacity:5},403);
      await A.call(route(small,'capacity'),{capacity:101},400);
      await A.call(route(small,'capacity'),{capacity:4.5},400);
      await A.call(route(small,'capacity'),{capacity:3},409);
      assert.equal((await A.call(route(small,'capacity'),{capacity:5})).capacity,5);
      await refused[1].call(route(small,'join'),{});
      assert.equal((await A.call('/api/events')).find(e=>e.id===small).count,5);
      await A.call(route(small,'capacity'),{capacity:4},409);
      await refused[1].call(route(small,'leave'),{});
      await A.call(route(small,'capacity'),{capacity:4});
      assert.equal((await A.call('/api/events')).find(e=>e.id===small).capacity,4);
      await refused[1].call(route(small,'join'),{},409);
      await A.call(route(small,'capacity'),{capacity:6,locked:true});
      await refused[1].call(route(small,'join'),{},409);
      await admitted[1].call(route(small,'messages'),{message:'Chat remains available while locked'},201);
      assert.equal((await A.call('/api/events')).find(e=>e.id===small).join_locked,true);
      await admitted[1].call(route(small,'capacity'),{capacity:6,locked:false},403);
      await A.call(route(small,'capacity'),{capacity:6,locked:false});
      await refused[1].call(route(small,'join'),{});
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
    await t.test('group achievements require age, distinct authors and active days; earned badges persist',async()=>{
      const id=(await A.call('/api/events',{title:'Fictional achievement group',capacity:6},201)).id;
      await B.call(route(id,'join'),{});
      const get=async()=> (await A.call('/api/events')).find(e=>e.id===id).badges;
      assert.equal((await get()).badge_level,0);
      await pool.query("UPDATE beta_events SET created_at=now()-interval '11 days' WHERE id=$1",[id]);
      assert.equal((await get()).badge_level,0);
      await pool.query("INSERT INTO beta_messages(event_id,user_id,body,sent_at) SELECT $1,$2,'Fictional one-author chat',now()-i*interval '1 day' FROM generate_series(1,3) i",[id,a.id]);
      assert.equal((await get()).badge_level,0);
      await pool.query("INSERT INTO beta_messages(event_id,user_id,body,sent_at) VALUES($1,$2,'Fictional second author',now()-interval '1 day')",[id,b.id]);
      assert.equal((await get()).badge_level,1);
      await pool.query("UPDATE beta_events SET created_at=now()-interval '21 days' WHERE id=$1",[id]);
      await pool.query("INSERT INTO beta_messages(event_id,user_id,body,sent_at) SELECT $1,$2,'Fictional chat',now()-i*interval '1 day' FROM generate_series(4,5) i",[id,b.id]);
      assert.equal((await get()).badge_level,2);
      await pool.query("UPDATE beta_events SET created_at=now()-interval '31 days' WHERE id=$1",[id]);
      await pool.query("INSERT INTO beta_messages(event_id,user_id,body,sent_at) SELECT $1,$2,'Fictional chat',now()-i*interval '1 day' FROM generate_series(6,7) i",[id,b.id]);
      assert.equal((await get()).badge_level,3);
      await pool.query("UPDATE beta_events SET created_at=now()-interval '61 days' WHERE id=$1",[id]);
      await pool.query("INSERT INTO beta_messages(event_id,user_id,body,sent_at) SELECT $1,$2,'Fictional chat',now()-i*interval '1 day' FROM generate_series(8,12) i",[id,b.id]);
      assert.equal((await get()).badge_level,4);
      await pool.query("UPDATE beta_events SET created_at=now()-interval '91 days' WHERE id=$1",[id]);
      await pool.query("INSERT INTO beta_messages(event_id,user_id,body,sent_at) SELECT $1,$2,'Fictional chat',now()-i*interval '1 day' FROM generate_series(13,18) i",[id,b.id]);
      assert.equal((await get()).badge_level,5);
      await B.call(route(id,'leave'),{});
      assert.equal((await get()).badge_level,5);
      await A.call(route(id,'delete'),{});
    });
    await t.test('discussion groups are permanent, global, and have no meeting details',async()=>{
      const id=(await A.call('/api/events',{title:'Fictional discussion',category:'discussion',capacity:20,city:'Saint Petersburg',date:'invalid-date',location:'Ignored meeting',area:'Ignored area',description:'Synthetic chat community'},201)).id;
      const group=(await B.call('/api/events')).find(e=>e.id===id);
      assert.equal(group.category,'discussion');assert.equal(group.discussion_only,true);assert.equal(group.city,'All cities');assert.equal(group.meeting_at,null);assert.equal(group.location,'');assert.equal(group.capacity,20);
      await B.call(route(id,'join'),{});await B.call(route(id,'messages'),{message:'Synthetic discussion'},201);
      await A.call(route(id,'plan'),{location:'Not a meeting'},409);await A.call(route(id,'delete'),{});
    });
    await t.test('host edits information and manages members with server authorization',async()=>{
      const id=(await A.call('/api/events',{title:'Fictional host controls',category:'discussion',capacity:6},201)).id;
      await B.call(route(id,'join'),{});
      await B.call(route(id,'info'),{title:'Unauthorized',description:''},403);
      await B.call(route(id,'remove-member'),{target:a.id},403);
      await A.call(route(id,'info'),{title:'Updated fictional group',description:'New description'});
      assert.equal((await B.call('/api/events')).find(e=>e.id===id).title,'Updated fictional group');
      await A.call(route(id,'remove-member'),{target:a.id},400);
      await A.call(route(id,'polls'),{kind:'general',question:'Fictional poll?',options:['A','B']},201);
      await A.call(route(id,'remove-member'),{target:b.id});
      await B.call(route(id,'messages'),undefined,403);
      await B.call(route(id,'join'),{});
      await A.call(route(id,'delete'),{});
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
      await A.call(route(event,'capacity'),{capacity:6,locked:true});await A.call(route(event,'request'),{action:'accept',target:b.id},409);await A.call(route(event,'capacity'),{capacity:6,locked:false});await A.call(route(event,'request'),{action:'accept',target:b.id});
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
    await t.test('only chess can be created through the member-only game API',async()=>{
      await B.call('/api/pilot-feedback',{rating:5,category:'experience',comment:'Fictional test feedback',synthetic:true});assert.equal((await B.call('/api/pilot-feedback')).feedback.rating,5);
      await B.call('/api/pilot-feedback',{rating:9,category:'idea',comment:'Invalid',synthetic:true},400);
      const endpoint=route(event,'game');
      await C.call(endpoint,undefined,403);
      await C.call(route(event,'scoreboard'),undefined,403);
      await C.call(route(event,'join'),{});
      await A.call(route(event,'request'),{action:'accept',target:c.id});
      for(const kind of ['impostor','mission','codebreaker','trivia'])await B.call(endpoint,{action:'create',kind},409);
      const lobby=(await B.call(endpoint,{action:'create',kind:'chess',mode:'invite',invited:[a.id]})).game;
      const invitation=(await A.call(route(event,'messages'))).find(m=>m.game_invite?.id===lobby.id);
      assert.deepEqual(invitation.game_invite,{id:lobby.id,kind:'chess',mode:'invite'});
      await C.call(endpoint,{action:'join',game_id:lobby.id},409);
      await A.call(endpoint,{action:'join',game_id:lobby.id});
      await B.call(endpoint,{action:'cancel',game_id:lobby.id});
      await C.call(route(event,'leave'),{});
      await C.call(endpoint,undefined,403);
    });
    await t.test('KruRating rated matches settle once and respect membership',async()=>{
      const ep=route(event,'game'),stats=route(event,'chess-rating');
      await C.call(stats,undefined,403);assert.equal((await A.call(stats)).self.rating,1000);
      await A.call(ep,{action:'create',kind:'chess',rated:true,timeControl:'unlimited'},409);
      let game=(await A.call(ep,{action:'create',kind:'chess',rated:true,timeControl:'15+10',chessRules:{color:'white'}})).game;assert.equal(game.rated,true);
      const gid=game.id;await B.call(ep,{action:'join',game_id:gid});await A.call(ep,{action:'start',game_id:gid});
      await A.call(ep,{action:'chess_move',game_id:gid,move:'e2e4',ply:0,revision:0});
      await B.call(ep,{action:'chess_move',game_id:gid,move:'e7e5',ply:1,revision:1});
      game=(await B.call(ep,{action:'chess_resign',game_id:gid,ply:2,revision:2})).game;assert.equal(game.ratingResult.after,984);
      assert.equal((await A.call(ep)).game.ratingResult.after,1016);
      await B.call(ep,{action:'chess_resign',game_id:gid,ply:2,revision:2},409);
      const rank=await A.call(stats);assert.equal(rank.self.rating,1016);assert.equal(rank.self.wins,1);assert.equal(rank.leaderboard[0].id,a.id);assert.equal(rank.recent.length,1);assert.equal((await B.call(stats)).self.losses,1);
      const casual=(await A.call(ep,{action:'create',kind:'chess',timeControl:'unlimited',chessRules:{color:'white'}})).game;await B.call(ep,{action:'join',game_id:casual.id});await A.call(ep,{action:'start',game_id:casual.id});await B.call(ep,{action:'chess_resign',game_id:casual.id,ply:0});assert.equal((await A.call(stats)).self.rating,1016);
    });
    await t.test('chat, unread markers, polls and plan changes',async()=>{
      const groupController=new AbortController();let groupReader;
      try{
        const denied=await client().stream(route(event,'chat-stream'),groupController.signal);assert.equal(denied.status,401);
        const stream=await B.stream(route(event,'chat-stream'),groupController.signal);assert.equal(stream.status,200);
        groupReader=stream.body.getReader();
        const until=async needle=>{let text='';const timeout=setTimeout(()=>groupController.abort(),4000);try{while(!text.includes(needle)){const chunk=await groupReader.read();assert.equal(chunk.done,false);text+=new TextDecoder().decode(chunk.value)}return text}finally{clearTimeout(timeout)}};
        await until('connected');
        await A.call(route(event,'messages'),{message:'Fictional streamed group note'},201);
        const signal=await until('event: chat');assert.ok(!signal.includes('Fictional streamed group note'));
        const rows=await B.call(route(event,'messages'));assert.equal(rows.at(-1).body,'Fictional streamed group note');
        // Keep subsequent search tests independent of the additional transport fixture.
        await A.call(route(event,'message-action'),{action:'delete',ids:[String(rows.at(-1).id)]});
      }finally{groupController.abort();if(groupReader)await groupReader.cancel().catch(()=>{})}
      await A.call(route(event,'messages'),{message:'Fictional hello'},201);
      assert.ok((await B.call('/api/activity-notifications')).some(n=>n.event_id===event&&n.kind==='group_message'));
      const messages=await B.call(route(event,'messages'));await B.call(route(event,'read'),{message_id:String(messages.at(-1).id)});
      assert.ok(!(await B.call('/api/activity-notifications')).some(n=>n.event_id===event&&n.kind==='group_message'));
      const mid=String(messages.at(-1).id),action=route(event,'message-action'),info=route(event,'message-info/'+mid);
      const receipts=await A.call(info);assert.ok(receipts.readers.some(x=>x.id===b.id&&x.seen&&x.read_at));
      assert.equal((await B.call(info)).readers.length,0);
      await B.call(action,{action:'edit',ids:[mid],body:'Unauthorized'},403);
      await B.call(action,{action:'react',ids:[mid],emoji:'❤️',selected:true});
      await B.call(action,{action:'react',ids:[mid],emoji:'😂',selected:true});
      assert.deepEqual((await A.call(info)).reacted.map(x=>x.emoji),['😂']);
      await A.call(action,{action:'edit',ids:[mid],body:'Fictional edited hello'});
      await B.call(route(event,'messages'),{message:'Fictional quoted reply',reply_to:mid},201);
      assert.equal((await B.call(route(event,'messages'))).at(-1).reply.body,'Fictional edited hello');
      await B.call(action,{action:'pin',ids:[mid],selected:true},403);await A.call(action,{action:'pin',ids:[mid],selected:true});
      assert.ok((await B.call(route(event,'messages'))).every(m=>!m.has_starred));await B.call(action,{action:'star',ids:[mid],selected:true});assert.ok((await B.call(route(event,'messages'))).every(m=>m.has_starred));assert.ok((await A.call(route(event,'messages'))).every(m=>!m.has_starred));assert.equal((await B.call(route(event,'messages?view=starred'))).length,1);assert.equal((await A.call(route(event,'messages?view=starred'))).length,0);
      await B.call(action,{action:'hide',ids:[mid]});assert.equal((await B.call(route(event,'message-search'),{query:'',starred:true})).rows.length,0);await B.call(route(event,'message-context/'+mid),undefined,404);assert.ok((await B.call(route(event,'messages'))).every(m=>!m.has_starred));assert.ok(!(await B.call(route(event,'messages'))).some(m=>String(m.id)===mid));assert.ok((await A.call(route(event,'messages'))).some(m=>String(m.id)===mid));
      await A.call(action,{action:'delete',ids:[mid]});const deleted=(await A.call(route(event,'messages'))).find(m=>String(m.id)===mid);assert.ok(deleted.deleted_at);assert.equal(deleted.body,'');assert.equal(deleted.pinned_at,null);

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
      const ac='/api/people/'+c.id,ca='/api/people/'+a.id;assert.equal((await A.call('/api/account/chat-presence')).enabled,false);await A.call(ac+'/chat-status',{active:true,typing:true});assert.equal((await C.call(ca+'/chat-status',{active:true,typing:false})).active,false);await A.call('/api/account/chat-presence',{enabled:true});await A.call(ac+'/chat-status',{active:true,typing:true});const activeStatus=await C.call(ca+'/chat-status',{active:true,typing:false});assert.equal(activeStatus.active,true);assert.equal(activeStatus.typing,true);await B.call('/api/people/'+a.id+'/chat-status',{active:true,typing:false},403);await A.call('/api/account/chat-presence',{enabled:false});assert.equal((await C.call(ca+'/chat-status',{active:true,typing:false})).active,false);
      await A.call(ac+'/messages',{synthetic_audio_seconds:16,synthetic:true},400);await A.call(ac+'/messages',{synthetic_audio_seconds:5},400);await A.call(ac+'/messages',{synthetic_audio_seconds:5,synthetic:true},201);const note=(await C.call(ca+'/messages')).at(-1);assert.equal(note.synthetic_audio_seconds,5);await A.call(ac+'/message-action',{action:'edit',ids:[String(note.id)],body:'Changed'},403);await A.call(ac+'/message-action',{action:'delete',ids:[String(note.id)]});assert.equal((await C.call(ca+'/messages')).at(-1).synthetic_audio_seconds,null);const controller=new AbortController();let reader;
      try{
        const denied=await B.stream('/api/people/'+a.id+'/chat-stream',controller.signal);assert.equal(denied.status,403);
        const stream=await C.stream(ca+'/chat-stream',controller.signal);assert.equal(stream.status,200);assert.match(stream.headers.get('content-type'),/text\/event-stream/);
        reader=stream.body.getReader();
        const readUntil=async needle=>{let text='';const timeout=setTimeout(()=>controller.abort(),4000);try{while(!text.includes(needle)){const chunk=await reader.read();assert.equal(chunk.done,false);text+=new TextDecoder().decode(chunk.value)}return text}finally{clearTimeout(timeout)}};
        await readUntil('connected');
        await A.call(ac+'/messages',{message:'Fictional streamed note'},201);
        const invalidation=await readUntil('event: chat');assert.ok(!invalidation.includes('Fictional streamed note'));
        assert.equal((await C.call(ca+'/messages')).at(-1).body,'Fictional streamed note');
      }finally{controller.abort();if(reader)await reader.cancel().catch(()=>{})}
      await A.call(ac+'/messages',{message:'Fictional private message'},201);
      const dm=(await C.call(ca+'/messages')).at(-1),dmId=String(dm.id);const searchResults=await C.call(ca+'/message-search',{query:'PRIVATE',starred:false});assert.equal(searchResults.rows[0].id,dmId);await C.call(ca+'/message-search',{query:'%',starred:false},400);assert.equal((await C.call(ca+'/message-search',{query:'%%',starred:false})).rows.length,0);await B.call('/api/people/'+a.id+'/message-search',{query:'private',starred:false},403);assert.equal((await C.call(ca+'/message-context/'+dmId)).target,dmId);await C.call(ca+'/message-action',{action:'star',ids:[dmId],selected:true});assert.equal((await C.call(ca+'/message-search',{query:'',starred:true})).rows[0].id,dmId);assert.equal((await A.call(ac+'/message-search',{query:'',starred:true})).rows.length,0);
      await B.call('/api/people/'+a.id+'/message-info/'+dmId,undefined,403);
      assert.equal((await A.call(ac+'/message-info/'+dmId)).readers[0].seen,false);
      await C.call(ca+'/read',{message_id:dmId});assert.ok((await A.call(ac+'/message-info/'+dmId)).readers[0].read_at);
      await C.call(ca+'/message-action',{action:'react',ids:[dmId],emoji:'🙏',selected:true});assert.equal((await A.call(ac+'/message-info/'+dmId)).reacted[0].emoji,'🙏');
      await C.call(ca+'/message-action',{action:'delete',ids:[dmId]},403);
      await A.call(ac+'/message-action',{action:'delete',ids:[dmId]});assert.ok((await C.call(ca+'/messages')).at(-1).deleted_at);assert.equal((await C.call(ca+'/message-search',{query:'private',starred:false})).rows.length,0);await C.call(ca+'/message-context/'+dmId,undefined,404);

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
      await pool.query("INSERT INTO beta_users(id,alias,display_name,username,token_hash,expires) VALUES('nova-admin-host','Nova','Nova','nova',$1,now())",[randomBytes(32).toString('hex')]);
      await admin.call('/api/admin/login',{code:adminCode},403);
      await admin.call('/api/account/login',{username:'nova',password:code},401);
      const nova=await admin.call('/api/account/login',{username:'Nova',password:adminCode});assert.equal(nova.id,'nova-admin-host');
      assert.equal((await admin.call('/api/me')).id,'nova-admin-host');await admin.call('/api/admin/me');await A.call('/api/admin/me',undefined,401);
      await A.call('/api/account/register',{username:'nova',password:pass,adult:true,synthetic:true},409);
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
      await admin.call('/api/admin/action',{action:'restore_account',target_id:c.id,note:'Fictional test'},409);await admin.call('/api/logout',{});await admin.call('/api/admin/me',undefined,401);
      const tombstone=await pool.query('SELECT username,password_hash,recovery_hash,account_deleted_at FROM beta_users WHERE id=$1',[c.id]);
      assert.equal(tombstone.rows[0].username,null);assert.equal(tombstone.rows[0].password_hash,null);assert.ok(tombstone.rows[0].account_deleted_at);
    });
  }finally{if(child)child.kill('SIGTERM');await pool.end()}
});
