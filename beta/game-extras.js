'use strict';
const crypto=require('node:crypto');
const kinds=['impostor','mission','codebreaker','trivia','chess'];
const key=s=>s.id||String(s.created);
const valid=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,70}$/.test(x);
function score(s,id){
 if(s.phase!=='finished'||!s.players.includes(id))return 0;
 if(s.kind==='impostor')return ((s.winner==='impostor')===(s.impostor===id))?10:0;
 if(s.kind==='mission')return Object.hasOwn(s.confirmed,id)?10:0;
 if(s.kind==='codebreaker')return 5*s.solved;
 if(s.kind==='trivia')return s.scores[id]||0;
 if(s.kind==='chess'){const c=s.chess;if(!c?.result)return 0;return c.result.winner===null?5:(c.result.winner==='w'?c.white:c.black)===id?10:0}
 return 0;
}
async function migrate(pool){await pool.query(
 "CREATE TABLE IF NOT EXISTS beta_game_requests(id text PRIMARY KEY,event_id text NOT NULL REFERENCES beta_events(id),user_id text NOT NULL REFERENCES beta_users(id),kind text NOT NULL CHECK(kind IN ('impostor','mission','codebreaker','trivia','chess')),status text NOT NULL DEFAULT 'pending',created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(event_id,user_id,kind));"+
 "CREATE TABLE IF NOT EXISTS beta_game_notices(id bigserial PRIMARY KEY,event_id text NOT NULL REFERENCES beta_events(id),user_id text NOT NULL REFERENCES beta_users(id),actor_id text NOT NULL REFERENCES beta_users(id),kind text NOT NULL CHECK(kind IN ('game_invite','game_started','game_finished')),game_kind text NOT NULL,game_key text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),read_at timestamptz,UNIQUE(event_id,user_id,kind,game_key));"+
 "CREATE TABLE IF NOT EXISTS beta_game_points(event_id text NOT NULL REFERENCES beta_events(id),game_key text NOT NULL,user_id text NOT NULL REFERENCES beta_users(id),kind text NOT NULL,points int NOT NULL CHECK(points BETWEEN 0 AND 15),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(event_id,game_key,user_id));"+
 "ALTER TABLE beta_game_requests DROP CONSTRAINT IF EXISTS beta_game_requests_kind_check; ALTER TABLE beta_game_requests ADD CONSTRAINT beta_game_requests_kind_check CHECK(kind IN ('impostor','mission','codebreaker','trivia','chess')); CREATE INDEX IF NOT EXISTS beta_game_notices_user_idx ON beta_game_notices(user_id,read_at,created_at); CREATE INDEX IF NOT EXISTS beta_game_requests_event_idx ON beta_game_requests(event_id,status);"
)}
const noBlock=(a,b)=>"NOT EXISTS(SELECT 1 FROM beta_blocks b WHERE (b.user_id="+a+" AND b.target_id="+b+") OR (b.user_id="+b+" AND b.target_id="+a+"))";
async function request(c,id,uid,host,kind){
 if(!host||host===uid||kind!=='chess')return false;
 const q=await c.query("INSERT INTO beta_game_requests(id,event_id,user_id,kind) SELECT $1,$2,$3,$4 WHERE "+noBlock('$3','$5')+" ON CONFLICT(event_id,user_id,kind) DO UPDATE SET id=excluded.id,status='pending',created_at=now() WHERE (beta_game_requests.status<>'pending' AND beta_game_requests.created_at<now()-interval '1 minute') OR beta_game_requests.created_at<now()-interval '24 hours' RETURNING id",[crypto.randomUUID(),id,uid,kind,host]);
 return !!q.rowCount;
}
async function dismiss(c,id,requestId){if(!valid(requestId))return;await c.query("UPDATE beta_game_requests SET status='dismissed',created_at=now() WHERE event_id=$1 AND id=$2 AND status='pending'",[id,requestId])}
async function resolve(c,id){await c.query("UPDATE beta_game_requests SET status='resolved',created_at=now() WHERE event_id=$1 AND status='pending'",[id])}
async function requestInfo(c,id,uid,host){
 const q=await c.query("SELECT r.id,r.kind,r.user_id,COALESCE(NULLIF(u.display_name,''),u.alias) AS name FROM beta_game_requests r JOIN beta_users u ON u.id=r.user_id JOIN beta_members m ON m.event_id=r.event_id AND m.user_id=r.user_id WHERE r.event_id=$1 AND r.status='pending' AND r.created_at>now()-interval '24 hours' AND u.suspended_at IS NULL AND (u.username IS NOT NULL OR u.expires>now()) AND ($3::boolean OR r.user_id=$2) AND "+noBlock('$2','r.user_id')+" ORDER BY r.created_at LIMIT 30",[id,uid,host]);return q.rows
}
async function notify(c,id,uid,s,kind){
 await c.query("INSERT INTO beta_game_notices(event_id,user_id,actor_id,kind,game_kind,game_key) SELECT $1,m.user_id,$2,$3,$4,$5 FROM beta_members m JOIN beta_users u ON u.id=m.user_id WHERE m.event_id=$1 AND m.user_id<>$2 AND ($6::text[] IS NULL OR m.user_id=ANY($6::text[])) AND u.account_deleted_at IS NULL AND u.suspended_at IS NULL AND (u.username IS NOT NULL OR u.expires>now()) AND "+noBlock('m.user_id','$2')+" ON CONFLICT DO NOTHING",[id,uid,kind,s.kind,key(s),kind==='game_invite'?(s.mode==='invite'?s.invited:null):s.players]);
}
async function award(c,id,s){if(s.phase!=='finished')return;for(const uid of s.players)await c.query("INSERT INTO beta_game_points(event_id,game_key,user_id,kind,points) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",[id,key(s),uid,s.kind,score(s,uid)])}
async function clear(c,id){for(const table of ['beta_game_notices','beta_game_requests','beta_game_points'])await c.query('DELETE FROM '+table+' WHERE event_id=$1',[id])}
const gameNoticeSQL="SELECT * FROM (SELECT n.id::text AS notice_key,n.event_id,e.title,n.kind,n.game_kind,1 AS count,n.created_at,COALESCE(NULLIF(actor.display_name,''),actor.alias) AS requester FROM beta_game_notices n JOIN beta_users actor ON actor.id=n.actor_id JOIN beta_events e ON e.id=n.event_id JOIN beta_members m ON m.event_id=e.id AND m.user_id=n.user_id JOIN beta_games g ON g.event_id=e.id WHERE n.user_id=$1 AND n.game_kind='chess' AND n.read_at IS NULL AND e.deleted_at IS NULL AND n.created_at>now()-interval '24 hours' AND COALESCE((g.state->>'started')::bigint,(g.state->>'created')::bigint) > extract(epoch FROM now()-interval '24 hours')*1000 AND n.game_key=COALESCE(g.state->>'id',g.state->>'created') AND g.state->>'phase'<>'cancelled' AND (n.kind='game_finished' OR g.state->>'phase'<>'finished') AND (g.state->>'phase'<>'lobby' OR (g.state->>'created')::bigint > extract(epoch FROM now()-interval '10 minutes')*1000) AND (n.kind<>'game_invite' OR g.state->>'phase'='lobby' AND NOT (COALESCE(g.state->'declined','[]'::jsonb) ? $1)) AND "+noBlock('$1','n.actor_id')+") q ORDER BY created_at DESC LIMIT 50";
function register(app,pool,auth,member){
 app.get('/api/game-notifications',auth,async(req,res)=>{
  const uid=req.user.id;
  const q=await pool.query(gameNoticeSQL,[uid]);res.json(q.rows)
 });
 app.post('/api/game-notifications/read',auth,async(req,res)=>{const id=req.body?.id;if(typeof id!=='string'||!/^\d{1,18}$/.test(id))return res.status(400).json({error:'Invalid notification'});await pool.query('UPDATE beta_game_notices SET read_at=now() WHERE id=$1 AND user_id=$2',[id,req.user.id]);res.json({ok:true})});
 app.get('/api/events/:id/scoreboard',auth,member,async(req,res)=>{
  const id=req.params.id,uid=req.user.id;
  const q=await pool.query("SELECT u.id,COALESCE(NULLIF(u.display_name,''),u.alias) AS alias,u.avatar,(u.photo_jpeg IS NOT NULL) AS has_photo,COALESCE(sum(p.points),0)::int AS points,count(p.game_key)::int AS games FROM beta_members m JOIN beta_users u ON u.id=m.user_id LEFT JOIN beta_game_points p ON p.event_id=m.event_id AND p.user_id=u.id WHERE m.event_id=$1 AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND (u.username IS NOT NULL OR u.expires>now()) AND "+noBlock('$2','u.id')+" GROUP BY u.id ORDER BY points DESC,games DESC,u.id",[id,uid]);
  const total=(await pool.query("SELECT COALESCE(sum(points),0)::int AS points,count(DISTINCT game_key)::int AS games FROM beta_game_points WHERE event_id=$1",[id])).rows[0];
  const recent=(await pool.query("SELECT kind,game_key,sum(points)::int AS points,max(created_at) AS created_at FROM beta_game_points WHERE event_id=$1 GROUP BY game_key,kind ORDER BY max(created_at) DESC LIMIT 10",[id])).rows;
  res.json({members:q.rows,total,recent})
 });
}
module.exports={migrate,register,gameNoticeSQL,key,score,request,dismiss,resolve,requestInfo,notify,award,clear};
