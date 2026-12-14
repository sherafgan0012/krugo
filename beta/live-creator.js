'use strict';
// Private, non-financial creator analytics. No earnings, payments, paid tiers or transfers.
const noBlock=(a,b)=>"NOT EXISTS(SELECT 1 FROM beta_blocks b WHERE (b.user_id="+a+" AND b.target_id="+b+") OR (b.target_id="+a+" AND b.user_id="+b+"))";
function register(app,pool,auth){
 app.get('/api/live/creator',auth,async(req,res)=>{
  if(!req.user.persistent)return res.status(403).json({error:'Registered beta account required'});
  const uid=req.user.id,days=req.query.days==='7'?7:30;
  const [f,rooms]=await Promise.all([
   pool.query("SELECT count(*)::int AS followers,count(*) FILTER(WHERE f.created_at>=now()-$2::int*interval '1 day')::int AS recent_followers FROM beta_live_follows f JOIN beta_users u ON u.id=f.follower_id WHERE f.host_id=$1 AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id'),[uid,days]),
   pool.query("SELECT e.id,e.title,e.live_topic AS topic,e.created_at,e.live_ends_at,e.live_ended_at,(e.live_ended_at IS NULL AND e.live_ends_at>now()) AS active,(SELECT count(*)::int FROM beta_members m JOIN beta_users u ON u.id=m.user_id WHERE m.event_id=e.id AND m.user_id<>$1 AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id')+") AS members,(SELECT count(*)::int FROM beta_live_gifts g JOIN beta_users u ON u.id=g.sender_id WHERE g.event_id=e.id AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id')+") AS gifts,(SELECT count(*)::int FROM beta_live_reactions r JOIN beta_users u ON u.id=r.user_id WHERE r.event_id=e.id AND r.user_id<>$1 AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id')+") AS reactions,(SELECT count(*)::int FROM beta_join_history j JOIN beta_users u ON u.id=j.user_id WHERE j.event_id=e.id AND j.user_id<>$1 AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id')+") AS joined_accounts,(SELECT count(*)::int FROM beta_messages m JOIN beta_users u ON u.id=m.user_id WHERE m.event_id=e.id AND m.user_id<>$1 AND m.kind='chat' AND m.sent_at>=e.created_at AND m.sent_at<=LEAST(e.live_ends_at,COALESCE(e.live_ended_at,e.live_ends_at),now()) AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id')+") AS chat_messages FROM beta_events e WHERE e.host=$1 AND e.live_topic IS NOT NULL AND e.deleted_at IS NULL AND e.created_at>=now()-$2::int*interval '1 day' ORDER BY e.created_at DESC,e.id LIMIT 100",[uid,days])
  ]);
  const totals=rooms.rows.reduce((t,r)=>({sessions:t.sessions+1,members:t.members+r.members,gifts:t.gifts+r.gifts,reactions:t.reactions+r.reactions}),{sessions:0,members:0,gifts:0,reactions:0});
  const distinct=await pool.query("SELECT count(DISTINCT j.user_id)::int AS accounts FROM beta_join_history j JOIN beta_users u ON u.id=j.user_id WHERE j.event_id=ANY($2::text[]) AND j.user_id<>$1 AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id'),[uid,rooms.rows.map(r=>r.id)]);
  const analytics={unique_joined_accounts:distinct.rows[0].accounts,recent_followers:f.rows[0].recent_followers,chat_messages:rooms.rows.reduce((n,r)=>n+r.chat_messages,0),joined_accounts:rooms.rows.reduce((n,r)=>n+r.joined_accounts,0),topics:['social','games','quiz','language'].map(topic=>({topic,sessions:rooms.rows.filter(r=>r.topic===topic).length,joined_accounts:rooms.rows.filter(r=>r.topic===topic).reduce((n,r)=>n+r.joined_accounts,0)}))};
  res.json({followers:f.rows[0].followers,totals,analytics,rooms:rooms.rows.slice(0,20),windowDays:days,mode:'non_cash_beta'})
 })
}
module.exports={register};
