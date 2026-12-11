'use strict';
const sharp=require('sharp');
const iconSvg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#15171c"/><g transform="translate(256 256) scale(.74) translate(-256 -256)"><rect x="104" y="104" width="304" height="304" rx="76" fill="#ffac70"/><path d="M183 169h36v101l66-72h49l-72 76 76 77h-50l-69-70v70h-36z" fill="#26180f"/><circle cx="337" cy="339" r="13" fill="#26180f"/></g></svg>');
const icons=new Map();
async function migrate(pool){await pool.query("CREATE TABLE IF NOT EXISTS beta_pilot_feedback(user_id text PRIMARY KEY REFERENCES beta_users(id),rating int NOT NULL CHECK(rating BETWEEN 1 AND 5),category text NOT NULL CHECK(category IN ('bug','idea','experience')),comment text NOT NULL,updated_at timestamptz NOT NULL DEFAULT now())")}
function register(app,pool,auth){
 app.get(['/app-icon-192.png','/app-icon-512.png'],async(req,res)=>{const size=req.path.includes('192')?192:512;if(!icons.has(size))icons.set(size,await sharp(iconSvg).resize(size,size).png().toBuffer());res.type('png').send(icons.get(size))});
 app.get('/api/pilot-feedback',auth,async(req,res)=>{const q=await pool.query('SELECT rating,category,comment,updated_at FROM beta_pilot_feedback WHERE user_id=$1',[req.user.id]);res.json({feedback:q.rows[0]||null})});
 app.post('/api/pilot-feedback',auth,async(req,res)=>{const b=req.body||{},comment=typeof b.comment==='string'?b.comment.trim():'';if(!Number.isInteger(b.rating)||b.rating<1||b.rating>5||!['bug','idea','experience'].includes(b.category)||!comment||comment.length>600||b.synthetic!==true)return res.status(400).json({error:'Choose a rating and category, enter up to 600 characters and confirm test-only content.'});await pool.query("INSERT INTO beta_pilot_feedback(user_id,rating,category,comment) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO UPDATE SET rating=excluded.rating,category=excluded.category,comment=excluded.comment,updated_at=now()",[req.user.id,b.rating,b.category,comment]);res.json({ok:true})});
}
module.exports={migrate,register};
