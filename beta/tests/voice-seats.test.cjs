'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/live-audio-ui.js'),'utf8');
const parts=src.slice(src.indexOf('function voiceMemberProfile('),src.indexOf('const voiceConsentKey='));
function harness(members=[]){
 const doc={activeElement:null};
 const code='const me={id:"me"},t=en=>en,esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll(\'"\',"&quot;"),photoAvatar=p=>"<span data-photo=\\""+esc(p.id)+"\\"></span>",voiceIcon=()=>"<svg></svg>";let voiceStatus="";'+parts+';return {voiceSeatsMarkup,voicePaintSeats,voiceSeatControl}';
 return {...new Function('members','document',code)(members,doc),doc};
}
test('visible remote host and occupied seats use profile controls; own and empty seats keep existing semantics',()=>{
 const h=harness([{id:'host',alias:'Host',has_photo:true},{id:'guest',alias:'Guest'},{id:'me',alias:'You'}]);
 const room={live_host_id:'host',host_alias:'Host',participants:[]},v={peers:[{id:'p1',memberId:'host',role:'host',alias:'Host'},{id:'p2',memberId:'guest',role:'speaker',alias:'Guest'},{id:'p3',memberId:'me',role:'listener',mine:true,alias:'You'}]};
 const html=h.voiceSeatsMarkup(v,room);
 assert.ok(html.includes('data-person="host"'));assert.ok(html.includes('data-person="guest"'));
 assert.ok(!html.includes('data-person="me"'));assert.ok(html.includes('data-wp-seat'));assert.ok(html.includes('wp-seat-indicator'));
});
test('blocked or unavailable profiles never create clickable profile actions',()=>{
 const h=harness([{id:'blocked',blocked:true,alias:'Blocked'}]);
 const html=h.voiceSeatsMarkup({peers:[{id:'p',memberId:'blocked',role:'speaker',alias:'Blocked'}]}, {live_host_id:'unknown',host_alias:'Unknown',participants:[{id:'blocked',has_photo:true}]});
 assert.ok(!html.includes('data-social="view"'));assert.ok(!html.includes('data-photo="blocked"'));
});
test('identical seat state does not replace DOM or disturb focus',()=>{
 const h=harness([{id:'host',alias:'Host'}]),e={live_host_id:'host',host_alias:'Host'},focus={dataset:{person:'host'}};h.doc.activeElement=focus;
 let writes=0,restored=0,markup='';const seats={firstElementChild:{},contains:x=>x===focus,querySelectorAll:()=>[{dataset:{person:'host'},focus:()=>restored++}]};
 Object.defineProperty(seats,'innerHTML',{get:()=>markup,set:s=>{markup=s;writes++}});
 h.voicePaintSeats(seats,null,e);h.voicePaintSeats(seats,null,e);
 assert.equal(writes,1);assert.equal(restored,1);
});
