'use strict';
// Permanent, opt-in domain. All writes are server-authoritative.
const {randomUUID,createHash}=require('node:crypto');
const DEFAULTS=Object.freeze({
 treasury:Object.freeze({gold:200,food:200,wood:200,stone:150}),
 dailyActions:3,gatherAmount:10,professionBonus:5,constructionSlots:9,constructionMinutes:10,
 concurrentConstruction:1,maxCitizens:50,votingHours:24,electionHours:48,governorTermDays:14,worldTerritories:144,
 resourceCap:5000,catchUpDays:7,actionXpCap:50,leaveCooldownHours:24
});
const BUILDINGS=Object.freeze(Object.fromEntries(Object.entries({farm:{wood:50},sawmill:{wood:40,stone:30},quarry:{wood:60},market:{wood:100,stone:50},townhall:{wood:150,stone:100}}).map(([k,v])=>[k,Object.freeze(v)])));
const LEVELS=Object.freeze([0,100,300,750,1500,3000]);
const EMBLEMS=Object.freeze(['oak','sun','mountain','wave','star','tower']);
function levelForXp(xp){
 if(!Number.isSafeInteger(xp)||xp<0)throw new RangeError('Invalid XP');
 return LEVELS.reduce((level,threshold,i)=>xp>=threshold?i+1:level,1);
}
function utcDay(time){
 if(!(time instanceof Date)&&typeof time!=='string'&&typeof time!=='number')throw new RangeError('Invalid time');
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
// Stable local plots; this is not world-map ownership. All nine plots are buildable.
const STARTER_PLOTS_SQL="(1,'forest'),(2,'meadow'),(3,'mountain'),(4,'forest'),(5,'meadow'),(6,'meadow'),(7,'meadow'),(8,'meadow'),(9,'mountain')";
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
CREATE TABLE IF NOT EXISTS rv_plots (
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 9),
 terrain text NOT NULL CHECK (terrain IN ('forest','meadow','mountain')),
 PRIMARY KEY (kingdom_id,slot)
);
INSERT INTO rv_plots(kingdom_id,slot,terrain)
 SELECT k.id,p.slot,p.terrain FROM rv_kingdoms k CROSS JOIN (VALUES ${STARTER_PLOTS_SQL}) AS p(slot,terrain)
 ON CONFLICT (kingdom_id,slot) DO NOTHING;
