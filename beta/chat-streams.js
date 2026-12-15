'use strict';
// Same-origin invalidations only. No chat content, user IDs or unread counts are sent.
// Polling remains authoritative when streams are unavailable or another process writes.
const channelKey=(scope,id,uid)=>JSON.stringify(scope==='group'?['group',id]:['private',...[id,uid].sort()]);
function createChatStreams(pool,options={}){
 const channels=new Map(),counts=new Map(),max=options.max||200,perUser=options.perUser||3;
 let total=0;
 const setTimer=options.setTimeout||setTimeout,clearTimer=options.clearTimeout||clearTimeout;
 const setRepeat=options.setInterval||setInterval,clearRepeat=options.clearInterval||clearInterval;
 const alive=s=>!s.closed&&!s.res.destroyed&&!s.res.writableEnded;
 function remove(channel,s){
  if(s.closed)return;s.closed=true;
  clearRepeat(s.heartbeat);clearTimer(s.expiry);channel.subscribers.delete(s);
  total--;const n=(counts.get(s.uid)||1)-1;if(n)counts.set(s.uid,n);else counts.delete(s.uid);
  if(!channel.subscribers.size){clearTimer(channel.timer);channels.delete(channel.key)}
 }
 function end(channel,s){remove(channel,s);if(!s.res.writableEnded&&!s.res.destroyed)s.res.end()}
 function write(channel,s,body){if(!alive(s))return;try{if(!s.res.write(body))end(channel,s)}catch{end(channel,s)}}
 async function permitted(s,senders){
  const common="SELECT 1 FROM beta_users u WHERE u.id=$1 AND u.token_hash=$2 AND u.expires>now() AND u.suspended_at IS NULL AND u.account_deleted_at IS NULL AND ";
  if(s.scope==='group'){
   const q=await pool.query(common+"EXISTS (SELECT 1 FROM beta_members m JOIN beta_events e ON e.id=m.event_id WHERE m.user_id=u.id AND m.event_id=$3 AND e.deleted_at IS NULL) AND EXISTS (SELECT 1 FROM unnest($4::text[]) AS actor(id) WHERE NOT EXISTS (SELECT 1 FROM beta_blocks b WHERE (b.user_id=u.id AND b.target_id=actor.id) OR (b.target_id=u.id AND b.user_id=actor.id)))",[s.uid,s.tokenHash,s.id,senders]);
   return q.rowCount>0;
  }
  const q=await pool.query(common+"EXISTS (SELECT 1 FROM beta_users p JOIN beta_connections c ON c.low_id=LEAST(u.id,p.id) AND c.high_id=GREATEST(u.id,p.id) AND c.status='accepted' WHERE p.id=$3 AND p.suspended_at IS NULL AND p.account_deleted_at IS NULL AND (p.username IS NOT NULL OR p.expires>now())) AND NOT EXISTS (SELECT 1 FROM beta_blocks b WHERE (b.user_id=u.id AND b.target_id=$3) OR (b.target_id=u.id AND b.user_id=$3))",[s.uid,s.tokenHash,s.id]);
  return q.rowCount>0;
 }
 function schedule(channel){
  if(channel.timer||channel.running||!channel.pending.size||!channel.subscribers.size)return;
  channel.timer=setTimer(()=>{channel.timer=null;flush(channel).catch(()=>{})},200);
 }
 async function flush(channel){
  if(channel.running||channels.get(channel.key)!==channel)return;
  channel.running=true;
  const senders=[...channel.pending];channel.pending.clear();
  try{
   // Sequential checks bound database concurrency on a small free-tier pool.
   for(const s of [...channel.subscribers]){
    if(!alive(s)){remove(channel,s);continue}
    try{if(await permitted(s,senders)&&alive(s))write(channel,s,'event: chat\ndata: 1\n\n')}
    catch{ /* fall back to ordinary polling; no data on failed authorization */ }
   }
  }finally{channel.running=false;schedule(channel)}
 }
 function open(scope,id,uid,tokenHash,res){
  if(total>=max||(counts.get(uid)||0)>=perUser)return res.status(429).json({error:'Too many open chat streams'});
  const key=channelKey(scope,id,uid);let channel=channels.get(key);
  if(!channel){channel={key,subscribers:new Set(),pending:new Set(),timer:null,running:false};channels.set(key,channel)}
  const s={scope,id,uid,tokenHash,res,closed:false};channel.subscribers.add(s);total++;counts.set(uid,(counts.get(uid)||0)+1);
  res.on('close',()=>remove(channel,s));
  s.heartbeat=setRepeat(()=>write(channel,s,': heartbeat\n\n'),15000);
  s.expiry=setTimer(()=>end(channel,s),60000);
  try{res.set({'Content-Type':'text/event-stream','Cache-Control':'no-store, no-transform','X-Accel-Buffering':'no'});res.flushHeaders();write(channel,s,'retry: 2000\n: connected\n\n')}
  catch{end(channel,s)}
 }
 function signal(scope,id,uid){
  const channel=channels.get(channelKey(scope,id,uid));if(!channel)return;
  if(channel.pending.size<100)channel.pending.add(uid);
  schedule(channel);
 }
 function register(app,auth,member,targetCheck,connected,sessionHash){
  app.get('/api/events/:id/chat-stream',auth,member,(req,res)=>open('group',req.params.id,req.user.id,sessionHash(req),res));
  app.get('/api/people/:person/chat-stream',auth,targetCheck,connected,(req,res)=>open('private',req.params.person,req.user.id,sessionHash(req),res));
 }
 return {register,signal,open,stats:()=>({total,channels:channels.size})};
}
module.exports={channelKey,createChatStreams};
