'use strict';
const launch='2026-12-11T00:00:00Z',end='2027-01-10T00:00:00Z';
async function migrate(pool){
 await pool.query("ALTER TABLE beta_events ADD COLUMN IF NOT EXISTS created_at timestamptz; ALTER TABLE beta_events ADD COLUMN IF NOT EXISTS badge_level int NOT NULL DEFAULT 0; ALTER TABLE beta_events ADD COLUMN IF NOT EXISTS og_circle boolean NOT NULL DEFAULT false");
 await pool.query("UPDATE beta_events e SET created_at=COALESCE((SELECT min(m.joined_at) FROM beta_members m WHERE m.event_id=e.id),now()) WHERE created_at IS NULL");
 await pool.query("ALTER TABLE beta_events ALTER COLUMN created_at SET DEFAULT now(); ALTER TABLE beta_events ALTER COLUMN created_at SET NOT NULL; CREATE INDEX IF NOT EXISTS beta_messages_badge_idx ON beta_messages(event_id,sent_at,user_id) WHERE kind='chat'");
 await pool.query("UPDATE beta_events SET og_circle=true WHERE id='krugo-the-loop' AND host='nova-admin-host' AND NOT og_circle");
}
async function status(pool,ids){
 if(!ids.length)return new Map();
 const q=await pool.query(`
 WITH eligible AS (
  SELECT m.event_id,m.user_id FROM beta_members m JOIN beta_users u ON u.id=m.user_id
  WHERE m.event_id=ANY($1::text[]) AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND (u.username IS NOT NULL OR u.expires>now())
 ), members AS (
  SELECT event_id,count(*)::int AS n FROM eligible GROUP BY event_id
 ), activity AS (
  SELECT m.event_id,count(DISTINCT (m.sent_at AT TIME ZONE 'Europe/Moscow')::date)::int AS active_days,count(DISTINCT m.user_id)::int AS authors
  FROM beta_messages m JOIN eligible p ON p.event_id=m.event_id AND p.user_id=m.user_id JOIN beta_events e ON e.id=m.event_id
  WHERE m.kind='chat' AND m.sent_at>=e.created_at AND m.sent_at<=now() AND e.deleted_at IS NULL GROUP BY m.event_id
 ), metrics AS (
  SELECT e.id,e.created_at,e.badge_level,e.og_circle,
   greatest(0,floor(extract(epoch FROM (now()-e.created_at))/86400))::int AS age_days,
   coalesce(a.active_days,0) AS active_days,coalesce(a.authors,0) AS authors,coalesce(m.n,0) AS eligible_members,
   (e.completed_at IS NULL AND e.deleted_at IS NULL AND (e.meeting_at IS NULL OR (e.meeting_at AT TIME ZONE 'Europe/Moscow')::date >= (now() AT TIME ZONE 'Europe/Moscow')::date)) AS open
  FROM beta_events e LEFT JOIN members m ON m.event_id=e.id LEFT JOIN activity a ON a.event_id=e.id
  WHERE e.id=ANY($1::text[]) AND e.deleted_at IS NULL
 ), earned AS (
  SELECT *,CASE WHEN NOT open OR eligible_members<2 OR authors<2 THEN 0
    WHEN age_days>=90 AND active_days>=18 THEN 5 WHEN age_days>=60 AND active_days>=12 THEN 4
    WHEN age_days>=30 AND active_days>=7 THEN 3 WHEN age_days>=20 AND active_days>=5 THEN 2
    WHEN age_days>=10 AND active_days>=3 THEN 1 ELSE 0 END AS new_level FROM metrics
 ), updated AS (
  UPDATE beta_events e SET badge_level=greatest(e.badge_level,x.new_level),
    og_circle=e.og_circle OR (x.created_at >= $2::timestamptz AND x.created_at < $3::timestamptz AND x.new_level>=1)
  FROM earned x WHERE e.id=x.id AND (e.badge_level<x.new_level OR (NOT e.og_circle AND x.created_at >= $2::timestamptz AND x.created_at < $3::timestamptz AND x.new_level>=1))
  RETURNING e.id,e.badge_level,e.og_circle
 )
 SELECT x.id,x.age_days,x.active_days,x.authors,x.eligible_members,x.open,coalesce(u.badge_level,x.badge_level) AS badge_level,coalesce(u.og_circle,x.og_circle) AS og_circle
 FROM earned x LEFT JOIN updated u ON u.id=x.id
 `,[ids,launch,end]);
 return new Map(q.rows.map(r=>[r.id,r]));
}
module.exports={migrate,status};
