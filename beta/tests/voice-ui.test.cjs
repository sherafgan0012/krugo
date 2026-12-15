'use strict';
// Mock media tracks to cover device revocation and intentional mute without a real microphone.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const src=readFileSync(path.join(__dirname,'../public/live-audio-ui.js'),'utf8');
const parts=['function voiceMute(','const voiceMicLostText=','function voiceWatchMicrophone(','function voiceQuickButton('].map(prefix=>{const line=src.split('\n').find(l=>l.startsWith(prefix));assert.ok(line,'missing '+prefix);return line}).join('\n');
function harness(){
 const events=[],sender={replaceTrack(track){events.push(['replace',track]);return Promise.resolve()}};
 const v={stream:null,links:new Map([['peer',{pc:{getTransceivers:()=>[{receiver:{track:{kind:'audio'}},sender}]}}]])};
 const build=new Function('v','events',`
 let voice=v,voiceStatus='';
 const voiceCurrent=x=>voice===x,voicePaint=()=>events.push(['paint']),t=en=>en,esc=String,voiceIcon=()=>'<svg></svg>';
 ${parts}
 return {voiceMute,voiceWatchMicrophone,voiceQuickButton,status:()=>voiceStatus,leave:()=>{voice=null}};
 `);
 return {...build(v,events),v,events};
}
function track(){
 const listeners=[];
 return {readyState:'live',addEventListener(type,fn){assert.equal(type,'ended');listeners.push(fn)},stop(){this.readyState='ended';for(const fn of listeners)fn()},end(){this.stop()}};
}
const stream=(...tracks)=>({getTracks:()=>tracks,getAudioTracks:()=>tracks});
test('external microphone disconnection clears local state, sender track, and paints recovery',()=>{
 const h=harness(),a=track(),s=stream(a);h.v.stream=s;h.voiceWatchMicrophone(h.v,s);a.end();
 assert.equal(h.v.stream,null);assert.deepEqual(h.events,[['replace',null],['paint']]);assert.ok(h.status().includes('Microphone disconnected'));
});
test('intentional mute never masquerades as an external device failure',()=>{
 const h=harness(),a=track(),s=stream(a);h.v.stream=s;h.voiceWatchMicrophone(h.v,s);h.voiceMute(h.v);
 assert.equal(h.v.stream,null);assert.equal(h.status(),'');assert.deepEqual(h.events,[['replace',null]]);
});
test('ended track from old session cannot mute the replacement stream',()=>{
 const h=harness(),a=track(),b=track(),s=stream(a),next=stream(b);h.v.stream=s;h.voiceWatchMicrophone(h.v,s);h.v.stream=next;h.voiceWatchMicrophone(h.v,next);a.end();
 assert.equal(h.v.stream,next);assert.deepEqual(h.events,[]);h.leave();b.end();assert.deepEqual(h.events,[]);
});
test('multi-track stream stays active until its final audio track ends',()=>{
 const h=harness(),a=track(),b=track(),s=stream(a,b);h.v.stream=s;h.voiceWatchMicrophone(h.v,s);a.end();assert.equal(h.v.stream,s);b.end();assert.equal(h.v.stream,null);
});
test('microphone quick control exposes its pressed state without changing the sound button',()=>{
 const h=harness();assert.ok(h.voiceQuickButton('mic','Mute','mic',true).includes('aria-pressed="true"'));assert.ok(h.voiceQuickButton('mic','Enable','mic',false).includes('aria-pressed="false"'));assert.ok(!h.voiceQuickButton('sound','Sound','headphones',true).includes('aria-pressed'));
});
