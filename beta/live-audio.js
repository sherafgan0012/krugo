'use strict';
// A single-instance, bounded, in-memory signaling pilot. No media or SDP is written to the database.
const crypto=require('node:crypto'),{validId}=require('./live-community');
const MAX_PEERS=6,MAX_ROOMS=10,TTL=25000;
function validSignal(v){if(!v||typeof v!=='object'||Array.isArray(v))return false;if(v.type==='offer'||v.type==='answer')return typeof v.sdp==='string'&&v.sdp.length>0&&v.sdp.length<=18000&&v.sdp.startsWith('v=0');if(v.type==='ice')return typeof v.candidate==='string'&&v.candidate.length<=1024&&(v.sdpMid===null||typeof v.sdpMid==='string'&&v.sdpMid.length<=32)&&(v.sdpMLineIndex===null||Number.isInteger(v.sdpMLineIndex)&&v.sdpMLineIndex>=0&&v.sdpMLineIndex<=4);return false}
function register(app,pool,auth){
 const rooms=new Map();
 function prune(){const now=Date.now();for(const [id,r] of rooms){for(const [key,p] of r.peers)if(now-p.last>TTL)r.peers.delete(key);for(const p of r.peers.values())p.queue=p.queue.filter(x=>now-x.at<TTL&&r.peers.has(x.from));if(!r.peers.size)rooms.delete(id)}}
 const cleanup=setInterval(prune,5000);cleanup.unref();
 function guard(req,res,next){if(!req.user.persistent||!validId(req.params.id))return res.status(403).json({error:'Registered test members only'});next()}
 async function allowed(id,uid){
  const q=await pool.query("SELECT e.host,u.id,COALESCE(NULLIF(u.display_name,''),u.alias) AS alias,NOT EXISTS(SELECT 1 FROM beta_blocks b WHERE (b.user_id=$2 AND b.target_id=u.id) OR (b.target_id=$2 AND b.user_id=u.id)) AS compatible FROM beta_events e JOIN beta_users h ON h.id=e.host JOIN beta_members m ON m.event_id=e.id JOIN beta_users u ON u.id=m.user_id WHERE e.id=$1 AND e.live_topic IS NOT NULL AND e.deleted_at IS NULL AND e.live_ended_at IS NULL AND e.live_ends_at>now() AND h.account_deleted_at IS NULL AND h.suspended_at IS NULL AND u.account_deleted_at IS NULL AND u.suspended_at IS NULL AND u.username IS NOT NULL AND u.expires>now() AND NOT EXISTS(SELECT 1 FROM beta_blocks b WHERE (b.user_id=$2 AND b.target_id=e.host) OR (b.target_id=$2 AND b.user_id=e.host))",[id,uid]);
  if(!q.rows.some(x=>x.id===uid))return null;
  return {host:q.rows[0].host,all:new Map(q.rows.map(x=>[x.id,x])),visible:new Set(q.rows.filter(x=>x.compatible).map(x=>x.id))}
 }
 function getPeer(req,r){const p=r?.peers.get(req.body?.session);return p?.uid===req.user.id?p:null}
 function cleanRoom(r,a){for(const [id,p] of r.peers)if(!a.all.has(p.uid))r.peers.delete(id)}
 function snapshot(r,p,a){const peers=[...r.peers.values()].filter(x=>a.visible.has(x.uid)).map(x=>({id:x.id,memberId:x.uid,alias:a.all.get(x.uid).alias,role:x.uid===a.host?'host':x.role,requested:x.requested,videoConsent:x.videoConsent===true,camera:x.uid===a.host&&x.camera===true,mine:x.id===p.id}));const allowedIds=new Set(peers.map(x=>x.id));const signals=p.queue.filter(x=>allowedIds.has(x.from)).map(({from,signal})=>({from,signal}));p.queue=[];return {session:p.id,peers,signals}}
 app.post('/api/live/audio/:id/join',auth,guard,async(req,res)=>{
  if(req.body?.consent!==true||req.body?.synthetic!==true)return res.status(403).json({error:'Confirm the audio test and peer-network privacy notice'});
  const a=await allowed(req.params.id,req.user.id);if(!a)return res.status(403).json({error:'Join an active live room first'});prune();
  let r=rooms.get(req.params.id);if(!r){if(rooms.size>=MAX_ROOMS)return res.status(409).json({error:'Audio pilot is full'});r={peers:new Map()};rooms.set(req.params.id,r)}
  cleanRoom(r,a);for(const [key,p] of r.peers)if(p.uid===req.user.id)r.peers.delete(key);
  if(r.peers.size>=MAX_PEERS)return res.status(409).json({error:'Audio is full (6 connections)'});
  const p={id:crypto.randomUUID(),uid:req.user.id,last:Date.now(),role:'listener',requested:false,videoConsent:req.body?.videoConsent===true,camera:false,queue:[],rateAt:Date.now(),rate:0};r.peers.set(p.id,p);res.json(snapshot(r,p,a))
 });
 app.post('/api/live/audio/:id/leave',auth,guard,(req,res)=>{const r=rooms.get(req.params.id),p=getPeer(req,r);if(p)r.peers.delete(p.id);prune();res.json({ok:true})});
 for(const action of ['sync','signal','role'])app.post('/api/live/audio/:id/'+action,auth,guard,async(req,res)=>{
  prune();const r=rooms.get(req.params.id),p=getPeer(req,r);if(!p)return res.status(409).json({error:'Audio session expired'});
  const a=await allowed(req.params.id,req.user.id);if(!a){r.peers.delete(p.id);return res.status(403).json({error:'Audio room ended or unavailable'})}
  cleanRoom(r,a);if(!r.peers.has(p.id))return res.status(409).json({error:'Audio session expired'});p.last=Date.now();
  if(action==='sync')return res.json(snapshot(r,p,a));
  if(action==='signal'){const target=r.peers.get(req.body?.to),v=req.body?.signal;if(!target||target===p||!a.visible.has(target.uid)||!validSignal(v))return res.status(400).json({error:'Signal unavailable'});if(Date.now()-p.rateAt>60000){p.rateAt=Date.now();p.rate=0}if(++p.rate>120||target.queue.length>=100)return res.status(429).json({error:'Audio signaling busy'});const signal=v.type==='ice'?{type:'ice',candidate:v.candidate,sdpMid:v.sdpMid,sdpMLineIndex:v.sdpMLineIndex}:{type:v.type,sdp:v.sdp};target.queue.push({from:p.id,signal,at:Date.now()});return res.json({ok:true})}
  const choice=req.body?.action;
  if(choice==='camera_on'||choice==='camera_off'){if(p.uid!==a.host||!p.videoConsent)return res.status(403).json({error:'Host camera consent required'});p.camera=choice==='camera_on'}
  else if(choice==='request'||choice==='withdraw'){if(p.uid===a.host||p.role==='speaker')return res.status(409).json({error:'Already a speaker'});p.requested=choice==='request'}
  else if(choice==='approve'||choice==='revoke'){const target=r.peers.get(req.body?.target);if(p.uid!==a.host||!target||target===p||!a.visible.has(target.uid))return res.status(403).json({error:'Host permission required'});if(choice==='approve'){if(!target.requested||[...r.peers.values()].some(x=>x.role==='speaker'&&x!==target))return res.status(409).json({error:'One guest speaker maximum'});target.role='speaker';target.requested=false}else{target.role='listener';target.requested=false}}
  else return res.status(400).json({error:'Unknown speaker action'});res.json(snapshot(r,p,a))
 });
}
module.exports={register,validSignal,MAX_PEERS,MAX_ROOMS};
