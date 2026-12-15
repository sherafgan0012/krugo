'use strict';
// Separate opt-in game view. All balances and progression come from the API.
let rvState=null;
const rvEmblems={oak:['Oak','Дуб','M12 3 6 11h3l-5 5h6v5h4v-5h6l-5-5h3z'],sun:['Sun','Солнце','M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8z'],mountain:['Mountain','Гора','M2 20 9 6l4 8 3-5 6 11zM7 10l2 3 2-3'],wave:['Wave','Волна','M2 9c4-5 7-5 10 0s6 5 10 0M2 15c4-5 7-5 10 0s6 5 10 0M2 20h20'],star:['Star','Звезда','m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z'],tower:['Tower','Башня','M5 3h4v4h6V3h4v7l-2 2v9H7v-9l-2-2zM10 21v-6h4v6']};
const rvResources={gold:['Gold','Золото','M12 3 21 8v8l-9 5-9-5V8zM12 3v18M3 8l9 5 9-5'],food:['Food','Еда','M12 22V2M12 8C7 8 4 5 4 3c5 0 8 2 8 5m0 6c5 0 8-3 8-5-5 0-8 2-8 5m0 5C7 19 4 16 4 14c5 0 8 2 8 5'],wood:['Wood','Дерево','M6 4h12v16H6zM9 8h6m-6 4h6m-6 4h6'],stone:['Stone','Камень','M3 17 6 7l8-4 7 8-3 9H7zM6 7l8 6 7-2M14 13l4 7']};
const rvLevels=[[0,'Settlement','Поселение'],[100,'Village','Деревня'],[300,'Town','Городок'],[750,'City','Город'],[1500,'Kingdom','Королевство'],[3000,'Civilization','Цивилизация']];
function rvReset(){rvState=null}
function rvEnsure(){
 if(!me?.persistent){rvReset();return null}
 if(rvState?.owner!==me.id)rvState={owner:me.id,access:null,configBusy:false,status:'idle',kingdom:null,room:null,draft:{name:'',description:'',visibility:'invite',language:lang,emblem:'oak',attach:false},attempt:null,submitting:false,error:'',discovery:null};
 return rvState;
}
const rvCurrent=s=>!!s&&rvState===s&&me?.id===s.owner;
const rvOnPage=()=>tab==='profile'&&profileSection==='roomverse';
function rvGlyph(path){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'}
function rvShield(emblem){const preset=Object.hasOwn(rvEmblems,emblem)?rvEmblems[emblem]:rvEmblems.oak;return '<span class="rv-shield">'+rvGlyph(preset[2])+'</span>'}
function rvRoomSlot(e){return e?.live_topic&&e.host&&e.joined?'<div data-rv-slot="room" data-rv-room="'+esc(e.id)+'" hidden></div>':''}
function rvPaintEntries(){
 const enabled=rvState?.access===true&&rvState.owner===me?.id;
 for(const el of document.querySelectorAll('[data-rv-slot]')){
  el.hidden=!enabled;
  const room=el.dataset.rvRoom,html=enabled?'<button type="button" class="rv-entry" data-rv-open '+(room?'data-rv-room="'+esc(room)+'"':'')+'>'+rvShield('tower')+'<span><b>ROOMVERSE</b><small>'+t('Your permanent civilization','Ваша постоянная цивилизация')+'</small></span><span aria-hidden="true">›</span></button>':'';
  if(el.innerHTML!==html)el.innerHTML=html;
 }
}
async function rvConfig(s){
 if(s.configBusy||s.access!==null)return;
 s.configBusy=true;
 try{const data=await api('/roomverse/config');if(rvCurrent(s)){s.access=data?.enabled===true;rvPaintEntries();if(rvOnPage())rvMount()}}
 catch{if(rvCurrent(s)){s.access=null;if(rvOnPage()){s.status='error';s.error='network';rvPaint()}}}
 finally{s.configBusy=false}
}
function rvMount(){
 const s=rvEnsure();if(!s)return;
 rvPaintEntries();
 const relevant=rvOnPage()||(tab==='profile'&&profileSection==='home')||(tab==='chats'&&active&&get(active)?.host&&get(active)?.live_topic);
 if(!relevant)return;
 if(s.access===null){rvConfig(s);return}
 if(rvOnPage()&&s.access===true&&s.status==='loading'&&!s.loadBusy)rvLoad(s);
}
function rvError(code){
 const labels={invalid_kingdom:['Check your kingdom name, description and options.','Проверьте название, описание и настройки королевства.'],room_host_required:['The room is no longer available for linking. Uncheck the room option and try again.','Комната недоступна для привязки. Снимите отметку привязки и повторите.'],room_already_linked:['This room already has a linked kingdom.','У комнаты уже есть королевство.'],already_citizen:['You already belong to a kingdom. Refresh your kingdom.','Вы уже состоите в королевстве. Обновите данные.'],citizenship_cooldown:['Please wait 24 hours after leaving your previous kingdom.','После выхода из королевства подождите 24 часа.'],roomverse_unavailable:['The private pilot is unavailable.','Закрытый тест недоступен.'],account_unavailable:['Sign in again to continue.','Войдите снова, чтобы продолжить.'],nonce_conflict:['This request has changed. Refresh your kingdom before retrying.','Запрос изменился. Обновите данные королевства.'],kingdom_conflict:['Your kingdom state changed. Refresh and try again.','Данные королевства изменились. Обновите и повторите.']};
 const pair=labels[code]||['Could not complete the request. Check your connection and try again.','Не удалось выполнить запрос. Проверьте соединение и повторите.'];return t(pair[0],pair[1]);
}
function rvDiscoveryState(){return {query:'',rows:[],cursor:null,status:'idle',request:0,retryMore:false}}
function rvDiscoveryMerge(previous,incoming){
 const seen=new Set(),rows=[];
 for(const item of [...previous,...incoming]){if(!item||typeof item.id!=='string'||seen.has(item.id))continue;seen.add(item.id);rows.push(item)}
 return rows;
}
function rvDiscoveryURL(query,cursor){
 return '/roomverse/kingdoms?q='+encodeURIComponent(query)+'&limit=20'+(cursor?'&after='+encodeURIComponent(cursor):'');
}
function rvDiscoveryButton(){return '<button type="button" class="rv-refresh rv-discover-button" data-rv-discover>'+t('Discover public kingdoms','Найти открытые королевства')+' ›</button>'}
function rvDiscoveryHTML(d){
 const label=t('Find public kingdoms','Поиск открытых королевств');
 const results=d.rows.map(k=>'<article class="rv-kingdom-card">'+rvShield(k.emblem)+'<div><h2>'+esc(k.name||'')+'</h2>'+(k.description?'<p>'+esc(k.description)+'</p>':'')+'<small>'+t('Level','Уровень')+' '+Math.min(6,Math.max(1,Number(k.level)||1))+' · '+Math.max(0,Math.min(50,Number(k.citizens)||0))+' '+t('citizens','граждан')+'</small></div></article>').join('');
 const status=d.status==='loading'?'<p role="status">'+t('Searching…','Поиск…')+'</p>':d.status==='error'?'<p role="alert">'+t('Search failed. Try again.','Не удалось выполнить поиск. Повторите.')+'</p><button type="button" class="rv-refresh" data-rv-discover-retry>'+t('Try again','Повторить')+'</button>':!d.rows.length?'<p role="status">'+t('No public kingdoms found.','Открытых королевств не найдено.')+'</p>':'';
 return '<h1>'+label+'</h1><p class="rv-note">'+t('Browse public kingdoms. Citizenship requests are not available yet.','Просматривайте открытые королевства. Заявки на гражданство пока недоступны.')+'</p><form id="rv-search" class="rv-search" role="search"><label><span>'+label+'</span><input class="field" type="search" name="query" maxlength="40" value="'+esc(d.query)+'" autocomplete="off"></label><button class="primary" type="submit">'+t('Search','Найти')+'</button></form><div class="rv-discovery-results" aria-busy="'+(d.status==='loading')+'">'+results+status+'</div>'+(d.cursor&&d.status==='ready'?'<button type="button" class="rv-refresh" data-rv-discover-more>'+t('Load more','Показать ещё')+'</button>':'');
}
async function rvDiscover(s,query,more=false){
 if(!rvCurrent(s)||s.access!==true||!s.discovery||!rvOnPage())return;
 const d=s.discovery;if(more&&(!d.cursor||d.status==='loading'))return;
 const request=++d.request;
 if(!more){d.query=query;d.rows=[];d.cursor=null}
 const cursor=more?d.cursor:null;d.retryMore=more;d.status='loading';rvPaint();
 const current=()=>rvCurrent(s)&&s.access===true&&s.discovery===d&&d.request===request&&rvOnPage();
 try{
  const result=await api(rvDiscoveryURL(d.query,cursor));
  if(!current())return;
  if(!Array.isArray(result?.kingdoms)||!(result.nextCursor===null||typeof result.nextCursor==='string'))throw Error('invalid discovery response');
  d.rows=rvDiscoveryMerge(d.rows,result.kingdoms);d.cursor=result.nextCursor&&result.nextCursor!==cursor?result.nextCursor:null;d.status='ready';rvPaint();
 }catch(e){if(current()){if(rvDenied(s,e))rvPaintEntries();else d.status='error';rvPaint()}}
}
function rvOpenDiscovery(){
 const s=rvState;if(!rvCurrent(s)||s.access!==true||s.submitting||s.status!=='ready'||!rvOnPage())return;
 s.discovery=rvDiscoveryState();rvDiscover(s,'');
}
function rvPageContent(){
 const s=rvState;
 const back='<button type="button" class="rv-back" data-rv-back>‹ '+t(s?.discovery?'Back to kingdom':s?.room?'Back to room':'Back to profile',s?.discovery?'Назад к королевству':s?.room?'Назад в комнату':'Назад в профиль')+'</button>';
 const frame=body=>back+'<div class="rv-brand"><span>ROOMVERSE</span><small>'+t('PRIVATE PILOT','ЗАКРЫТЫЙ ТЕСТ')+'</small></div>'+body;
 if(s?.access===null&&s.status==='error')return frame('<div class="rv-notice" role="alert">'+esc(rvError(s.error))+'<button type="button" data-rv-refresh>'+t('Try again','Повторить')+'</button></div>');
 if(!s||s.access!==true)return frame('<div class="rv-notice" role="status">'+t('The private pilot is unavailable.','Закрытый тест недоступен.')+'</div>');
 if(s.status==='loading'||s.status==='idle')return frame('<div class="rv-notice" role="status">'+t('Loading your kingdom…','Загрузка королевства…')+'</div>');
 if(s.status==='error')return frame('<div class="rv-notice" role="alert">'+esc(rvError(s.error))+'<button type="button" data-rv-refresh>'+t('Try again','Повторить')+'</button></div>');
 if(s.discovery)return frame(rvDiscoveryHTML(s.discovery));
 if(s.kingdom){
  const k=s.kingdom,level=Math.min(6,Math.max(1,Number(k.level)||1)),stage=rvLevels[level-1],next=rvLevels[level],xp=Math.max(0,Number(k.xp)||0);
  const title='<div class="rv-hero">'+rvShield(k.emblem)+'<div><small>'+t(stage[1],stage[2])+' · '+t(k.role==='governor'?'Governor':'Citizen',k.role==='governor'?'Губернатор':'Гражданин')+'</small><h1 data-rv-name>'+esc(k.name)+'</h1>'+(k.description?'<p>'+esc(k.description)+'</p>':'')+'</div></div>';
  const progress='<section class="rv-progress"><div><b>'+t('Civilization level','Уровень цивилизации')+' '+level+'</b><small>'+xp+' XP'+(next?' / '+next[0]+' XP':'')+'</small></div><progress aria-label="'+t('Civilization progression','Развитие цивилизации')+'" max="'+(next?next[0]-stage[0]:1)+'" value="'+(next?Math.min(next[0]-stage[0],Math.max(0,xp-stage[0])):1)+'"></progress></section>';
  const treasury='<h2>'+t('Treasury','Казна')+'</h2><div class="rv-treasury">'+Object.entries(rvResources).map(([id,[en,ru,icon]])=>'<div class="rv-resource" data-rv-resource="'+id+'"><span class="rv-resource-icon rv-'+id+'">'+rvGlyph(icon)+'</span><div><small>'+t(en,ru)+'</small><b>'+Math.max(0,Number(k.treasury?.[id])||0).toLocaleString(lang==='ru'?'ru-RU':'en-GB')+'</b></div></div>').join('')+'</div>';
  return frame(title+progress+treasury+'<p class="rv-note">'+t('Your kingdom and starting treasury are saved independently of live rooms. Gathering, citizenship and construction are not available in this milestone.','Королевство и начальная казна сохраняются независимо от эфиров. Сбор ресурсов, гражданство и строительство пока недоступны.')+'</p><button type="button" class="rv-refresh" data-rv-refresh>'+t('Refresh kingdom','Обновить королевство')+'</button>'+rvDiscoveryButton());
 }
 const d=s.draft,locked=s.submitting;
 const options=(values,current)=>values.map(([id,en,ru])=>'<option value="'+id+'" '+(current===id?'selected':'')+'>'+t(en,ru)+'</option>').join('');
 const room=s.room?get(s.room):null;
 return frame('<div class="rv-hero rv-found-hero">'+rvShield(d.emblem)+'<div><small>'+t('A world that lasts','Мир, который остаётся')+'</small><h1>'+t('Found a kingdom','Основать королевство')+'</h1><p>'+t('Build a permanent civilization, independent of temporary live rooms.','Создайте постоянную цивилизацию, независимую от временных эфиров.')+'</p></div></div><form id="rv-found" class="form rv-form"><fieldset '+(locked?'disabled':'')+'><legend class="rv-legend">'+t('Kingdom identity','Личность королевства')+'</legend><label>'+t('Kingdom name','Название королевства')+'<input class="field" name="name" required minlength="3" maxlength="40" autocomplete="off" placeholder="'+t('Choose a fictional name','Выберите вымышленное название')+'" value="'+esc(d.name)+'"></label><label>'+t('Description (optional)','Описание (необязательно)')+'<input class="field" name="description" maxlength="160" value="'+esc(d.description)+'"></label><fieldset class="rv-emblems"><legend>'+t('Emblem','Герб')+'</legend>'+Object.entries(rvEmblems).map(([id,[en,ru]])=>'<label class="rv-emblem-choice"><input type="radio" name="emblem" value="'+id+'" '+(d.emblem===id?'checked':'')+'>'+rvShield(id)+'<small>'+t(en,ru)+'</small></label>').join('')+'</fieldset><div class="rv-options"><label>'+t('Visibility','Видимость')+'<select class="field" name="visibility">'+options([['invite','Invite only','По приглашению'],['public','Public','Публичное']],d.visibility)+'</select></label><label>'+t('Language','Язык')+'<select class="field" name="language">'+options([['ru','Russian','Русский'],['en','English','Английский'],['any','Any','Любой']],d.language)+'</select></label></div>'+(room?'<label class="rv-link"><input type="checkbox" name="attach" '+(d.attach?'checked':'')+'><span>'+t('Link this live room','Связать этот эфир')+'<small>'+esc(room.title)+'</small></span></label>':'')+'<p class="rv-note">'+t('One kingdom per account. The starting treasury is granted once. Citizenship requests are not available yet.','Одно королевство на аккаунт. Начальная казна выдаётся один раз. Заявки на гражданство пока недоступны.')+'</p><button type="submit" class="primary rv-found-button">'+t(locked?'Founding…':'Found kingdom',locked?'Создаём…':'Основать королевство')+'</button></fieldset><p class="error" data-rv-error role="alert">'+(s.error?esc(rvError(s.error)):'')+'</p></form><button type="button" class="rv-refresh" data-rv-refresh '+(locked?'disabled':'')+'>'+t('Refresh kingdom','Обновить королевство')+'</button>'+(locked?'':rvDiscoveryButton()));
}
function rvPageHTML(){return '<section id="rv-page" class="rv-page">'+rvPageContent()+'</section>'}
function rvPaint(){const page=$('rv-page');if(page&&rvOnPage())page.innerHTML=rvPageContent()}
async function rvLoad(s){
 if(!rvCurrent(s)||s.access!==true||s.loadBusy||s.submitting)return;
 s.loadBusy=true;s.status='loading';s.error='';rvPaint();
 try{const result=await api('/roomverse/me');if(rvCurrent(s)){s.kingdom=result?.kingdom||null;s.status='ready';rvPaint()}}
 catch(e){if(rvCurrent(s)){if(rvDenied(s,e))rvPaintEntries();else{s.status='error';s.error=e.message}rvPaint()}}
 finally{s.loadBusy=false}
}
function rvSetRoom(s,room){const next=room||null;if(s.room!==next||!next)s.draft.attach=false;s.room=next}
function rvDenied(s,e){if(e?.status!==401&&e?.status!==404)return false;s.access=false;s.kingdom=null;s.attempt=null;s.discovery=null;s.status='idle';s.error='';s.draft.attach=false;return true}
function rvOpen(room){
 const s=rvEnsure();if(!s||s.access!==true)return;
 const e=room?get(room):null;if(room&&(!e?.joined||!e.host||!e.live_topic))return;
 s.discovery=null;rvSetRoom(s,room);
 s.status='loading';s.error='';document.querySelector('.overlay')?.remove();
 tab='profile';profileSection='roomverse';active=null;person=null;render();window.scrollTo(0,0);
}
function rvBack(){
 const s=rvState,room=s?.room;
 if(s?.discovery){s.discovery=null;rvPaint();return}
 if(s)rvSetRoom(s,null);
 if(room&&get(room)?.joined){chat(room);return}
 tab='profile';profileSection='home';active=null;person=null;render();
}
function rvRead(form,s){
 const v=new FormData(form);
 s.draft={name:String(v.get('name')||''),description:String(v.get('description')||''),visibility:v.get('visibility')||'invite',language:v.get('language')||'ru',emblem:v.get('emblem')||'oak',attach:v.has('attach')};
}
function rvPayload(s,uuid){
 const {attach,...identity}=s.draft,payload={...identity,eventId:attach?s.room:null},signature=JSON.stringify(payload);
 if(s.attempt?.signature!==signature)s.attempt={signature,nonce:uuid()};
 return {...payload,nonce:s.attempt.nonce};
}
async function rvSubmit(form){
 const s=rvState;if(!rvCurrent(s)||s.access!==true||s.submitting||s.kingdom||!rvOnPage())return;
 rvRead(form,s);let payload;
 try{payload=rvPayload(s,()=>crypto.randomUUID())}catch{s.error='network';rvPaint();return}
 s.submitting=true;s.error='';rvPaint();
 try{const data=await api('/roomverse/kingdoms',payload);if(rvCurrent(s)){s.kingdom=data.kingdom;s.status='ready';s.attempt=null;s.draft.attach=false}}
 catch(e){if(rvCurrent(s)){if(rvDenied(s,e))rvPaintEntries();else{s.error=e.message;s.status='ready'}}}
 finally{if(rvCurrent(s)){s.submitting=false;rvPaint()}}
}
document.addEventListener('input',ev=>{const f=ev.target.closest('#rv-found');if(f&&rvState&&!rvState.submitting)rvRead(f,rvState)});
document.addEventListener('change',ev=>{const f=ev.target.closest('#rv-found');if(f&&rvState&&!rvState.submitting){rvRead(f,rvState);if(ev.target.name==='emblem'){const shield=$('rv-page')?.querySelector('.rv-found-hero>.rv-shield');if(shield)shield.innerHTML=rvGlyph((rvEmblems[rvState.draft.emblem]||rvEmblems.oak)[2])}}});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-rv-open],[data-rv-back],[data-rv-refresh],[data-rv-discover],[data-rv-discover-more],[data-rv-discover-retry]');if(!b)return;
 ev.stopImmediatePropagation();
 if(b.hasAttribute('data-rv-open'))rvOpen(b.dataset.rvRoom||null);
 else if(b.hasAttribute('data-rv-back'))rvBack();
 else if(b.hasAttribute('data-rv-discover'))rvOpenDiscovery();
 else if(b.hasAttribute('data-rv-discover-more')&&rvState?.discovery)rvDiscover(rvState,rvState.discovery.query,true);
 else if(b.hasAttribute('data-rv-discover-retry')&&rvState?.discovery)rvDiscover(rvState,rvState.discovery.query,rvState.discovery.retryMore);
 else if(rvState&&!rvState.submitting){if(rvState.access===null){rvState.status='loading';rvConfig(rvState)}else rvLoad(rvState)}
},true);
document.addEventListener('submit',ev=>{if(!['rv-found','rv-search'].includes(ev.target.id))return;ev.preventDefault();ev.stopImmediatePropagation();if(ev.target.id==='rv-search'){if(rvState?.discovery)rvDiscover(rvState,String(new FormData(ev.target).get('query')||'').trim());return}rvSubmit(ev.target)},true);
