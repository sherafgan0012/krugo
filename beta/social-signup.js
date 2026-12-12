'use strict';
const crypto=require('node:crypto'),{username,validPassword,passwordHash}=require('./accounts');
const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
const cookieName=p=>'krugo_'+p+'_signup';
function cookieOpts(p){return {httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/api/'+p+'-id',maxAge:600000}}
function pendingToken(req,p){return (req.headers.cookie||'').match(new RegExp('(?:^|;\\s*)'+cookieName(p)+'=([a-f0-9]{64})(?:;|$)'))?.[1]}
function table(p){if(!['telegram','yandex'].includes(p))throw Error('Invalid provider');return 'beta_'+p+'_links'}
async function migrate(pool){await pool.query("CREATE TABLE IF NOT EXISTS beta_social_signups(token_hash text PRIMARY KEY,provider text NOT NULL CHECK(provider IN ('telegram','yandex')),subject_hash text NOT NULL,expires timestamptz NOT NULL); CREATE INDEX IF NOT EXISTS beta_social_signup_expiry ON beta_social_signups(expires)")}
async function prepare(db,p,sub){const links=table(p);await db.query('SELECT pg_advisory_xact_lock(735104)');if(process.env.PILOT_REGISTRATION==='closed')return {result:'full'};const linked=await db.query('SELECT 1 FROM '+links+' WHERE subject_hash=$1',[sub]);if(linked.rowCount)return {result:'failed'};const n=await db.query('SELECT count(*)::int AS n FROM beta_users WHERE account_deleted_at IS NULL AND (username IS NOT NULL OR expires>now())');if(n.rows[0].n>=Math.min(100,Math.max(1,Number(process.env.PILOT_ACCOUNT_CAP)||50)))return {result:'full'};const token=crypto.randomBytes(32).toString('hex');await db.query('DELETE FROM beta_social_signups WHERE expires<=now()');await db.query("INSERT INTO beta_social_signups(token_hash,provider,subject_hash,expires) VALUES($1,$2,$3,now()+interval '10 minutes')",[hash(token),p,sub]);return {result:'signup',token}}
function issue(res,p,token){res.cookie(cookieName(p),token,cookieOpts(p))}
async function pending(pool,req,p){const token=pendingToken(req,p);if(!token)return false;const q=await pool.query('SELECT 1 FROM beta_social_signups WHERE token_hash=$1 AND provider=$2 AND expires>now()',[hash(token),p]);return !!q.rowCount}
function register(app,pool,p,config,limit){const links=table(p);let concurrent=0;
 app.post('/api/'+p+'-id/signup-cancel',async(req,res)=>{const token=pendingToken(req,p);if(token)await pool.query('DELETE FROM beta_social_signups WHERE token_hash=$1 AND provider=$2',[hash(token),p]);res.clearCookie(cookieName(p),{...cookieOpts(p),maxAge:undefined});res.json({ok:true})});
 app.post('/api/'+p+'-id/signup',async(req,res)=>{
  const token=pendingToken(req,p),name=username(req.body?.username),pass=req.body?.password;
  if(!config()||!token)return res.status(403).json({error:'Verification expired or unavailable. Sign in with the provider again.'});
  if(!name||name==='nova'||!validPassword(pass))return res.status(400).json({error:'Choose an available username (3–24 characters) and a password of 12–128 characters.'});
  if(req.body?.adult!==true||req.body?.synthetic!==true||req.body?.consent!==true||req.body?.eligible!==true)return res.status(403).json({error:'Confirm eligibility, consent and technical test rules.'});
  if(!limit('signup:'+req.ip)||concurrent>=2)return res.status(429).json({error:'Try again later'});
  concurrent++;let db;
  try{
   const pending=await pool.query('SELECT 1 FROM beta_social_signups WHERE token_hash=$1 AND provider=$2 AND expires>now()',[hash(token),p]);
   if(!pending.rowCount)return res.status(403).json({error:'Verification expired. Sign in with the provider again.'});
   const pw=await passwordHash(pass);db=await pool.connect();await db.query('BEGIN');await db.query('SELECT pg_advisory_xact_lock(735104)');
   const q=await db.query('SELECT subject_hash FROM beta_social_signups WHERE token_hash=$1 AND provider=$2 AND expires>now() FOR UPDATE',[hash(token),p]);
   const fail=async(status,error)=>{await db.query('ROLLBACK');return res.status(status).json({error})};
   if(!q.rowCount||!config())return await fail(403,'Verification expired. Sign in with the provider again.');
   if(process.env.PILOT_REGISTRATION==='closed')return await fail(409,'Pilot registration is closed or full');
   const n=await db.query('SELECT count(*)::int AS n FROM beta_users WHERE account_deleted_at IS NULL AND (username IS NOT NULL OR expires>now())');
   if(n.rows[0].n>=Math.min(100,Math.max(1,Number(process.env.PILOT_ACCOUNT_CAP)||50)))return await fail(409,'Pilot registration is closed or full');
   const sub=q.rows[0].subject_hash;
   const linked=await db.query('SELECT 1 FROM '+links+' WHERE subject_hash=$1',[sub]);
   if(linked.rowCount)return await fail(409,'This identity is already linked. Sign in again.');
   const t=crypto.randomBytes(32).toString('hex'),id=crypto.randomUUID(),alias='Tester-'+crypto.randomBytes(3).toString('hex');
   const u=await db.query("INSERT INTO beta_users(id,alias,token_hash,expires,username,password_hash) VALUES($1,$2,$3,now()+interval '30 days',$4,$5) ON CONFLICT DO NOTHING RETURNING id,alias",[id,alias,hash(t),name,pw]);
   if(!u.rowCount)return await fail(409,'Username unavailable');
   const link=await db.query('INSERT INTO '+links+'(subject_hash,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING user_id',[sub,id]);
   if(!link.rowCount)return await fail(409,'This identity is already linked. Sign in again.');
   await db.query('DELETE FROM beta_social_signups WHERE provider=$1 AND subject_hash=$2',[p,sub]);await db.query('COMMIT');
   res.clearCookie(cookieName(p),{...cookieOpts(p),maxAge:undefined});
   res.cookie('krugo_beta',t,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',maxAge:30*86400000,path:'/'}).json({id,alias,persistent:true,new_account:true});
  }catch(e){if(db)await db.query('ROLLBACK').catch(()=>{});console.error('Social signup:',e.code||e.name);return res.status(500).json({error:'Registration failed. Try again.'})}finally{db?.release();concurrent--}
 });
}
module.exports={migrate,prepare,issue,register,pending,pendingToken,cookieOpts};
