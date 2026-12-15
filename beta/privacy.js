'use strict';
const crypto=require('node:crypto');
const {username,validPassword,passwordHash,verifyPassword}=require('./accounts');
const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
const validCode=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v.trim());
async function migrate(pool){await pool.query("ALTER TABLE beta_users ADD COLUMN IF NOT EXISTS recovery_hash text; ALTER TABLE beta_users ADD COLUMN IF NOT EXISTS account_deleted_at timestamptz")}
function register(app,pool,auth){
 const attempts=new Map();let concurrent=0;
 function limit(key){const now=Date.now();for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);if(attempts.size>=1000&&!attempts.has(key))return false;let a=attempts.get(key)||{n:0,until:now+15*60000};if(a.n>=5)return false;a.n++;attempts.set(key,a);return true}
 const guarded=fn=>async(req,res)=>{if(concurrent>=2)return res.status(429).json({error:'Please retry shortly'});concurrent++;try{await fn(req,res)}finally{concurrent--}};
 const fake='0'.repeat(32)+':'+ '0'.repeat(128);
 async function reauthenticate(req,res){if(!limit('account:'+req.user.id)){res.status(429).json({error:'Try again later'});return null}const q=await pool.query('SELECT password_hash FROM beta_users WHERE id=$1 AND username IS NOT NULL AND suspended_at IS NULL AND account_deleted_at IS NULL',[req.user.id]);const pw=q.rows[0]?.password_hash;if(!await verifyPassword(req.body?.password,pw||fake)||!pw){res.status(403).json({error:'Current password is incorrect'});return null}return pw}
 app.post('/api/account/recovery-code',auth,guarded(async(req,res)=>{const pw=await reauthenticate(req,res);if(!pw)return;const code=crypto.randomBytes(32).toString('hex');const q=await pool.query('UPDATE beta_users SET recovery_hash=$1 WHERE id=$2 AND password_hash=$3 AND suspended_at IS NULL AND account_deleted_at IS NULL RETURNING id',[hash(code),req.user.id,pw]);if(!q.rowCount)return res.status(409).json({error:'Account changed; sign in again'});res.json({code})}));
 app.post('/api/account/recover',guarded(async(req,res)=>{const name=username(req.body?.username),code=req.body?.code,pass=req.body?.password;if(!name||!validCode(code)||!validPassword(pass))return res.status(400).json({error:'Enter your username, recovery code and a new password of 12–128 characters'});if(!limit('recover:'+name))return res.status(429).json({error:'Try again later'});const pw=await passwordHash(pass),t=crypto.randomBytes(32).toString('hex');const q=await pool.query("UPDATE beta_users SET password_hash=$1,recovery_hash=NULL,token_hash=$2,expires=now()+interval '30 days' WHERE username=$3 AND recovery_hash=$4 AND suspended_at IS NULL AND account_deleted_at IS NULL RETURNING id,alias",[pw,hash(t),name,hash(code.trim().toLowerCase())]);if(!q.rowCount)return res.status(401).json({error:'Invalid recovery details or unavailable account'});res.cookie('krugo_beta',t,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',maxAge:30*86400000,path:'/'}).json({id:q.rows[0].id,alias:q.rows[0].alias,persistent:true})}));
 app.get('/api/account/privacy-status',auth,async(req,res)=>{const q=await pool.query('SELECT username IS NOT NULL AS persistent,recovery_hash IS NOT NULL AS recovery_ready FROM beta_users WHERE id=$1',[req.user.id]);res.json(q.rows[0])});
 app.get('/api/account/export',auth,async(req,res)=>{if(!limit('export:'+req.user.id))return res.status(429).json({error:'Try again later'});const id=req.user.id,c=await pool.connect();try{await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');const queries={
 vk_identity:'SELECT linked_at FROM beta_vk_links WHERE user_id=$1',
 yandex_identity:'SELECT linked_at FROM beta_yandex_links WHERE user_id=$1',
 telegram_identity:'SELECT linked_at FROM beta_telegram_links WHERE user_id=$1',
 pilot_feedback:'SELECT rating,category,comment,updated_at FROM beta_pilot_feedback WHERE user_id=$1',
 kru_rating:'SELECT rating,games,wins,draws,losses,updated_at FROM beta_kru_rating WHERE user_id=$1',
 kru_rating_results:'SELECT game_key,before_rating,after_rating,outcome,created_at FROM beta_kru_rating_results WHERE user_id=$1',
 game_points:'SELECT event_id,game_key,kind,points,created_at FROM beta_game_points WHERE user_id=$1',
 game_requests:'SELECT event_id,kind,status,created_at FROM beta_game_requests WHERE user_id=$1',
 games:"SELECT event_id,state->>'kind' AS kind,state->>'phase' AS phase,state->>'created' AS created,state->>'started' AS started FROM beta_games WHERE (state->'players') ? $1",
 profile:'SELECT id,alias,username,display_name,profile_city,bio,avatar,interests,profile_language,chat_presence,encode(photo_jpeg ,\'base64\') AS photo_jpeg_base64 FROM beta_users WHERE id=$1',
 hosted:'SELECT id,title,city,category,capacity,meeting_at,location,area,language,description,join_mode,completed_at,deleted_at,live_topic,live_ends_at,live_ended_at,encode(cover_jpeg ,\'base64\') AS cover_jpeg_base64 FROM beta_events WHERE host=$1',
 memberships:'SELECT event_id,joined_at FROM beta_members WHERE user_id=$1',
 activity_history:'SELECT event_id FROM beta_join_history WHERE user_id=$1',
 join_requests:'SELECT event_id,status,updated_at FROM beta_join_requests WHERE user_id=$1',
 saved:'SELECT event_id FROM beta_saved WHERE user_id=$1',
 attendance:'SELECT event_id,self_confirmed,host_confirmed FROM beta_attendance WHERE user_id=$1',
 group_messages:'SELECT event_id,body,sent_at,kind FROM beta_messages WHERE user_id=$1',
 direct_messages_sent:'SELECT recipient,body,sent_at,synthetic_audio_seconds FROM beta_direct_messages WHERE sender=$1',
 connections:'SELECT CASE WHEN low_id=$1 THEN high_id ELSE low_id END AS connection_id,status,updated_at FROM beta_connections WHERE low_id=$1 OR high_id=$1',
 feedback:'SELECT event_id,tone,comment,created_at,hidden,author_id=$1 AS written_by_me FROM beta_feedback WHERE author_id=$1 OR target_id=$1',
 polls:'SELECT id,event_id,question,kind,options,created_at FROM beta_polls WHERE creator=$1',
 votes:'SELECT poll_id,option_idx FROM beta_votes WHERE user_id=$1',
 reactions:'SELECT message_id,emoji FROM beta_reactions WHERE user_id=$1',
 reports_submitted:'SELECT event_id,target_id,reason,created_at FROM beta_reports WHERE reporter=$1',
 profile_reports_submitted:'SELECT target_id,reason,created_at FROM beta_profile_reports WHERE reporter=$1',
 invitations:'SELECT event_id,status,created_at,sender=$1 AS sent_by_me FROM beta_invitations WHERE sender=$1 OR recipient=$1',
 creator_invitation:'SELECT created_at FROM beta_creator_invites WHERE host_id=$1',
 club_polls:'SELECT id,club_id,question,choices,created_at,closes_at FROM beta_club_polls WHERE creator=$1',
 club_votes:'SELECT poll_id,choice FROM beta_club_votes WHERE user_id=$1',
 club_memberships:'SELECT club_id,joined_at,last_read_post FROM beta_club_members WHERE user_id=$1',
 club_posts:'SELECT id,club_id,body,created_at FROM beta_club_posts WHERE user_id=$1',
 referral_link:'SELECT created_at FROM beta_referral_links WHERE user_id=$1',
 referral_attribution:'SELECT inviter_id,created_at FROM beta_referrals WHERE invitee_id=$1',
 referral_total:'SELECT count(*)::int AS accepted FROM beta_referrals WHERE inviter_id=$1',
 live_reminders:'SELECT schedule_id,created_at,seen_at FROM beta_live_reminders WHERE user_id=$1',
 live_schedule:"SELECT id,title,topic,duration,capacity,language,starts_at,created_at,encode(cover_jpeg,'base64') AS cover_jpeg_base64 FROM beta_live_schedule WHERE host=$1",
 live_wallet:'SELECT balance,claimed_day,streak_enabled,streak_days,streak_best FROM beta_live_wallet WHERE user_id=$1',
 live_gifts:'SELECT event_id,kind,created_at FROM beta_live_gifts WHERE sender_id=$1',
 live_raids:'SELECT r.source_id,r.target_id,r.created_at FROM beta_live_raids r JOIN beta_events e ON e.id=r.source_id WHERE e.host=$1',
 live_follows:'SELECT host_id,created_at FROM beta_live_follows WHERE follower_id=$1',
 live_reactions:'SELECT event_id,emoji,created_at FROM beta_live_reactions WHERE user_id=$1',
 live_seen:'SELECT event_id,seen_at FROM beta_live_seen WHERE user_id=$1',
 roomverse_memberships:'SELECT kingdom_id,status,role,profession,joined_at,departed_at,reputation FROM rv_members WHERE user_id=$1',
 roomverse_applications:'SELECT id,kingdom_id,status,created_at,decided_at FROM rv_applications WHERE user_id=$1',
 roomverse_invitations:'SELECT id,kingdom_id,status,created_at,decided_at,inviter_id=$1 AS sent_by_me FROM rv_invitations WHERE user_id=$1 OR inviter_id=$1',
 roomverse_profession:'SELECT profession,changed_at FROM rv_professions WHERE user_id=$1',
 roomverse_actions:'SELECT id,kingdom_id,day_utc,action_type,resource,amount,xp,created_at FROM rv_actions WHERE user_id=$1 ORDER BY created_at,id',
 roomverse_construction:'SELECT id,kingdom_id,slot,kind,status,build_started_at,ready_at,completed_at FROM rv_buildings WHERE builder_id=$1 ORDER BY build_started_at,id',
 roomverse_foundations:'SELECT id,name,description,visibility,language,emblem,created_at FROM rv_kingdoms WHERE founder_id=$1',
 blocked:'SELECT target_id FROM beta_blocks WHERE user_id=$1'
 };let data={exported_at:new Date().toISOString(),scope:'Own account data and selected relationship records. No passwords, session secrets, recovery codes, other users’ private messages or restricted moderation records.'};for(const [k,sql] of Object.entries(queries))data[k]=(await c.query(sql,[id])).rows;await c.query('COMMIT');res.json(data)}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}});
 app.post('/api/account/delete',auth,guarded(async(req,res)=>{if(req.body?.confirm!=='DELETE')return res.status(400).json({error:'Explicit deletion confirmation required'});const pw=await reauthenticate(req,res);if(!pw)return;const id=req.user.id,c=await pool.connect();try{await c.query('BEGIN');const q=await c.query('SELECT id FROM beta_users WHERE id=$1 AND password_hash=$2 AND suspended_at IS NULL AND account_deleted_at IS NULL FOR UPDATE',[id,pw]);if(!q.rowCount){await c.query('ROLLBACK');return res.status(409).json({error:'Account changed; sign in again'})}
 // Preserve shared civilizations while ending the deleted account's citizenship.
 await require('./roomverse').accountDeleted(c,id);
 // Keep a minimal non-login tombstone for foreign keys and restricted safety records.
 await c.query("INSERT INTO beta_event_notices(event_id,user_id,kind,notice_key) SELECT e.id,m.user_id,'cancelled','cancelled' FROM beta_events e JOIN beta_members m ON m.event_id=e.id WHERE e.host=$1 AND e.deleted_at IS NULL AND e.completed_at IS NULL AND m.user_id<>$1 ON CONFLICT DO NOTHING",[id]);
 await c.query('DELETE FROM beta_vk_flows WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_vk_links WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_yandex_flows WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_yandex_links WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_telegram_flows WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_telegram_links WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_pilot_feedback WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_kru_rating_results WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_kru_rating WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_game_points WHERE user_id=$1 OR event_id IN (SELECT id FROM beta_events WHERE host=$1)',[id]);
 await c.query('DELETE FROM beta_game_requests WHERE user_id=$1 OR event_id IN (SELECT id FROM beta_events WHERE host=$1)',[id]);
 await c.query('DELETE FROM beta_game_notices WHERE user_id=$1 OR actor_id=$1 OR event_id IN (SELECT id FROM beta_events WHERE host=$1)',[id]);
 await c.query("DELETE FROM beta_games WHERE (state->'players') ? $1 OR event_id IN (SELECT id FROM beta_events WHERE host=$1)",[id]);
 await c.query("UPDATE beta_events SET deleted_at=COALESCE(deleted_at,now()),title='Deleted activity',description='',location='',area='',cover_jpeg=NULL WHERE host=$1",[id]);
 await c.query("UPDATE beta_join_requests SET status='cancelled',seen=true,updated_at=now() WHERE event_id IN(SELECT id FROM beta_events WHERE host=$1) AND status='pending'",[id]);
 await c.query('DELETE FROM beta_saved WHERE user_id=$1 OR event_id IN(SELECT id FROM beta_events WHERE host=$1)',[id]);
 await require('./chat-actions').clearAccount(c,id);
 await c.query('DELETE FROM beta_reactions WHERE user_id=$1 OR message_id IN(SELECT id FROM beta_messages WHERE user_id=$1)',[id]);
 await c.query('DELETE FROM beta_messages WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_direct_messages WHERE sender=$1 OR recipient=$1',[id]);
 await c.query('DELETE FROM beta_votes WHERE user_id=$1 OR poll_id IN(SELECT id FROM beta_polls WHERE creator=$1)',[id]);
 await c.query('DELETE FROM beta_polls WHERE creator=$1',[id]);
 await c.query('DELETE FROM beta_connections WHERE low_id=$1 OR high_id=$1',[id]);
 await c.query('DELETE FROM beta_creator_invites WHERE host_id=$1',[id]);
 await c.query('DELETE FROM beta_club_votes WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_club_polls WHERE creator=$1',[id]);
 await c.query('DELETE FROM beta_club_posts WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_club_members WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_referral_links WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_referrals WHERE invitee_id=$1 OR inviter_id=$1',[id]);
 await c.query('DELETE FROM beta_live_reminders WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_live_schedule WHERE host=$1',[id]);
 await c.query('DELETE FROM beta_live_wallet WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_live_gifts WHERE sender_id=$1 OR event_id IN (SELECT id FROM beta_events WHERE host=$1)',[id]);
 await c.query('DELETE FROM beta_live_raids WHERE source_id IN (SELECT id FROM beta_events WHERE host=$1) OR target_id IN (SELECT id FROM beta_events WHERE host=$1)',[id]);
 await c.query('DELETE FROM beta_live_follows WHERE follower_id=$1 OR host_id=$1',[id]);
 await c.query('DELETE FROM beta_live_reactions WHERE user_id=$1 OR event_id IN (SELECT id FROM beta_events WHERE host=$1)',[id]);
 await c.query('DELETE FROM beta_live_seen WHERE user_id=$1 OR event_id IN (SELECT id FROM beta_events WHERE host=$1)',[id]);
 await c.query('DELETE FROM beta_blocks WHERE user_id=$1 OR target_id=$1',[id]);
 await c.query('DELETE FROM beta_invitations WHERE sender=$1 OR recipient=$1',[id]);
 await c.query('DELETE FROM beta_join_requests WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_attendance WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_join_history WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_members WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_event_notices WHERE user_id=$1',[id]);
 await c.query('DELETE FROM beta_feedback WHERE (author_id=$1 OR target_id=$1) AND reported_at IS NULL',[id]);
 await c.query('UPDATE beta_feedback SET hidden=true WHERE author_id=$1 OR target_id=$1',[id]);
 await c.query("UPDATE beta_users SET username=NULL,password_hash=NULL,recovery_hash=NULL,token_hash=$2,alias='Deleted member',display_name='',bio='',interests='[]'::jsonb,profile_city='Saint Petersburg',profile_language='any',avatar='purple',photo_jpeg=NULL,chat_presence=false,expires=now(),suspended_at=COALESCE(suspended_at,now()),account_deleted_at=now() WHERE id=$1",[id,hash(crypto.randomBytes(32))]);
 await c.query('COMMIT');res.clearCookie('krugo_beta',{path:'/'}).json({ok:true});
 }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}));
}
module.exports={migrate,register,validCode};