CREATE TABLE IF NOT EXISTS rv_buildings (
 id uuid PRIMARY KEY,
 kingdom_id uuid NOT NULL,
 slot smallint NOT NULL,
 kind text NOT NULL CHECK (kind IN ('farm','sawmill','quarry','market','townhall')),
 status text NOT NULL DEFAULT 'building' CHECK (status IN ('building','completed')),
 builder_id text NOT NULL REFERENCES beta_users(id),
 nonce uuid NOT NULL,
 build_started_at timestamptz NOT NULL,
 ready_at timestamptz NOT NULL,
 completed_at timestamptz,
 FOREIGN KEY(kingdom_id,slot) REFERENCES rv_plots(kingdom_id,slot),
 UNIQUE(kingdom_id,slot), UNIQUE(kingdom_id,kind), UNIQUE(builder_id,nonce),
 CHECK (ready_at>=build_started_at),
 CHECK ((status='completed' AND completed_at>=ready_at AND completed_at IS NOT NULL) OR (status='building' AND completed_at IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS rv_buildings_one_queue ON rv_buildings(kingdom_id) WHERE status='building';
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
CREATE UNIQUE INDEX IF NOT EXISTS rv_members_one_governor ON rv_members(kingdom_id) WHERE status='citizen' AND role='governor';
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
CREATE TABLE IF NOT EXISTS rv_applications (
 id uuid PRIMARY KEY,
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 user_id text NOT NULL REFERENCES beta_users(id),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined','withdrawn')),
 created_at timestamptz NOT NULL DEFAULT now(),
 decided_at timestamptz,
 decided_by text REFERENCES beta_users(id),
 CHECK ((status='pending' AND decided_at IS NULL AND decided_by IS NULL) OR (status<>'pending' AND decided_at IS NOT NULL AND decided_by IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS rv_applications_pending_pair ON rv_applications(kingdom_id,user_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS rv_applications_user_idx ON rv_applications(user_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS rv_applications_queue_idx ON rv_applications(kingdom_id,status,created_at,id);
CREATE TABLE IF NOT EXISTS rv_invitations (
 id uuid PRIMARY KEY,
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 inviter_id text NOT NULL REFERENCES beta_users(id),
 user_id text NOT NULL REFERENCES beta_users(id),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','revoked')),
 created_at timestamptz NOT NULL DEFAULT now(),
 decided_at timestamptz,
 decided_by text REFERENCES beta_users(id),
 CHECK (inviter_id<>user_id),
 CHECK ((status='pending' AND decided_at IS NULL AND decided_by IS NULL) OR (status<>'pending' AND decided_at IS NOT NULL AND decided_by IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS rv_invitations_pending_pair ON rv_invitations(kingdom_id,user_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS rv_invitations_user_idx ON rv_invitations(user_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS rv_invitations_kingdom_idx ON rv_invitations(kingdom_id,status,created_at DESC);

CREATE TABLE IF NOT EXISTS rv_professions (
 user_id text PRIMARY KEY REFERENCES beta_users(id),
 profession text NOT NULL CHECK (profession IN ('farmer','miner','woodcutter','merchant')),
 changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rv_profession_requests (
 user_id text NOT NULL REFERENCES beta_users(id),
 nonce uuid NOT NULL,
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 profession text NOT NULL CHECK (profession IN ('farmer','miner','woodcutter','merchant')),
 changed_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,nonce)
);
-- Preserve any previously assigned profession; account-level cooldown cannot be reset by leaving a realm.
INSERT INTO rv_professions(user_id,profession)
 SELECT DISTINCT ON (user_id) user_id,profession FROM rv_members
 WHERE profession IS NOT NULL ORDER BY user_id,(status='citizen') DESC,joined_at DESC NULLS LAST,kingdom_id
 ON CONFLICT (user_id) DO NOTHING;
CREATE TABLE IF NOT EXISTS rv_actions (
 id uuid PRIMARY KEY,
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 user_id text NOT NULL REFERENCES beta_users(id),
 day_utc date NOT NULL,
 action_type text NOT NULL CHECK (action_type='gather'),
 resource text NOT NULL CHECK (resource IN ('gold','food','wood','stone')),
 nonce uuid NOT NULL,
 amount smallint NOT NULL CHECK (amount BETWEEN 1 AND 15),
 xp smallint NOT NULL CHECK (xp BETWEEN 0 AND 1),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,nonce)
);
CREATE INDEX IF NOT EXISTS rv_actions_daily_user ON rv_actions(user_id,day_utc);
CREATE INDEX IF NOT EXISTS rv_actions_daily_kingdom ON rv_actions(kingdom_id,day_utc);
CREATE TABLE IF NOT EXISTS rv_departure_requests (
 user_id text NOT NULL REFERENCES beta_users(id),
 nonce uuid NOT NULL,
 kingdom_id uuid NOT NULL REFERENCES rv_kingdoms(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,nonce)
);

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

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,70}$/.test(id);
function field(value,min,max){
 if(typeof value!=='string'||/[\p{Cc}\p{Cf}\p{Cs}]/u.test(value))return null;
 const text=value.normalize('NFKC').trim().replace(/\s+/gu,' ');
 return Array.from(text).length>=min&&Array.from(text).length<=max?text:null;
}
function foundingInput(body){
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['name','description','visibility','language','emblem','eventId','nonce'].includes(k)))return null;
 const name=field(body.name,3,40),description=field(body.description===undefined?'':body.description,0,160);
 if(name===null||description===null||!['public','invite'].includes(body.visibility)||!['ru','en','any'].includes(body.language)||!EMBLEMS.includes(body.emblem)||typeof body.nonce!=='string'||!UUID.test(body.nonce))return null;
 const eventId=body.eventId??null;
 if(eventId!==null&&!validId(eventId))return null;
 return {name,description,visibility:body.visibility,language:body.language,emblem:body.emblem,eventId,nonce:body.nonce.toLowerCase()};
}
function kingdomSlug(name,id){
 const base=name.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,36).replace(/-+$/,'')||'kingdom';
 return base+'-'+id.toLowerCase();
}
function problem(status,code){return Object.assign(Error(code),{status,code})}
async function ownKingdom(db,uid,id=null){
 const q=await db.query("SELECT k.id,k.slug,k.name,k.description,k.visibility,k.language,k.emblem,k.xp,k.level,k.version,m.role,COALESCE(pr.profession,m.profession) AS profession,pr.changed_at AS profession_changed_at,(pr.changed_at IS NULL OR pr.changed_at+interval '168 hours'<=now()) AS profession_can_change,m.reputation,(SELECT count(*)::int FROM rv_actions a WHERE a.user_id=$1 AND a.day_utc=(now() AT TIME ZONE 'UTC')::date) AS actions_used,(k.founder_id=$1) AS founder,r.gold,r.food,r.wood,r.stone,COALESCE((SELECT jsonb_agg(jsonb_build_object('slot',p.slot,'terrain',p.terrain) ORDER BY p.slot) FROM rv_plots p WHERE p.kingdom_id=k.id),'[]'::jsonb) AS plots,COALESCE((SELECT jsonb_agg(jsonb_build_object('id',b.id,'kind',b.kind,'slot',b.slot,'status',b.status,'build_started_at',b.build_started_at,'ready_at',b.ready_at,'completed_at',b.completed_at,'can_complete',b.status='building' AND b.ready_at<=clock_timestamp(),'progress_pct',CASE WHEN b.status='completed' OR b.ready_at<=statement_timestamp() THEN 100 ELSE GREATEST(0,LEAST(99,floor(100*extract(epoch FROM statement_timestamp()-b.build_started_at)/NULLIF(extract(epoch FROM b.ready_at-b.build_started_at),0))))::int END) ORDER BY b.slot) FROM rv_buildings b WHERE b.kingdom_id=k.id),'[]'::jsonb) AS buildings FROM rv_members m JOIN rv_kingdoms k ON k.id=m.kingdom_id JOIN rv_resources r ON r.kingdom_id=k.id LEFT JOIN rv_professions pr ON pr.user_id=m.user_id WHERE m.user_id=$1 AND m.status='citizen' AND k.status='active' AND ($2::uuid IS NULL OR k.id=$2)",[uid,id]);
 const row=q.rows[0];if(!row)return null;
 const {gold,food,wood,stone,...kingdom}=row;
 return {...kingdom,treasury:{gold,food,wood,stone},building_catalog:BUILDINGS,construction_minutes:DEFAULTS.constructionMinutes};
}
async function foundKingdom(pool,uid,input){
 const data=foundingInput(input);if(!data)throw problem(400,'invalid_kingdom');
 const {nonce,...details}=data;
 const fingerprint=createHash('sha256').update(JSON.stringify(details)).digest('hex');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const user=await c.query("SELECT id FROM beta_users WHERE id=$1 AND username IS NOT NULL AND suspended_at IS NULL AND account_deleted_at IS NULL AND expires>now() FOR UPDATE",[uid]);
  if(!user.rowCount)throw problem(403,'account_unavailable');
  const previous=(await c.query('SELECT kingdom_id,request_hash FROM rv_creation_requests WHERE user_id=$1 AND nonce=$2',[uid,nonce])).rows[0];
  if(previous){
   if(previous.request_hash!==fingerprint)throw problem(409,'nonce_conflict');
   const kingdom=await ownKingdom(c,uid,previous.kingdom_id);
   if(!kingdom)throw problem(409,'kingdom_unavailable');
   await c.query('COMMIT');return {kingdom,replayed:true};
  }
  const member=await c.query("SELECT 1 FROM rv_members WHERE user_id=$1 AND status='citizen'",[uid]);
  if(member.rowCount)throw problem(409,'already_citizen');
  const cooldown=await c.query("SELECT 1 FROM rv_members WHERE user_id=$1 AND status='departed' AND departed_at>now()-interval '24 hours' LIMIT 1",[uid]);
  if(cooldown.rowCount)throw problem(409,'citizenship_cooldown');
  if(data.eventId){
   const room=await c.query("SELECT id FROM beta_events e WHERE e.id=$1 AND e.host=$2 AND e.live_topic IS NOT NULL AND e.live_ended_at IS NULL AND e.live_ends_at>now() AND e.deleted_at IS NULL AND EXISTS (SELECT 1 FROM beta_members m WHERE m.event_id=e.id AND m.user_id=$2) FOR UPDATE",[data.eventId,uid]);
   if(!room.rowCount)throw problem(403,'room_host_required');
   if((await c.query('SELECT 1 FROM rv_room_links WHERE event_id=$1',[data.eventId])).rowCount)throw problem(409,'room_already_linked');
  }
  const id=randomUUID(),operation=randomUUID();
  await c.query('INSERT INTO rv_kingdoms(id,slug,name,description,visibility,language,emblem,founder_id,governor_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8)',[id,kingdomSlug(data.name,id),data.name,data.description,data.visibility,data.language,data.emblem,uid]);
  await c.query("INSERT INTO rv_members(kingdom_id,user_id,status,joined_at,role,profession) VALUES($1,$2,'citizen',now(),'governor',(SELECT profession FROM rv_professions WHERE user_id=$2))",[id,uid]);
  await c.query("INSERT INTO rv_plots(kingdom_id,slot,terrain) SELECT $1,p.slot,p.terrain FROM (VALUES "+STARTER_PLOTS_SQL+") AS p(slot,terrain)",[id]);
  const {gold,food,wood,stone}=DEFAULTS.treasury;
  await c.query('INSERT INTO rv_resources(kingdom_id,gold,food,wood,stone) VALUES($1,$2,$3,$4,$5)',[id,gold,food,wood,stone]);
  for(const [resource,amount] of Object.entries(DEFAULTS.treasury)){
   await c.query("INSERT INTO rv_ledger(id,kingdom_id,resource,delta,reason,operation_id) VALUES($1,$2,$3,$4,'founding',$5)",[randomUUID(),id,resource,amount,operation]);
  }
  if(data.eventId)await c.query('INSERT INTO rv_room_links(event_id,kingdom_id) VALUES($1,$2)',[data.eventId,id]);
  await c.query('INSERT INTO rv_creation_requests(user_id,nonce,kingdom_id,request_hash) VALUES($1,$2,$3,$4)',[uid,nonce,id,fingerprint]);
  await c.query("INSERT INTO rv_audit(actor_id,kingdom_id,action) VALUES($1,$2,'kingdom_created')",[uid,id]);
  await closeApplications(c,uid);
  const kingdom=await ownKingdom(c,uid,id);
  if(!kingdom)throw Error('Founding transaction did not create an active citizenship');
  await c.query('COMMIT');return {kingdom,replayed:false};
 }catch(e){await c.query('ROLLBACK');throw e}
 finally{c.release()}
}
// Public discovery is deliberately read-only until citizenship approval is implemented.
function discoveryInput(query={}){
 if(!query||typeof query!=='object'||Array.isArray(query)||Object.keys(query).some(k=>!['q','limit','after'].includes(k)))return null;
 const q=field(query.q===undefined?'':query.q,0,40);
 if(q===null)return null;
 const raw=query.limit===undefined?'20':query.limit;
 if(typeof raw!=='string'||!/^[1-9]\d?$/.test(raw)||Number(raw)>30)return null;
 const after=query.after===undefined?null:query.after;
 if(after!==null&&(typeof after!=='string'||!UUID.test(after)))return null;
 return {q,limit:Number(raw),after:after?.toLowerCase()||null};
}
async function discoverKingdoms(db,uid,query){
 const options=discoveryInput(query);if(!options)throw problem(400,'invalid_discovery');
 const {q,limit,after}=options;
 const result=await db.query(
  "SELECT k.id,k.slug,k.name,k.description,k.language,k.emblem,k.level,(SELECT count(*)::int FROM rv_members m JOIN beta_users u ON u.id=m.user_id WHERE m.kingdom_id=k.id AND m.status='citizen' AND u.username IS NOT NULL AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL) AS citizens FROM rv_kingdoms k JOIN beta_users governor ON governor.id=k.governor_id WHERE k.status='active' AND k.visibility='public' AND governor.username IS NOT NULL AND governor.suspended_at IS NULL AND governor.account_deleted_at IS NULL AND ($2::uuid IS NULL OR k.id>$2::uuid) AND ($3='' OR strpos(lower(k.name||' '||k.description),lower($3))>0) AND NOT EXISTS (SELECT 1 FROM beta_blocks b WHERE (b.user_id=$1 AND (b.target_id=k.founder_id OR b.target_id=k.governor_id OR EXISTS (SELECT 1 FROM rv_members m WHERE m.kingdom_id=k.id AND m.user_id=b.target_id AND m.status='citizen'))) OR (b.target_id=$1 AND (b.user_id=k.founder_id OR b.user_id=k.governor_id OR EXISTS (SELECT 1 FROM rv_members m WHERE m.kingdom_id=k.id AND m.user_id=b.user_id AND m.status='citizen')))) ORDER BY k.id LIMIT $4",
  [uid,after,q,limit+1]);
 const kingdoms=result.rows.slice(0,limit);
 return {kingdoms,nextCursor:result.rows.length>limit?kingdoms.at(-1).id:null};
}

// Applications are separate from membership history. All mutations lock account rows
// in canonical DB order, then the kingdom; founding also locks the account first.
function applicationInput(body){
 return body&&typeof body==='object'&&!Array.isArray(body)&&Object.keys(body).length===1&&typeof body.nonce==='string'&&UUID.test(body.nonce)?body.nonce.toLowerCase():null;
}
function decisionInput(body){
 return body&&typeof body==='object'&&!Array.isArray(body)&&Object.keys(body).length===1&&['approve','decline','withdraw'].includes(body.action)?body.action:null;
}
function validKingdom(id){return typeof id==='string'&&UUID.test(id)}
async function transaction(pool,work){
 const c=await pool.connect();try{await c.query('BEGIN');const value=await work(c);await c.query('COMMIT');return value}
 catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
async function accountLocks(c,ids){
 const r=await c.query("SELECT id,(username IS NOT NULL AND suspended_at IS NULL AND account_deleted_at IS NULL) AS eligible,(expires>now()) AS signed_in FROM beta_users WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE",[Array.from(new Set(ids))]);
 return new Map(r.rows.map(x=>[x.id,x]));
}
async function lockKingdom(c,id,governor){
 const k=(await c.query("SELECT id,founder_id,governor_id,visibility,status FROM rv_kingdoms WHERE id=$1 FOR UPDATE",[id])).rows[0];
 if(!k||k.status!=='active'||k.governor_id!==governor)throw problem(404,'kingdom_unavailable');
 return k;
}
async function governorValid(c,k){
 return (await c.query("SELECT 1 FROM rv_members WHERE kingdom_id=$1 AND user_id=$2 AND status='citizen' AND role='governor'",[k.id,k.governor_id])).rowCount>0;
}
async function blockedInKingdom(c,id,uid){
 return (await c.query("SELECT 1 FROM beta_blocks b JOIN rv_kingdoms k ON k.id=$1 WHERE (b.user_id=$2 AND (b.target_id=k.founder_id OR b.target_id=k.governor_id OR EXISTS (SELECT 1 FROM rv_members m WHERE m.kingdom_id=k.id AND m.user_id=b.target_id AND m.status='citizen'))) OR (b.target_id=$2 AND (b.user_id=k.founder_id OR b.user_id=k.governor_id OR EXISTS (SELECT 1 FROM rv_members m WHERE m.kingdom_id=k.id AND m.user_id=b.user_id AND m.status='citizen'))) LIMIT 1",[id,uid])).rowCount>0;
}
async function checkJoin(c,id,uid){
 if((await c.query("SELECT 1 FROM rv_members WHERE user_id=$1 AND status='citizen'",[uid])).rowCount)throw problem(409,'already_citizen');
 if((await c.query("SELECT 1 FROM rv_members WHERE user_id=$1 AND status='departed' AND departed_at>now()-interval '24 hours' LIMIT 1",[uid])).rowCount)throw problem(409,'citizenship_cooldown');
 if((await c.query("SELECT 1 FROM rv_members WHERE kingdom_id=$1 AND user_id=$2 AND status='suspended'",[id,uid])).rowCount)throw problem(403,'membership_unavailable');
 const count=(await c.query("SELECT count(*)::int AS n FROM rv_members WHERE kingdom_id=$1 AND status='citizen'",[id])).rows[0].n;
 if(count>=DEFAULTS.maxCitizens)throw problem(409,'kingdom_full');
}
async function applyCitizenship(pool,uid,id,input,config){
 const nonce=applicationInput(input);if(!nonce||!validKingdom(id))throw problem(400,'invalid_application');
 return transaction(pool,async c=>{
  const hint=(await c.query("SELECT governor_id FROM rv_kingdoms WHERE id=$1 AND status='active' AND visibility='public'",[id])).rows[0];
  if(!hint?.governor_id)throw problem(404,'kingdom_unavailable');
  const accounts=await accountLocks(c,[uid,hint.governor_id]);
  const actor=accounts.get(uid);
  if(!actor?.eligible||!actor.signed_in||!config.ids.has(uid))throw problem(403,'account_unavailable');
  const k=await lockKingdom(c,id,hint.governor_id);
  if(k.visibility!=='public'||!accounts.get(k.governor_id)?.eligible||!config.ids.has(k.governor_id)||!await governorValid(c,k)||await blockedInKingdom(c,id,uid))throw problem(404,'kingdom_unavailable');
  const previous=(await c.query('SELECT id,kingdom_id,user_id,status,created_at,decided_at FROM rv_applications WHERE id=$1',[nonce])).rows[0];
  if(previous){if(previous.user_id!==uid||previous.kingdom_id!==k.id)throw problem(409,'nonce_conflict');return {application:previous,replayed:true}}
  await checkJoin(c,id,uid);
  if((await c.query("SELECT 1 FROM rv_applications WHERE kingdom_id=$1 AND user_id=$2 AND status='pending'",[id,uid])).rowCount)throw problem(409,'application_pending');
  const own=(await c.query("SELECT count(*)::int AS n FROM rv_applications WHERE user_id=$1 AND status='pending'",[uid])).rows[0].n;
  const queue=(await c.query("SELECT count(*)::int AS n FROM rv_applications WHERE kingdom_id=$1 AND status='pending'",[id])).rows[0].n;
  if(own>=5||queue>=100)throw problem(429,'application_limit');
  const application=(await c.query('INSERT INTO rv_applications(id,kingdom_id,user_id) VALUES($1,$2,$3) RETURNING id,kingdom_id,user_id,status,created_at,decided_at',[nonce,id,uid])).rows[0];
  await c.query("INSERT INTO rv_audit(actor_id,kingdom_id,action,target) VALUES($1,$2,'citizenship_applied',$3)",[uid,id,nonce]);
  return {application,replayed:false};
 });
}
async function decideCitizenship(pool,uid,id,applicationId,input,config){
 const action=decisionInput(input);if(!action||!validKingdom(id)||!validKingdom(applicationId))throw problem(400,'invalid_application');
 return transaction(pool,async c=>{
  const hint=(await c.query("SELECT a.user_id,k.governor_id FROM rv_applications a JOIN rv_kingdoms k ON k.id=a.kingdom_id WHERE a.id=$1 AND a.kingdom_id=$2 AND k.status='active'",[applicationId,id])).rows[0];
  if(!hint||!hint.governor_id||(action==='withdraw'?hint.user_id!==uid:hint.governor_id!==uid))throw problem(404,'application_unavailable');
  const accounts=await accountLocks(c,[uid,hint.user_id,hint.governor_id]);
  if(!accounts.get(uid)?.eligible||!accounts.get(uid)?.signed_in||!config.ids.has(uid))throw problem(403,'account_unavailable');
  const k=await lockKingdom(c,id,hint.governor_id);
  if(action!=='withdraw'&&(k.governor_id!==uid||!await governorValid(c,k)))throw problem(404,'application_unavailable');
  const a=(await c.query('SELECT id,kingdom_id,user_id,status,created_at,decided_at FROM rv_applications WHERE id=$1 AND kingdom_id=$2 FOR UPDATE',[applicationId,id])).rows[0];
  if(!a||a.user_id!==hint.user_id)throw problem(404,'application_unavailable');
  const status={approve:'approved',decline:'declined',withdraw:'withdrawn'}[action];
  if(a.status===status)return {application:a,replayed:true};
  if(a.status!=='pending')throw problem(409,'application_resolved');
  if(action==='approve'){
   if(!accounts.get(a.user_id)?.eligible||!config.ids.has(a.user_id)||await blockedInKingdom(c,id,a.user_id))throw problem(404,'application_unavailable');
   await checkJoin(c,id,a.user_id);
   const joined=await c.query("INSERT INTO rv_members(kingdom_id,user_id,status,joined_at,role,profession) VALUES($1,$2,'citizen',now(),'citizen',(SELECT profession FROM rv_professions WHERE user_id=$2)) ON CONFLICT (kingdom_id,user_id) DO UPDATE SET status='citizen',joined_at=now(),role='citizen',profession=EXCLUDED.profession WHERE rv_members.status IN ('departed','applicant') RETURNING user_id",[id,a.user_id]);
   if(!joined.rowCount)throw problem(409,'membership_conflict');
   await closeApplications(c,a.user_id,applicationId);
  }
  const application=(await c.query('UPDATE rv_applications SET status=$2,decided_at=now(),decided_by=$3 WHERE id=$1 RETURNING id,kingdom_id,user_id,status,created_at,decided_at',[applicationId,status,uid])).rows[0];
  await c.query('INSERT INTO rv_audit(actor_id,kingdom_id,action,target) VALUES($1,$2,$3,$4)',[uid,id,'citizenship_'+status,applicationId]);
  return {application,replayed:false};
 });
}
async function ownApplications(db,uid){
 // Do not expose private kingdom details if visibility changed or a block was added.
 const result=await db.query("SELECT a.id,a.kingdom_id,a.status,a.created_at,a.decided_at FROM rv_applications a WHERE a.user_id=$1 ORDER BY a.created_at DESC,a.id DESC LIMIT 50",[uid]);
 return {applications:result.rows};
}
async function governorApplications(db,uid,id,config){
 if(!validKingdom(id))throw problem(400,'invalid_application');
 const valid=await db.query("SELECT 1 FROM rv_kingdoms k JOIN rv_members m ON m.kingdom_id=k.id AND m.user_id=k.governor_id WHERE k.id=$1 AND k.status='active' AND k.governor_id=$2 AND m.status='citizen' AND m.role='governor'",[id,uid]);
 if(!valid.rowCount)throw problem(404,'kingdom_unavailable');
 const q=await db.query("SELECT a.id,a.created_at,u.alias FROM rv_applications a JOIN beta_users u ON u.id=a.user_id JOIN rv_kingdoms k ON k.id=a.kingdom_id WHERE a.kingdom_id=$1 AND a.status='pending' AND k.governor_id=$3 AND k.status='active' AND u.username IS NOT NULL AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND a.user_id=ANY($2::text[]) AND NOT EXISTS (SELECT 1 FROM beta_blocks b WHERE (b.user_id=a.user_id AND (b.target_id=k.founder_id OR b.target_id=k.governor_id OR EXISTS (SELECT 1 FROM rv_members m WHERE m.kingdom_id=k.id AND m.user_id=b.target_id AND m.status='citizen'))) OR (b.target_id=a.user_id AND (b.user_id=k.founder_id OR b.user_id=k.governor_id OR EXISTS (SELECT 1 FROM rv_members m WHERE m.kingdom_id=k.id AND m.user_id=b.user_id AND m.status='citizen')))) ORDER BY a.created_at,a.id LIMIT 100",[id,Array.from(config.ids),uid]);
 return {applications:q.rows};
}

// Called under the same account lock used by founding and approval. Pending
// requests elsewhere are closed atomically with the new citizenship.
async function closeApplications(c,uid,except=null,exceptInvite=null){
 await c.query("WITH changed AS (UPDATE rv_applications SET status='withdrawn',decided_at=now(),decided_by=$1 WHERE user_id=$1 AND status='pending' AND ($2::uuid IS NULL OR id<>$2::uuid) RETURNING id,kingdom_id) INSERT INTO rv_audit(actor_id,kingdom_id,action,target,reason) SELECT $1,kingdom_id,'citizenship_withdrawn',id::text,'account_or_membership_changed' FROM changed",[uid,except]);
 await c.query("WITH changed AS (UPDATE rv_invitations SET status='declined',decided_at=now(),decided_by=$1 WHERE user_id=$1 AND status='pending' AND ($2::uuid IS NULL OR id<>$2::uuid) RETURNING id,kingdom_id) INSERT INTO rv_audit(actor_id,kingdom_id,action,target,reason) SELECT $1,kingdom_id,'invitation_declined',id::text,'account_or_membership_changed' FROM changed",[uid,exceptInvite]);
}
function leaveInput(body){return body&&typeof body==='object'&&!Array.isArray(body)&&Object.keys(body).length===2&&body.confirm===true&&typeof body.nonce==='string'&&UUID.test(body.nonce)?body.nonce.toLowerCase():null}
async function retireMembership(c,uid,id,reason){
 const k=(await c.query('SELECT id,governor_id,status FROM rv_kingdoms WHERE id=$1 FOR UPDATE',[id])).rows[0];
 if(!k)throw problem(404,'kingdom_unavailable');
 const member=(await c.query('SELECT status,role FROM rv_members WHERE kingdom_id=$1 AND user_id=$2 FOR UPDATE',[id,uid])).rows[0];
 if(member?.status==='departed')return {left:true,replayed:true};
 if(member?.status!=='citizen'&&!(reason==='account_deleted'&&member?.status==='suspended'))throw problem(404,'membership_unavailable');
 await c.query("UPDATE rv_members SET status='departed',role='citizen',departed_at=now() WHERE kingdom_id=$1 AND user_id=$2",[id,uid]);
 await c.query("INSERT INTO rv_audit(actor_id,kingdom_id,action,reason) VALUES($1,$2,'citizenship_departed',$3)",[uid,id,reason]);
 if(k.governor_id===uid){
  await c.query("WITH changed AS (UPDATE rv_invitations SET status='revoked',decided_at=now(),decided_by=$1 WHERE inviter_id=$1 AND kingdom_id=$2 AND status='pending' RETURNING id) INSERT INTO rv_audit(actor_id,kingdom_id,action,target,reason) SELECT $1,$2,'invitation_revoked',id::text,'governor_departed' FROM changed",[uid,id]);
  // Deterministic interim succession, not an election. If no eligible citizen
  // remains, keep the kingdom and its treasury dormant without a governor.
  const successor=(await c.query("SELECT m.user_id FROM rv_members m JOIN beta_users u ON u.id=m.user_id WHERE m.kingdom_id=$1 AND m.status='citizen' AND u.username IS NOT NULL AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL ORDER BY m.joined_at,m.user_id LIMIT 1",[id])).rows[0]?.user_id||null;
  if(successor)await c.query("UPDATE rv_members SET role='governor' WHERE kingdom_id=$1 AND user_id=$2",[id,successor]);
  await c.query('UPDATE rv_kingdoms SET governor_id=$2,version=version+1,updated_at=now() WHERE id=$1',[id,successor]);
  await c.query("INSERT INTO rv_audit(actor_id,kingdom_id,action,target,reason) VALUES($1,$2,'governor_succession',$3,$4)",[uid,id,successor,reason]);
 }
 return {left:true,replayed:false};
}
async function leaveKingdom(pool,uid,id,body){
 const nonce=leaveInput(body);if(!validKingdom(id)||!nonce)throw problem(400,'invalid_departure');
 return transaction(pool,async c=>{
  const actor=(await accountLocks(c,[uid])).get(uid);
  if(!actor?.eligible||!actor.signed_in)throw problem(403,'account_unavailable');
  const previous=(await c.query('SELECT kingdom_id FROM rv_departure_requests WHERE user_id=$1 AND nonce=$2',[uid,nonce])).rows[0];
  if(previous){if(previous.kingdom_id!==id.toLowerCase())throw problem(409,'nonce_conflict');return {left:true,replayed:true}}
  const result=await retireMembership(c,uid,id,'voluntary');
  if(!result.replayed)await closeApplications(c,uid);
  await c.query('INSERT INTO rv_departure_requests(user_id,nonce,kingdom_id) VALUES($1,$2,$3)',[uid,nonce,id]);
  return result;
 });
}
// The existing account deletion transaction already holds the user's row lock.
// Run even when ROOMVERSE is disabled so historical civilizations survive deletion.
async function accountDeleted(c,uid){
 const memberships=(await c.query("SELECT kingdom_id FROM rv_members WHERE user_id=$1 AND status IN ('citizen','suspended') ORDER BY kingdom_id",[uid])).rows;
 for(const m of memberships)await retireMembership(c,uid,m.kingdom_id,'account_deleted');
 await closeApplications(c,uid);
}

function invitationInput(body){
 return body&&typeof body==='object'&&!Array.isArray(body)&&Object.keys(body).length===2&&validId(body.target)&&typeof body.nonce==='string'&&UUID.test(body.nonce)?{target:body.target,nonce:body.nonce.toLowerCase()}:null;
}
function invitationDecision(body){
 return body&&typeof body==='object'&&!Array.isArray(body)&&Object.keys(body).length===1&&['accept','decline','revoke'].includes(body.action)?body.action:null;
}
async function connectedAccounts(c,a,b){
 return (await c.query("SELECT 1 FROM beta_connections WHERE low_id=LEAST($1,$2) AND high_id=GREATEST($1,$2) AND status='accepted'",[a,b])).rowCount>0;
}
async function sendInvitation(pool,uid,id,input,config){
 const data=invitationInput(input);if(!data||!validKingdom(id)||uid===data.target)throw problem(400,'invalid_invitation');
 return transaction(pool,async c=>{
  const accounts=await accountLocks(c,[uid,data.target]);
  if(!accounts.get(uid)?.eligible||!accounts.get(uid)?.signed_in||!config.ids.has(uid))throw problem(403,'account_unavailable');
  const k=await lockKingdom(c,id,uid);
  if(!await governorValid(c,k))throw problem(404,'kingdom_unavailable');
  if(!accounts.get(data.target)?.eligible||!config.ids.has(data.target)||!await connectedAccounts(c,uid,data.target)||await blockedInKingdom(c,id,data.target))throw problem(404,'invitation_unavailable');
  const previous=(await c.query('SELECT id,kingdom_id,inviter_id,user_id,status,created_at,decided_at FROM rv_invitations WHERE id=$1',[data.nonce])).rows[0];
  if(previous){if(previous.inviter_id!==uid||previous.user_id!==data.target||previous.kingdom_id!==k.id)throw problem(409,'nonce_conflict');return {invitation:previous,replayed:true}}
  await checkJoin(c,id,data.target);
  if((await c.query("SELECT 1 FROM rv_invitations WHERE kingdom_id=$1 AND user_id=$2 AND status='pending'",[id,data.target])).rowCount)throw problem(409,'invitation_pending');
  if((await c.query("SELECT count(*)::int AS n FROM rv_invitations WHERE kingdom_id=$1 AND status='pending'",[id])).rows[0].n>=50)throw problem(429,'invitation_limit');
  const invitation=(await c.query('INSERT INTO rv_invitations(id,kingdom_id,inviter_id,user_id) VALUES($1,$2,$3,$4) RETURNING id,kingdom_id,inviter_id,user_id,status,created_at,decided_at',[data.nonce,id,uid,data.target])).rows[0];
  await c.query("INSERT INTO rv_audit(actor_id,kingdom_id,action,target) VALUES($1,$2,'citizenship_invited',$3)",[uid,id,data.nonce]);
  return {invitation,replayed:false};
 });
}
async function decideInvitation(pool,uid,id,invitationId,input,config){
 const action=invitationDecision(input);if(!action||!validKingdom(id)||!validKingdom(invitationId))throw problem(400,'invalid_invitation');
 return transaction(pool,async c=>{
  const hint=(await c.query("SELECT i.user_id,i.inviter_id,k.governor_id FROM rv_invitations i JOIN rv_kingdoms k ON k.id=i.kingdom_id WHERE i.id=$1 AND i.kingdom_id=$2 AND k.status='active'",[invitationId,id])).rows[0];
  if(!hint||(action==='revoke'?hint.inviter_id!==uid:hint.user_id!==uid))throw problem(404,'invitation_unavailable');
  const accounts=await accountLocks(c,[uid,hint.user_id,hint.inviter_id]);
  if(!accounts.get(uid)?.eligible||!accounts.get(uid)?.signed_in||!config.ids.has(uid))throw problem(403,'account_unavailable');
  const k=await lockKingdom(c,id,hint.governor_id);
  const i=(await c.query('SELECT id,kingdom_id,inviter_id,user_id,status,created_at,decided_at FROM rv_invitations WHERE id=$1 AND kingdom_id=$2 FOR UPDATE',[invitationId,id])).rows[0];
  if(!i)throw problem(404,'invitation_unavailable');
  const status={accept:'accepted',decline:'declined',revoke:'revoked'}[action];
  if(i.status===status)return {invitation:i,replayed:true};
  if(i.status!=='pending')throw problem(409,'invitation_resolved');
  if(action==='accept'){
   if(k.governor_id!==i.inviter_id||!accounts.get(i.inviter_id)?.eligible||!config.ids.has(i.inviter_id)||!await governorValid(c,k)||!await connectedAccounts(c,i.inviter_id,uid)||await blockedInKingdom(c,id,uid))throw problem(404,'invitation_unavailable');
   await checkJoin(c,id,uid);
   const joined=await c.query("INSERT INTO rv_members(kingdom_id,user_id,status,joined_at,role,profession) VALUES($1,$2,'citizen',now(),'citizen',(SELECT profession FROM rv_professions WHERE user_id=$2)) ON CONFLICT (kingdom_id,user_id) DO UPDATE SET status='citizen',joined_at=now(),role='citizen',profession=EXCLUDED.profession WHERE rv_members.status IN ('departed','applicant') RETURNING user_id",[id,uid]);
   if(!joined.rowCount)throw problem(409,'membership_conflict');
   await closeApplications(c,uid,null,invitationId);
  }
  const invitation=(await c.query('UPDATE rv_invitations SET status=$2,decided_at=now(),decided_by=$3 WHERE id=$1 RETURNING id,kingdom_id,inviter_id,user_id,status,created_at,decided_at',[invitationId,status,uid])).rows[0];
  await c.query('INSERT INTO rv_audit(actor_id,kingdom_id,action,target) VALUES($1,$2,$3,$4)',[uid,id,'invitation_'+status,invitationId]);
  return {invitation,replayed:false};
 });
}
async function ownInvitations(db,uid,config){
 const q=await db.query("SELECT i.id,i.kingdom_id,i.created_at,k.name,k.emblem FROM rv_invitations i JOIN rv_kingdoms k ON k.id=i.kingdom_id JOIN beta_users u ON u.id=i.inviter_id WHERE i.user_id=$1 AND i.status='pending' AND k.status='active' AND k.governor_id=i.inviter_id AND i.inviter_id=ANY($2::text[]) AND u.username IS NOT NULL AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND EXISTS (SELECT 1 FROM beta_connections c WHERE c.low_id=LEAST(i.inviter_id,$1) AND c.high_id=GREATEST(i.inviter_id,$1) AND c.status='accepted') AND NOT EXISTS (SELECT 1 FROM beta_blocks b WHERE (b.user_id=$1 AND (b.target_id=k.founder_id OR b.target_id=k.governor_id OR EXISTS (SELECT 1 FROM rv_members m WHERE m.kingdom_id=k.id AND m.user_id=b.target_id AND m.status='citizen'))) OR (b.target_id=$1 AND (b.user_id=k.founder_id OR b.user_id=k.governor_id OR EXISTS (SELECT 1 FROM rv_members m WHERE m.kingdom_id=k.id AND m.user_id=b.user_id AND m.status='citizen')))) ORDER BY i.created_at DESC,i.id LIMIT 50",[uid,Array.from(config.ids)]);
 return {invitations:q.rows};
}
async function governorInvitations(db,uid,id,config){
 if(!validKingdom(id))throw problem(400,'invalid_invitation');
 const permitted=await db.query("SELECT 1 FROM rv_kingdoms k JOIN rv_members m ON m.kingdom_id=k.id AND m.user_id=k.governor_id WHERE k.id=$1 AND k.status='active' AND k.governor_id=$2 AND m.status='citizen' AND m.role='governor'",[id,uid]);
 if(!permitted.rowCount)throw problem(404,'kingdom_unavailable');
 const q=await db.query("SELECT u.id,u.alias,i.id AS invitation_id FROM beta_users u JOIN beta_connections c ON c.low_id=LEAST(u.id,$2) AND c.high_id=GREATEST(u.id,$2) AND c.status='accepted' LEFT JOIN rv_invitations i ON i.kingdom_id=$1 AND i.user_id=u.id AND i.status='pending' WHERE u.id<>$2 AND EXISTS (SELECT 1 FROM rv_kingdoms k JOIN rv_members m ON m.kingdom_id=k.id AND m.user_id=k.governor_id WHERE k.id=$1 AND k.status='active' AND k.governor_id=$2 AND m.status='citizen' AND m.role='governor') AND u.id=ANY($3::text[]) AND u.username IS NOT NULL AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM rv_members m WHERE m.user_id=u.id AND (m.status='citizen' OR (m.status='departed' AND m.departed_at>now()-interval '24 hours') OR (m.status='suspended' AND m.kingdom_id=$1))) AND NOT EXISTS (SELECT 1 FROM beta_blocks b JOIN rv_kingdoms k ON k.id=$1 WHERE (b.user_id=u.id AND (b.target_id=k.founder_id OR b.target_id=k.governor_id OR EXISTS (SELECT 1 FROM rv_members m WHERE m.kingdom_id=k.id AND m.user_id=b.target_id AND m.status='citizen'))) OR (b.target_id=u.id AND (b.user_id=k.founder_id OR b.user_id=k.governor_id OR EXISTS (SELECT 1 FROM rv_members m WHERE m.kingdom_id=k.id AND m.user_id=b.user_id AND m.status='citizen')))) ORDER BY u.alias,u.id LIMIT 100",[id,uid,Array.from(config.ids)]);
 return {candidates:q.rows};
}
// Member-restricted ledger with stable keyset pagination. Resolve cursor only in the same kingdom.
function ledgerInput(query={}){
 if(!query||typeof query!=='object'||Array.isArray(query)||Object.keys(query).some(k=>!['limit','after'].includes(k)))return null;
 const raw=query.limit===undefined?'20':query.limit,after=query.after===undefined?null:query.after;
 if(typeof raw!=='string'||!/^[1-9]\d?$/.test(raw)||Number(raw)>50||after!==null&&(typeof after!=='string'||!UUID.test(after)))return null;
 return {limit:Number(raw),after:after?.toLowerCase()||null};
}
async function ownLedger(db,uid,id,query){
 const options=ledgerInput(query);if(!options||!validKingdom(id))throw problem(400,'invalid_ledger');
 const {limit,after}=options;
 const result=await db.query("SELECT CASE WHEN $3::uuid IS NULL THEN true ELSE anchor.id IS NOT NULL END AS valid_cursor,COALESCE((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.created_at DESC,l.id DESC) FROM (SELECT x.id,x.resource,x.delta,x.reason,x.created_at FROM rv_ledger x WHERE x.kingdom_id=k.id AND ($3::uuid IS NULL OR (x.created_at,x.id)<(anchor.created_at,anchor.id)) ORDER BY x.created_at DESC,x.id DESC LIMIT $4) l),'[]'::jsonb) AS entries FROM rv_kingdoms k JOIN rv_members m ON m.kingdom_id=k.id AND m.user_id=$1 AND m.status='citizen' LEFT JOIN rv_ledger anchor ON anchor.kingdom_id=k.id AND anchor.id=$3 WHERE k.id=$2 AND k.status='active'",[uid,id,after,limit+1]);
 const row=result.rows[0];if(!row)throw problem(404,'kingdom_unavailable');if(!row.valid_cursor)throw problem(400,'invalid_ledger');
 const entries=row.entries.slice(0,limit);return {entries,nextCursor:row.entries.length>limit?entries.at(-1).id:null};
}
const GATHER_RESOURCES=Object.freeze({gold:'merchant',food:'farmer',wood:'woodcutter',stone:'miner'});
function gatherInput(body){
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==2||typeof body.resource!=='string'||!Object.hasOwn(GATHER_RESOURCES,body.resource)||typeof body.nonce!=='string'||!UUID.test(body.nonce))return null;
 return {resource:body.resource,nonce:body.nonce.toLowerCase()};
}
function gatherReward(resource,profession,balance,used,kingdomXpToday){
 if(!Object.hasOwn(GATHER_RESOURCES,resource)||!Number.isInteger(balance)||balance<0||balance>DEFAULTS.resourceCap||!Number.isInteger(used)||used<0||!Number.isInteger(kingdomXpToday)||kingdomXpToday<0)throw RangeError('Invalid gathering state');
 if(used>=DEFAULTS.dailyActions)throw problem(409,'daily_actions_exhausted');
 const amount=Math.min(DEFAULTS.resourceCap-balance,DEFAULTS.gatherAmount+(GATHER_RESOURCES[resource]===profession?DEFAULTS.professionBonus:0));
 if(amount<=0)throw problem(409,'resource_capacity');
 return {amount,xp:kingdomXpToday<DEFAULTS.actionXpCap?1:0};
}
async function gatherResource(pool,uid,id,body){
 const input=gatherInput(body);if(!input||!validKingdom(id))throw problem(400,'invalid_action');
 const {resource,nonce}=input;
 return transaction(pool,async c=>{
  const actor=(await accountLocks(c,[uid])).get(uid);if(!actor?.eligible||!actor.signed_in)throw problem(403,'account_unavailable');
  const realm=(await c.query("SELECT k.id,k.xp,COALESCE(pr.profession,m.profession) AS profession FROM rv_kingdoms k JOIN rv_members m ON m.kingdom_id=k.id AND m.user_id=$1 AND m.status='citizen' LEFT JOIN rv_professions pr ON pr.user_id=m.user_id WHERE k.id=$2 AND k.status='active' FOR UPDATE OF k",[uid,id])).rows[0];
  if(!realm)throw problem(404,'kingdom_unavailable');
  const previous=(await c.query('SELECT kingdom_id,resource,amount,xp,day_utc::text AS day FROM rv_actions WHERE user_id=$1 AND nonce=$2',[uid,nonce])).rows[0];
  if(previous){if(previous.kingdom_id!==realm.id||previous.resource!==resource)throw problem(409,'nonce_conflict');return {result:{resource,amount:previous.amount,xp:previous.xp,day:previous.day},kingdom:await ownKingdom(c,uid,id),replayed:true}}
  const day=(await c.query("SELECT ((now() AT TIME ZONE 'UTC')::date)::text AS day")).rows[0].day;
  const counts=(await c.query("SELECT (SELECT count(*)::int FROM rv_actions WHERE user_id=$1 AND day_utc=$3::date) AS used,(SELECT COALESCE(sum(xp),0)::int FROM rv_actions WHERE kingdom_id=$2 AND day_utc=$3::date) AS xp_today",[uid,id,day])).rows[0];
  const balances=(await c.query('SELECT gold,food,wood,stone FROM rv_resources WHERE kingdom_id=$1 FOR UPDATE',[id])).rows[0];
  if(!balances)throw problem(404,'kingdom_unavailable');
  const {amount,xp}=gatherReward(resource,realm.profession,balances[resource],counts.used,counts.xp_today),operation=randomUUID();
  await c.query('UPDATE rv_resources SET '+resource+'='+resource+'+$2,version=version+1 WHERE kingdom_id=$1',[id,amount]);
  await c.query("INSERT INTO rv_ledger(id,kingdom_id,resource,delta,reason,operation_id) VALUES($1,$2,$3,$4,'gathering',$5)",[randomUUID(),id,resource,amount,operation]);
  await c.query("INSERT INTO rv_actions(id,kingdom_id,user_id,day_utc,action_type,resource,nonce,amount,xp) VALUES($1,$2,$3,$4,'gather',$5,$6,$7,$8)",[operation,id,uid,day,resource,nonce,amount,xp]);
  await c.query("UPDATE rv_members SET reputation=reputation+1 WHERE kingdom_id=$1 AND user_id=$2",[id,uid]);
  await c.query("UPDATE rv_kingdoms SET xp=$2,level=$3,version=version+1,updated_at=now() WHERE id=$1",[id,realm.xp+xp,levelForXp(realm.xp+xp)]);
  return {result:{resource,amount,xp,day},kingdom:await ownKingdom(c,uid,id),replayed:false};
 });
}
const PROFESSIONS=Object.freeze(['farmer','miner','woodcutter','merchant']);
function professionInput(body){
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==2||!PROFESSIONS.includes(body.profession)||typeof body.nonce!=='string'||!UUID.test(body.nonce))return null;
 return {profession:body.profession,nonce:body.nonce.toLowerCase()};
}
function professionDecision(current,next,canChange){
 if(!PROFESSIONS.includes(next))throw problem(400,'invalid_profession');
 if(current===next)return false;
 if(current&&!canChange)throw problem(409,'profession_cooldown');
 return true;
}
async function chooseProfession(pool,uid,id,body){
 const input=professionInput(body);if(!input||!validKingdom(id))throw problem(400,'invalid_profession');
 const {profession,nonce}=input;
 return transaction(pool,async c=>{
  const actor=(await accountLocks(c,[uid])).get(uid);if(!actor?.eligible||!actor.signed_in)throw problem(403,'account_unavailable');
  const realm=(await c.query("SELECT k.id FROM rv_kingdoms k JOIN rv_members m ON m.kingdom_id=k.id AND m.user_id=$1 AND m.status='citizen' WHERE k.id=$2 AND k.status='active' FOR UPDATE OF k",[uid,id])).rows[0];
  if(!realm)throw problem(404,'kingdom_unavailable');
  const prior=(await c.query('SELECT kingdom_id,profession,changed_at FROM rv_profession_requests WHERE user_id=$1 AND nonce=$2',[uid,nonce])).rows[0];
  if(prior){if(prior.kingdom_id!==realm.id||prior.profession!==profession)throw problem(409,'nonce_conflict');return {result:{profession,changed_at:prior.changed_at},kingdom:await ownKingdom(c,uid,id),replayed:true}}
  const current=(await c.query("SELECT profession,changed_at,changed_at+interval '168 hours'<=now() AS can_change FROM rv_professions WHERE user_id=$1 FOR UPDATE",[uid])).rows[0];
  const changed=professionDecision(current?.profession,profession,current?.can_change);
  // A no-op never extends cooldown; persist nonce even when reselecting current role.
  const row=changed?(await c.query("INSERT INTO rv_professions(user_id,profession,changed_at) VALUES($1,$2,now()) ON CONFLICT(user_id) DO UPDATE SET profession=EXCLUDED.profession,changed_at=EXCLUDED.changed_at RETURNING profession,changed_at",[uid,profession])).rows[0]:current;
  await c.query("UPDATE rv_members SET profession=$3 WHERE kingdom_id=$1 AND user_id=$2",[id,uid,profession]);
  await c.query("INSERT INTO rv_profession_requests(user_id,nonce,kingdom_id,profession,changed_at) VALUES($1,$2,$3,$4,$5)",[uid,nonce,id,profession,row.changed_at]);
  if(changed)await c.query("INSERT INTO rv_audit(kingdom_id,actor_id,action,target) VALUES($1,$2,'profession_selected',$3)",[id,uid,profession]);
  return {result:{profession,changed_at:row.changed_at},kingdom:await ownKingdom(c,uid,id),replayed:false};
 });
}
function buildingInput(body){
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==3||typeof body.kind!=='string'||!Object.hasOwn(BUILDINGS,body.kind)||!Number.isInteger(body.slot)||body.slot<1||body.slot>DEFAULTS.constructionSlots||typeof body.nonce!=='string'||!UUID.test(body.nonce))return null;
 return {kind:body.kind,slot:body.slot,nonce:body.nonce.toLowerCase()};
}
function buildingCost(kind,treasury){
 if(!Object.hasOwn(BUILDINGS,kind))throw problem(400,'invalid_building');
 const costs=BUILDINGS[kind];
 if(Object.entries(costs).some(([resource,cost])=>!Number.isSafeInteger(treasury?.[resource])||treasury[resource]<cost))throw problem(409,'insufficient_resources');
 return costs;
}
async function constructionMember(c,uid,id){
 const actor=(await accountLocks(c,[uid])).get(uid);
 if(!actor?.eligible||!actor.signed_in)throw problem(403,'account_unavailable');
 const realm=(await c.query("SELECT k.id,k.xp,k.governor_id,m.role FROM rv_kingdoms k JOIN rv_members m ON m.kingdom_id=k.id AND m.user_id=$1 AND m.status='citizen' WHERE k.id=$2 AND k.status='active' FOR UPDATE OF k",[uid,id])).rows[0];
 if(!realm)throw problem(404,'kingdom_unavailable');return realm;
}
async function startBuilding(pool,uid,id,body){
 const input=buildingInput(body);if(!input||!validKingdom(id))throw problem(400,'invalid_building');
 const {kind,slot,nonce}=input;
 return transaction(pool,async c=>{
  const realm=await constructionMember(c,uid,id);
  const old=(await c.query('SELECT id,kingdom_id,kind,slot FROM rv_buildings WHERE builder_id=$1 AND nonce=$2',[uid,nonce])).rows[0];
  if(old){if(old.kingdom_id!==realm.id||old.kind!==kind||old.slot!==slot)throw problem(409,'nonce_conflict');return {building_id:old.id,kingdom:await ownKingdom(c,uid,id),replayed:true}}
  if(realm.role!=='governor'||realm.governor_id!==uid)throw problem(403,'governor_required');
  if(!(await c.query('SELECT 1 FROM rv_plots WHERE kingdom_id=$1 AND slot=$2',[id,slot])).rowCount)throw problem(404,'plot_unavailable');
  const existing=(await c.query('SELECT kind,slot,status FROM rv_buildings WHERE kingdom_id=$1',[id])).rows;
  if(existing.some(b=>b.slot===slot))throw problem(409,'plot_occupied');
  if(existing.some(b=>b.kind===kind))throw problem(409,'building_exists');
  if(existing.some(b=>b.status==='building'))throw problem(409,'construction_busy');
  const treasury=(await c.query('SELECT gold,food,wood,stone FROM rv_resources WHERE kingdom_id=$1 FOR UPDATE',[id])).rows[0];
  const costs=buildingCost(kind,treasury),buildingId=randomUUID();
  await c.query("INSERT INTO rv_buildings(id,kingdom_id,slot,kind,builder_id,nonce,build_started_at,ready_at) SELECT $1,$2,$3,$4,$5,$6,ts,ts+($7::int*interval '1 minute') FROM (SELECT clock_timestamp() AS ts) t",[buildingId,id,slot,kind,uid,nonce,DEFAULTS.constructionMinutes]);
  await c.query('UPDATE rv_resources SET wood=wood-$2,stone=stone-$3,version=version+1 WHERE kingdom_id=$1',[id,costs.wood||0,costs.stone||0]);
  for(const [resource,cost] of Object.entries(costs))await c.query("INSERT INTO rv_ledger(id,kingdom_id,resource,delta,reason,operation_id) VALUES($1,$2,$3,$4,'construction',$5)",[randomUUID(),id,resource,-cost,buildingId]);
  await c.query('UPDATE rv_kingdoms SET version=version+1,updated_at=now() WHERE id=$1',[id]);
  await c.query("INSERT INTO rv_audit(kingdom_id,actor_id,action,target) VALUES($1,$2,'construction_started',$3)",[id,uid,buildingId]);
  return {building_id:buildingId,kingdom:await ownKingdom(c,uid,id),replayed:false};
 });
}
async function completeBuilding(pool,uid,id,buildingId,body){
 if(!validKingdom(id)||!validKingdom(buildingId)||!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length)throw problem(400,'invalid_building');
 return transaction(pool,async c=>{
  const realm=await constructionMember(c,uid,id);
  const b=(await c.query('SELECT status,ready_at<=clock_timestamp() AS ready FROM rv_buildings WHERE kingdom_id=$1 AND id=$2 FOR UPDATE',[id,buildingId])).rows[0];
  if(!b)throw problem(404,'building_unavailable');
  if(b.status==='completed')return {building_id:buildingId,kingdom:await ownKingdom(c,uid,id),replayed:true};
  if(!b.ready)throw problem(409,'construction_not_ready');
  await c.query("UPDATE rv_buildings SET status='completed',completed_at=clock_timestamp() WHERE id=$1",[buildingId]);
  const xp=realm.xp+20;
  await c.query('UPDATE rv_kingdoms SET xp=$2,level=$3,version=version+1,updated_at=now() WHERE id=$1',[id,xp,levelForXp(xp)]);
  await c.query("INSERT INTO rv_audit(kingdom_id,actor_id,action,target) VALUES($1,$2,'construction_completed',$3)",[id,uid,buildingId]);
  return {building_id:buildingId,kingdom:await ownKingdom(c,uid,id),replayed:false};
 });
}
function register(app,pool,auth,config=pilotConfig()){
 const guard=(req,res,next)=>allowed(req.user,config)?next():res.status(404).json({error:'roomverse_unavailable'});
 app.get('/api/roomverse/config',auth,(req,res)=>res.json({enabled:allowed(req.user,config)}));
 app.get('/api/roomverse/me',auth,guard,async(req,res)=>res.json({kingdom:await ownKingdom(pool,req.user.id)}));
 app.get('/api/roomverse/kingdoms',auth,guard,async(req,res)=>{try{res.json(await discoverKingdoms(pool,req.user.id,req.query))}catch(e){if(e.status)return res.status(e.status).json({error:e.code});throw e}});

 const handle=fn=>async(req,res)=>{try{await fn(req,res)}catch(e){if(e.status)return res.status(e.status).json({error:e.code});if(e.code==='23505')return res.status(409).json({error:'membership_conflict'});throw e}};
 app.post('/api/roomverse/kingdoms/:id/buildings',auth,guard,handle(async(req,res)=>{const r=await startBuilding(pool,req.user.id,req.params.id,req.body);res.status(r.replayed?200:201).json({building_id:r.building_id,kingdom:r.kingdom})}));
 app.post('/api/roomverse/kingdoms/:id/buildings/:buildingId/complete',auth,guard,handle(async(req,res)=>{const r=await completeBuilding(pool,req.user.id,req.params.id,req.params.buildingId,req.body);res.json({building_id:r.building_id,kingdom:r.kingdom})}));
 app.post('/api/roomverse/kingdoms/:id/profession',auth,guard,handle(async(req,res)=>{const r=await chooseProfession(pool,req.user.id,req.params.id,req.body);res.status(r.replayed?200:201).json({result:r.result,kingdom:r.kingdom})}));
 app.post('/api/roomverse/kingdoms/:id/actions',auth,guard,handle(async(req,res)=>{const r=await gatherResource(pool,req.user.id,req.params.id,req.body);res.status(r.replayed?200:201).json({result:r.result,kingdom:r.kingdom})}));
 app.get('/api/roomverse/kingdoms/:id/ledger',auth,guard,handle(async(req,res)=>res.json(await ownLedger(pool,req.user.id,req.params.id,req.query))));
 app.get('/api/roomverse/applications',auth,guard,handle(async(req,res)=>res.json(await ownApplications(pool,req.user.id))));

 app.get('/api/roomverse/invitations',auth,guard,handle(async(req,res)=>res.json(await ownInvitations(pool,req.user.id,config))));
 app.get('/api/roomverse/kingdoms/:id/invitations',auth,guard,handle(async(req,res)=>res.json(await governorInvitations(pool,req.user.id,req.params.id,config))));
 app.post('/api/roomverse/kingdoms/:id/invitations',auth,guard,handle(async(req,res)=>{const r=await sendInvitation(pool,req.user.id,req.params.id,req.body,config);res.status(r.replayed?200:201).json({invitation:r.invitation})}));
 app.post('/api/roomverse/kingdoms/:id/invitations/:invitationId',auth,guard,handle(async(req,res)=>{const r=await decideInvitation(pool,req.user.id,req.params.id,req.params.invitationId,req.body,config);res.json({invitation:r.invitation})}));
 app.post('/api/roomverse/kingdoms/:id/leave',auth,guard,handle(async(req,res)=>{await leaveKingdom(pool,req.user.id,req.params.id,req.body);res.json({left:true})}));
 app.get('/api/roomverse/kingdoms/:id/applications',auth,guard,handle(async(req,res)=>res.json(await governorApplications(pool,req.user.id,req.params.id,config))));
 app.post('/api/roomverse/kingdoms/:id/applications',auth,guard,handle(async(req,res)=>{const r=await applyCitizenship(pool,req.user.id,req.params.id,req.body,config);res.status(r.replayed?200:201).json({application:r.application})}));
 app.post('/api/roomverse/kingdoms/:id/applications/:applicationId',auth,guard,handle(async(req,res)=>{const r=await decideCitizenship(pool,req.user.id,req.params.id,req.params.applicationId,req.body,config);res.json({application:r.application})}));
 app.post('/api/roomverse/kingdoms',auth,guard,async(req,res)=>{
  try{const result=await foundKingdom(pool,req.user.id,req.body);res.status(result.replayed?200:201).json({kingdom:result.kingdom})}
  catch(e){if(e.status)return res.status(e.status).json({error:e.code});if(e.code==='23505')return res.status(409).json({error:'kingdom_conflict'});throw e}
 });
}
module.exports={BUILDINGS,buildingInput,buildingCost,startBuilding,completeBuilding,professionInput,professionDecision,chooseProfession,gatherInput,gatherReward,gatherResource,ledgerInput,ownLedger,DEFAULTS,LEVELS,EMBLEMS,levelForXp,utcDay,pilotConfig,allowed,migrate,register,foundingInput,kingdomSlug,foundKingdom,ownKingdom,discoveryInput,discoverKingdoms,applicationInput,decisionInput,applyCitizenship,decideCitizenship,leaveInput,leaveKingdom,accountDeleted,invitationInput,invitationDecision,sendInvitation,decideInvitation};
