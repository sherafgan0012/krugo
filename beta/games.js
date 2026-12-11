'use strict';
const crypto=require('node:crypto'),extras=require('./game-extras');
const types=['impostor','mission','codebreaker'];
const words=[['Coffee','Кофе'],['Airport','Аэропорт'],['Museum','Музей'],['Penguin','Пингвин'],['Library','Библиотека'],['Pizza','Пицца'],['Camping','Кемпинг'],['Train','Поезд'],['Rainbow','Радуга'],['Cinema','Кинотеатр'],['Guitar','Гитара'],['Island','Остров'],['Snowman','Снеговик'],['Chocolate','Шоколад'],['Bicycle','Велосипед'],['Garden','Сад']];
const missions=[['Ask the group to invent a name for a fictional café. Get one suggestion.','Попросите группу придумать название вымышленного кафе. Получите один вариант.'],['Start a friendly debate: mountains or sea? Get two replies.','Предложите дружеский спор: горы или море? Получите два ответа.'],['Ask someone to recommend a fictional superpower.','Попросите кого-нибудь предложить вымышленную суперспособность.'],['Get the group to choose a mascot for a fictional team.','Предложите группе выбрать талисман вымышленной команды.'],['Ask for a three-word story about a cat. Get a reply.','Попросите написать историю о коте из трёх слов. Получите ответ.'],['Invite someone to name an imaginary planet.','Предложите назвать воображаемую планету.'],['Get two ideas for an imaginary picnic menu.','Получите две идеи для меню воображаемого пикника.'],['Ask the group to describe their ideal fictional treehouse.','Попросите описать идеальный вымышленный домик на дереве.'],['Ask for a funny name for an imaginary robot.','Попросите придумать смешное имя воображаемому роботу.'],['Ask someone to invent a friendly team cheer.','Попросите придумать дружеский девиз команды.']];
// Generated numeric locks: unique by construction; clues are distributed, not answer keys.
function puzzle(){
 const a=crypto.randomInt(1,8),b=crypto.randomInt(1,8),c=crypto.randomInt(1,8);
 const clues=[['First digit: '+a,'Первая цифра: '+a],['First two digits add to '+(a+b),'Сумма первых двух цифр: '+(a+b)],['Last two digits add to '+(b+c),'Сумма последних двух цифр: '+(b+c)]];
 return {answer:''+a+b+c,clues};
}
function shuffled(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=crypto.randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const minPlayers=kind=>kind==='impostor'?4:3;
const active=s=>!['finished','cancelled'].includes(s.phase);
const expiry=s=>Date.now()-s.created>24*3600000;
function fresh(kind,uid){return {id:crypto.randomUUID(),kind,creator:uid,created:Date.now(),phase:'lobby',players:[uid]}}
function start(s){s.started=Date.now();s.phase='playing';if(s.kind==='impostor'){s.impostor=s.players[crypto.randomInt(s.players.length)];s.word=words[crypto.randomInt(words.length)];s.ready=[];s.votes={}}else if(s.kind==='mission'){s.missions=Object.fromEntries(s.players.map((id,i)=>[id,i]));s.missionOrder=shuffled(missions.map((_,i)=>i));s.claims=[];s.confirmed={}}else{s.puzzles=Array.from({length:3},puzzle);s.round=0;s.attempts=0;s.solved=0}}
function fail(msg){throw Object.assign(Error(msg),{status:409})}
function act(s,uid,host,b,eligible){
 const action=b.action,playing=s.players.includes(uid),owner=host;
 if(expiry(s)&&active(s))s.phase='cancelled';
 if(action==='cancel'){if(!owner||!active(s))fail('Only the host can cancel an active game');s.phase='cancelled';return}
 if(!active(s))fail('Game is over');
 if(action==='join'){if(s.phase!=='lobby'||!eligible||s.players.length>=10)fail('Game lobby unavailable');if(!playing)s.players.push(uid);return}
 if(action==='leave'){if(s.phase!=='lobby'||!playing)fail('You can leave the lobby before starting');s.players=s.players.filter(id=>id!==uid);if(!s.players.length)s.phase='cancelled';return}
 if(action==='start'){if(!host||s.phase!=='lobby'||s.players.length<minPlayers(s.kind)||!eligible)fail('More players needed, or group membership has changed');start(s);return}
 if(!playing||!eligible)fail('Join the game first');
 if(s.kind==='impostor'){
  if(action==='ready'&&s.phase==='playing'){if(!s.ready.includes(uid))s.ready.push(uid);if(s.ready.length===s.players.length)s.phase='voting';return}
  if(action==='vote'&&s.phase==='voting'&&s.players.includes(b.target)&&b.target!==uid&&!Object.hasOwn(s.votes,uid)){s.votes[uid]=b.target;if(Object.keys(s.votes).length===s.players.length){let counts={};for(const id of Object.values(s.votes))counts[id]=(counts[id]||0)+1;let top=Math.max(...Object.values(counts));let leaders=Object.keys(counts).filter(id=>counts[id]===top);s.winner=leaders.length===1&&leaders[0]===s.impostor?'group':'impostor';s.phase='finished'}return}
 }else if(s.kind==='mission'){
  if(action==='claim'&&s.phase==='playing'&&!s.claims.includes(uid)){s.claims.push(uid);return}
  if(action==='confirm'&&s.phase==='playing'&&b.target!==uid&&s.claims.includes(b.target)&&!Object.hasOwn(s.confirmed,b.target)){s.confirmed[b.target]=uid;if(Object.keys(s.confirmed).length===s.players.length)s.phase='finished';return}
 }else if(s.kind==='codebreaker'&&action==='guess'&&s.phase==='playing'&&typeof b.answer==='string'&&/^[1-9]{3}$/.test(b.answer)){
  s.attempts++;let correct=b.answer===s.puzzles[s.round].answer;if(correct)s.solved++;
  if(correct||s.attempts===3){s.round++;s.attempts=0;if(s.round===s.puzzles.length)s.phase='finished'}
  return
 }
 fail('Action unavailable');
}
function view(s,uid,host,names){
 if(!s)return null;
 const phase=expiry(s)&&active(s)?'cancelled':s.phase,playing=s.players.includes(uid),out={kind:s.kind,phase,players:s.players.map(id=>({id,name:names[id]||'Tester'})),joined:playing,owner:host,min:minPlayers(s.kind),created:s.created,started:s.started||null};
 if(phase==='finished'&&playing&&s.pointsAwarded)out.points=extras.score(s,uid);if(phase==='lobby'||phase==='cancelled')return out;
 if(!playing)return out;
 if(s.kind==='impostor'){out.ready=s.ready.length;out.voted=Object.hasOwn(s.votes,uid);out.voteCount=Object.keys(s.votes).length;if(phase==='finished'){out.impostor=s.impostor;out.word=s.word;out.winner=s.winner}else{out.role=s.impostor===uid?'impostor':'player';out.word=s.impostor===uid?null:s.word;out.isReady=s.ready.includes(uid)}}
 if(s.kind==='mission'){out.mission=missions[s.missionOrder[s.missions[uid]]];out.claimed=s.claims.includes(uid);out.confirmed=Object.hasOwn(s.confirmed,uid);out.claims=s.claims.map(id=>({id,mission:missions[s.missionOrder[s.missions[id]]],confirmed:Object.hasOwn(s.confirmed,id)}));out.score=Object.keys(s.confirmed).length}
 if(s.kind==='codebreaker'){out.round=Math.min(s.round+1,3);out.total=3;out.solved=s.solved;out.attempts=s.attempts;if(phase==='playing'){let i=s.players.indexOf(uid);out.clue=s.puzzles[s.round].clues[i%3]}}
 return out;
}
async function migrate(pool){await pool.query("CREATE TABLE IF NOT EXISTS beta_games(event_id text PRIMARY KEY REFERENCES beta_events(id),state jsonb NOT NULL,updated_at timestamptz NOT NULL DEFAULT now())")}
function register(app,pool,auth,member){
 async function membership(c,id,uid){const q=await c.query("SELECT e.host,u.id,COALESCE(NULLIF(u.display_name,''),u.alias) AS name FROM beta_events e JOIN beta_members m ON m.event_id=e.id JOIN beta_users u ON u.id=m.user_id WHERE e.id=$1 AND e.deleted_at IS NULL AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND (u.username IS NOT NULL OR u.expires>now())",[id]);if(!q.rows.some(r=>r.id===uid))fail('Group membership required');return {host:q.rows[0].host===uid,hostId:q.rows[0].host,names:Object.fromEntries(q.rows.map(r=>[r.id,r.name]))}}
 async function compatible(c,ids){if(ids.length<2)return true;return !(await c.query('SELECT 1 FROM beta_blocks WHERE user_id=ANY($1::text[]) AND target_id=ANY($1::text[]) LIMIT 1',[ids])).rowCount}
 app.get('/api/events/:id/game',auth,member,async(req,res)=>{const uid=req.user.id;try{const m=await membership(pool,req.params.id,uid),s=(await pool.query('SELECT state FROM beta_games WHERE event_id=$1',[req.params.id])).rows[0]?.state;if(s&&!(await compatible(pool,[...new Set([...s.players,uid])]))){return res.json(active(s)&&!expiry(s)?{game:null,restricted:true,canCancel:m.host}:{game:null,host:m.host,requests:[]})}res.json({game:view(s,uid,m.host,m.names),host:m.host,requests:await extras.requestInfo(pool,req.params.id,uid,m.host)})}catch(e){if(e.status)return res.status(e.status).json({error:e.message});throw e}});
 app.post('/api/events/:id/game',auth,member,async(req,res)=>{const id=req.params.id,uid=req.user.id,b=req.body||{},c=await pool.connect();try{await c.query('BEGIN');const event=await c.query('SELECT id FROM beta_events WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',[id]);if(!event.rowCount)fail('Activity unavailable');const m=await membership(c,id,uid);let s=(await c.query('SELECT state FROM beta_games WHERE event_id=$1 FOR UPDATE',[id])).rows[0]?.state;
 if(b.action==='request'||b.action==='dismiss_request'){if(b.action==='request'){if(m.host||!types.includes(b.kind))fail('Only a member can request a valid game');if(!await extras.request(c,id,uid,m.hostId,b.kind))fail('Request already sent or unavailable');}else{if(!m.host)fail('Host only');await extras.dismiss(c,id,b.target)}await c.query('COMMIT');const visible=!s||await compatible(pool,[...new Set([...s.players,uid])]);return res.json({game:visible?view(s,uid,m.host,m.names):null,host:m.host,requests:await extras.requestInfo(pool,id,uid,m.host)})}
 const previousPhase=s?.phase;
 if(b.action==='create'){if(!m.host)fail('Only the host can open a game');if(!types.includes(b.kind))fail('Unknown game');if(s&&active(s)&&!expiry(s))fail('A game is already active');if(s&&Date.now()-s.created<30000)fail('Wait briefly before starting another game');s=fresh(b.kind,uid);await extras.resolve(c,id);await extras.notify(c,id,uid,s,'game_invite');await c.query("INSERT INTO beta_messages(event_id,user_id,body,kind) VALUES($1,$2,'A group game is open','game')",[id,uid])}
 else{if(!s)fail('Start a game first');const ids=[...new Set([...s.players,uid])],eligible=ids.every(i=>Object.hasOwn(m.names,i))&&await compatible(c,ids);if(b.action!=='cancel'&&b.action!=='leave'&&!eligible)fail('Game unavailable because membership or blocks changed');act(s,uid,m.host,b,eligible);if(previousPhase==='lobby'&&s.phase==='playing')await extras.notify(c,id,uid,s,'game_started');if(previousPhase!=='finished'&&s.phase==='finished'){await extras.award(c,id,s);s.pointsAwarded=true;await extras.notify(c,id,uid,s,'game_finished')}}
 await c.query('INSERT INTO beta_games(event_id,state) VALUES($1,$2::jsonb) ON CONFLICT(event_id) DO UPDATE SET state=excluded.state,updated_at=now()',[id,JSON.stringify(s)]);await c.query('COMMIT');res.json({game:view(s,uid,m.host,m.names),host:m.host,requests:await extras.requestInfo(pool,id,uid,m.host)})}catch(e){await c.query('ROLLBACK');if(e.status)return res.status(e.status).json({error:e.message});throw e}finally{c.release()}});
}
module.exports={migrate,register,fresh,act,view,minPlayers};
