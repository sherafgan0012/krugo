'use strict';
// A1: permanent, opt-in domain. No game mutations are exposed at this milestone.
const DEFAULTS=Object.freeze({
 treasury:Object.freeze({gold:200,food:200,wood:200,stone:150}),
 dailyActions:3,gatherAmount:10,professionBonus:5,constructionSlots:9,constructionMinutes:10,
 concurrentConstruction:1,maxCitizens:50,votingHours:24,electionHours:48,governorTermDays:14,worldTerritories:144,
 resourceCap:5000,catchUpDays:7,actionXpCap:50,leaveCooldownHours:24
});
const LEVELS=Object.freeze([0,100,300,750,1500,3000]);
const EMBLEMS=Object.freeze(['oak','sun','mountain','wave','star','tower']);
function levelForXp(xp){
 if(!Number.isSafeInteger(xp)||xp<0)throw new RangeError('Invalid XP');
 return LEVELS.reduce((level,threshold,i)=>xp>=threshold?i+1:level,1);
}
function utcDay(time){
 const date=new Date(time);
 if(!Number.isFinite(date.getTime()))throw new RangeError('Invalid time');
 return date.toISOString().slice(0,10);
}
function pilotConfig(env=process.env){
 const enabled=env.ROOMVERSE_ENABLED==='true';
 const ids=new Set(String(env.ROOMVERSE_PILOT_USER_IDS||'').split(',').map(s=>s.trim()).filter(s=>/^[a-zA-Z0-9-]{1,70}$/.test(s)));
 return {enabled,ids};
}
function allowed(user,config){
 return config.enabled&&user?.persistent===true&&typeof user.id==='string'&&config.ids.has(user.id);
}
const SCHEMA=`
CREATE TABLE IF NOT EXISTS rv_kingdoms (
 id uuid PRIMARY KEY,
 slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,80}$'),
 name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 40),
 description text NOT NULL DEFAULT '' CHECK (char_length(description)<=160),
 visibility text NOT NULL CHECK (visibility IN ('public','invite')),
 language text NOT NULL CHECK (language IN ('ru','en','any')),
 emblem text NOT NULL CHECK (emblem IN ('oak','sun','mountain','wave','star','tower')),
 founder_id text NOT NULL REFERENCES beta_users(id),
 governor_id text REFERENCES beta_users(id),
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
 xp integer NOT NULL DEFAULT 0 CHECK (xp>=0),
 level smallint NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 6),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 version integer NOT NULL DEFAULT 0 CHECK (version>=0)
);
CREATE INDEX IF NOT EXISTS rv_kingdoms_discovery_idx ON rv_kingdoms (created_at DESC,id) WHERE status='active' AND visibility='public';
CREATE TABLE IF NOT EXISTS rv_members (
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 user_id text NOT NULL REFERENCES beta_users(id),
 status text NOT NULL CHECK (status IN ('citizen','applicant','departed','suspended')),
 profession text CHECK (profession IN ('farmer','miner','woodcutter','merchant')),
 joined_at timestamptz,
 departed_at timestamptz,
 reputation integer NOT NULL DEFAULT 0 CHECK (reputation>=0),
 role text NOT NULL DEFAULT 'citizen' CHECK (role IN ('governor','citizen')),
 PRIMARY KEY (kingdom_id,user_id),
 CHECK (status <> 'citizen' OR joined_at IS NOT NULL),
 CHECK (status <> 'departed' OR departed_at IS NOT NULL),
 CHECK (role <> 'governor' OR status='citizen')
);
CREATE UNIQUE INDEX IF NOT EXISTS rv_members_one_citizenship ON rv_members(user_id) WHERE status='citizen';
CREATE INDEX IF NOT EXISTS rv_members_user_idx ON rv_members(user_id,status);
CREATE INDEX IF NOT EXISTS rv_members_kingdom_idx ON rv_members(kingdom_id,status);
CREATE TABLE IF NOT EXISTS rv_room_links (
 event_id text PRIMARY KEY REFERENCES beta_events(id) ON DELETE CASCADE,
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rv_room_links_kingdom_idx ON rv_room_links(kingdom_id);
CREATE TABLE IF NOT EXISTS rv_resources (
 kingdom_id uuid PRIMARY KEY REFERENCES rv_kingdoms(id),
 gold integer NOT NULL DEFAULT 0 CHECK (gold BETWEEN 0 AND 5000),
 food integer NOT NULL DEFAULT 0 CHECK (food BETWEEN 0 AND 5000),
 wood integer NOT NULL DEFAULT 0 CHECK (wood BETWEEN 0 AND 5000),
 stone integer NOT NULL DEFAULT 0 CHECK (stone BETWEEN 0 AND 5000),
 last_settled_at timestamptz NOT NULL DEFAULT now(),
 production_day date NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
 version integer NOT NULL DEFAULT 0 CHECK (version>=0)
);
CREATE TABLE IF NOT EXISTS rv_ledger (
 id uuid PRIMARY KEY,
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 resource text NOT NULL CHECK (resource IN ('gold','food','wood','stone')),
 delta integer NOT NULL CHECK (delta<>0),
 reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 80),
 operation_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (kingdom_id,resource,operation_id)
);
CREATE INDEX IF NOT EXISTS rv_ledger_history_idx ON rv_ledger(kingdom_id,created_at DESC,id);
CREATE TABLE IF NOT EXISTS rv_creation_requests (
 user_id text NOT NULL REFERENCES beta_users(id),
 nonce uuid NOT NULL,
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 request_hash text NOT NULL CHECK (request_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,nonce)
);
CREATE TABLE IF NOT EXISTS rv_audit (
 id bigserial PRIMARY KEY,
 actor_id text REFERENCES beta_users(id),
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 action text NOT NULL CHECK (char_length(action) BETWEEN 1 AND 80),
 target text,
 reason text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rv_audit_kingdom_idx ON rv_audit(kingdom_id,created_at DESC,id);
`;
async function migrate(pool){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock(735105)');
  await c.query(SCHEMA);
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e}
 finally{c.release()}
}
function register(app,pool,auth,config=pilotConfig()){
 app.get('/api/roomverse/config',auth,(req,res)=>{
  res.json({enabled:allowed(req.user,config)});
 });
}
module.exports={DEFAULTS,LEVELS,EMBLEMS,levelForXp,utcDay,pilotConfig,allowed,migrate,register};
