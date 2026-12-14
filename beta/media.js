'use strict';
// Private beta: synthetic/non-identifying images only. No original files are stored.
const sharp=require('sharp');
const MAX_BYTES=150*1024;
const sizes={cover:[1200,400],liveCover:[600,800],avatar:[256,256]};
let decoding=0;
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,70}$/.test(x);
async function normalize(value,kind){
 if(value===null)return null;
 if(typeof value!=='string'||value.length>Math.ceil(MAX_BYTES/3)*4+24||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Use a prepared JPEG image');
 const input=Buffer.from(value.split(',')[1],'base64');
 if(input.length<4||input.length>MAX_BYTES||input[0]!==0xff||input[1]!==0xd8||input[2]!==0xff)throw Error('Invalid JPEG or image exceeds 150 KB');
 const [width,height]=sizes[kind];
 if(decoding>=2)throw Error('Image processor busy');decoding++;try{
 const image=sharp(input,{limitInputPixels:1500000,failOn:'error'});
 const m=await image.metadata();
 if(m.format!=='jpeg'||m.width!==width||m.height!==height||m.pages>1)throw Error('Image dimensions or format invalid');
 const output=await image.rotate().resize(width,height,{fit:'fill'}).jpeg({quality:79,mozjpeg:true}).toBuffer();
 if(output.length>MAX_BYTES)throw Error('Image too large after compression');
 return output;
 }finally{decoding--}
}
async function migrate(pool){await pool.query('ALTER TABLE beta_users ADD COLUMN IF NOT EXISTS photo_jpeg bytea; ALTER TABLE beta_events ADD COLUMN IF NOT EXISTS cover_jpeg bytea')}
function register(app,pool,auth){
 const attempts=new Map();let processing=0;
 const allow=id=>{let now=Date.now();if(attempts.size>2000)attempts.clear();let a=attempts.get(id);if(!a||now-a.start>60000)a={start:now,n:0};a.n++;attempts.set(id,a);return a.n<=8};
 const block="NOT EXISTS(SELECT 1 FROM beta_blocks b WHERE (b.user_id=$2 AND b.target_id=u.id) OR (b.target_id=$2 AND b.user_id=u.id))";
 const send=(res,q)=>{if(!q.rows[0]?.image)return res.status(404).end();res.set({'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}).send(q.rows[0].image)};
 app.get('/api/media/avatar/:id',auth,async(req,res)=>{if(!validId(req.params.id))return res.status(404).end();send(res,await pool.query("SELECT u.photo_jpeg AS image FROM beta_users u WHERE u.id=$1 AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND (u.username IS NOT NULL OR u.expires>now()) AND "+block,[req.params.id,req.user.id]))});
 app.get('/api/media/cover/:id',auth,async(req,res)=>{if(!validId(req.params.id))return res.status(404).end();send(res,await pool.query("SELECT e.cover_jpeg AS image FROM beta_events e JOIN beta_users u ON u.id=e.host WHERE e.id=$1 AND e.deleted_at IS NULL AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND "+block,[req.params.id,req.user.id]))});
 function update(kind){return async(req,res)=>{
  const uid=req.user.id,id=req.params.id,b=req.body||{};
  if(kind==='cover'&&!validId(id))return res.status(400).json({error:'Invalid activity'});
  if(!Object.hasOwn(b,'image')||(b.image!==null&&b.synthetic!==true))return res.status(400).json({error:'Confirm synthetic or non-identifying test image only'});
  if(!allow(uid)||processing>=2)return res.status(429).json({error:'Try again in a minute'});
  let bytes;processing++;try{let format=kind;if(kind==='cover'){const q=await pool.query('SELECT live_topic FROM beta_events WHERE id=$1 AND host=$2 AND deleted_at IS NULL',[id,uid]);if(!q.rowCount)return res.status(403).json({error:'Only the host can edit the activity cover'});if(q.rows[0].live_topic)format='liveCover'}bytes=await normalize(b.image,format)}catch{return res.status(400).json({error:'Invalid or oversized test image'})}finally{processing--}
  if(kind==='avatar'){const q=await pool.query('UPDATE beta_users SET photo_jpeg=$1 WHERE id=$2 AND suspended_at IS NULL AND account_deleted_at IS NULL RETURNING id',[bytes,uid]);if(!q.rowCount)return res.status(403).json({error:'Account unavailable'});}
  else{const q=await pool.query('UPDATE beta_events SET cover_jpeg=$1 WHERE id=$2 AND host=$3 AND deleted_at IS NULL AND (completed_at IS NULL OR $1::bytea IS NULL) RETURNING id',[bytes,id,uid]);if(!q.rowCount)return res.status(403).json({error:'Only the host can edit the activity cover'});}
  res.json({ok:true});
 }}
 app.post('/api/media/avatar',auth,update('avatar'));
 app.post('/api/media/cover/:id',auth,update('cover'));
 // Report a cover even before joining; moderation is handled in the existing report queue.
 app.post('/api/media/cover/:id/report',auth,async(req,res)=>{if(!validId(req.params.id))return res.status(400).json({error:'Invalid activity'});let q=await pool.query("INSERT INTO beta_reports(event_id,reporter,target_id,reason) SELECT e.id,$2,e.host,'inappropriate cover image' FROM beta_events e WHERE e.id=$1 AND e.host<>$2 AND e.deleted_at IS NULL AND e.cover_jpeg IS NOT NULL ON CONFLICT(event_id,reporter,target_id) DO UPDATE SET reason=excluded.reason,created_at=now(),moderation_status='pending' RETURNING event_id",[req.params.id,req.user.id]);if(!q.rowCount)return res.status(404).json({error:'Cover unavailable'});res.json({ok:true})});
}
module.exports={migrate,register,normalize};
