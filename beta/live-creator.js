'use strict';
// Private, non-financial creator analytics. No earnings, payments, paid tiers or transfers.
const noBlock=(a,b)=>"NOT EXISTS(SELECT 1 FROM beta_blocks b WHERE (b.user_id="+a+" AND b.target_id="+b+") OR (b.target_id="+a+" AND b.user_id="+b+"))";
function register(app,pool,auth){
 app.get('/api/live/creator',auth,async(req,res)=>{
  if(!req.user.persistent)return res.status(403).json({error:'Registered beta account required'});
  const uid=req.user.id;
  const [f,rooms]=await Promise.all([
   pool.query("SELECT count(*)::int AS followers FROM beta_live_follows f JOIN beta_users u ON u.id=f.follower_id WHERE f.host_id=$1 AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id'),[uid]),
   pool.query("SELECT e.id,e.title,e.created_at,e.live_ends_at,e.live_ended_at,(e.live_ended_at IS NULL AND e.live_ends_at>now()) AS active,(SELECT count(*)::int FROM beta_members m JOIN beta_users u ON u.id=m.user_id WHERE m.event_id=e.id AND m.user_id<>$1 AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id')+") AS members,(SELECT count(*)::int FROM beta_live_gifts g JOIN beta_users u ON u.id=g.sender_id WHERE g.event_id=e.id AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id')+") AS gifts,(SELECT count(*)::int FROM beta_live_reactions r JOIN beta_users u ON u.id=r.user_id WHERE r.event_id=e.id AND r.user_id<>$1 AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+noBlock('$1','u.id')+") AS reactions FROM beta_events e WHERE e.host=$1 AND e.live_topic IS NOT NULL AND e.deleted_at IS NULL AND e.created_at>=now()-interval '30 days' ORDER BY e.created_at DESC LIMIT 100",[uid])
  ]);
  const totals=rooms.rows.reduce((t,r)=>({sessions:t.sessions+1,members:t.members+r.members,gifts:t.gifts+r.gifts,reactions:t.reactions+r.reactions}),{sessions:0,members:0,gifts:0,reactions:0});
  res.json({followers:f.rows[0].followers,totals,rooms:rooms.rows.slice(0,20),windowDays:30,mode:'non_cash_beta'})
 })
}
module.exports={register};
