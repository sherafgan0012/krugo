'use strict';
// Separate opt-in game view. All balances and progression come from the API.
let rvState=null;
const rvEmblems={oak:['Oak','Дуб','M12 3 6 11h3l-5 5h6v5h4v-5h6l-5-5h3z'],sun:['Sun','Солнце','M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8z'],mountain:['Mountain','Гора','M2 20 9 6l4 8 3-5 6 11zM7 10l2 3 2-3'],wave:['Wave','Волна','M2 9c4-5 7-5 10 0s6 5 10 0M2 15c4-5 7-5 10 0s6 5 10 0M2 20h20'],star:['Star','Звезда','m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z'],tower:['Tower','Башня','M5 3h4v4h6V3h4v7l-2 2v9H7v-9l-2-2zM10 21v-6h4v6']};
const rvResources={gold:['Gold','Золото','M12 3 21 8v8l-9 5-9-5V8zM12 3v18M3 8l9 5 9-5'],food:['Food','Еда','M12 22V2M12 8C7 8 4 5 4 3c5 0 8 2 8 5m0 6c5 0 8-3 8-5-5 0-8 2-8 5m0 5C7 19 4 16 4 14c5 0 8 2 8 5'],wood:['Wood','Дерево','M6 4h12v16H6zM9 8h6m-6 4h6m-6 4h6'],stone:['Stone','Камень','M3 17 6 7l8-4 7 8-3 9H7zM6 7l8 6 7-2M14 13l4 7']};
const rvLevels=[[0,'Settlement','Поселение'],[100,'Village','Деревня'],[300,'Town','Городок'],[750,'City','Город'],[1500,'Kingdom','Королевство'],[3000,'Civilization','Цивилизация']];
function rvReset(){rvState=null}
function rvEnsure(){
 if(!me?.persistent){rvReset();return null}
 if(rvState?.owner!==me.id)rvState={owner:me.id,access:null,configBusy:false,status:'idle',kingdom:null,room:null,draft:{name:'',description:'',visibility:'invite',language:lang,emblem:'oak',attach:false},attempt:null,submitting:false,error:''};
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
 const labels={governor_required:['Only the governor can start construction.','Только губернатор может начать строительство.'],construction_busy:['Complete the current building first.','Сначала завершите текущее строительство.'],construction_not_ready:['Construction is not ready yet. Refresh the queue.','Строительство ещё не завершено. Обновите очередь.'],plot_occupied:['This plot is occupied.','Участок занят.'],building_exists:['This building already exists.','Такое здание уже существует.'],insufficient_resources:['Not enough treasury resources.','Недостаточно ресурсов в казне.'],invalid_building:['Invalid building selection.','Недопустимый выбор здания.'],profession_cooldown:['You can change your profession after seven days.','Профессию можно сменить через семь дней.'],invalid_profession:['Choose a supported profession.','Выберите доступную профессию.'],daily_actions_exhausted:['All daily actions are used. Refresh your kingdom.','Все действия использованы. Обновите королевство.'],resource_capacity:['This resource is at capacity.','Достигнут предел ресурса.'],invalid_action:['This action is invalid.','Недопустимое действие.'],invalid_ledger:['Refresh the transaction history.','Обновите историю операций.'],invalid_kingdom:['Check your kingdom name, description and options.','Проверьте название, описание и настройки королевства.'],room_host_required:['The room is no longer available for linking. Uncheck the room option and try again.','Комната недоступна для привязки. Снимите отметку привязки и повторите.'],room_already_linked:['This room already has a linked kingdom.','У комнаты уже есть королевство.'],already_citizen:['You already belong to a kingdom. Refresh your kingdom.','Вы уже состоите в королевстве. Обновите данные.'],citizenship_cooldown:['Please wait 24 hours after leaving your previous kingdom.','После выхода из королевства подождите 24 часа.'],roomverse_unavailable:['The private pilot is unavailable.','Закрытый тест недоступен.'],account_unavailable:['Sign in again to continue.','Войдите снова, чтобы продолжить.'],nonce_conflict:['This request has changed. Refresh your kingdom before retrying.','Запрос изменился. Обновите данные королевства.'],kingdom_conflict:['Your kingdom state changed. Refresh and try again.','Данные королевства изменились. Обновите и повторите.'],kingdom_full:['This kingdom is full.','Королевство заполнено.'],application_pending:['Your application is already pending. Refresh the list.','Заявка уже на рассмотрении. Обновите список.'],application_resolved:['The application has already been resolved.','Решение по заявке уже принято.'],application_unavailable:['The application is unavailable.','Заявка недоступна.'],membership_unavailable:['The membership is unavailable.','Гражданство недоступно.'],kingdom_unavailable:['The kingdom is unavailable.','Королевство недоступно.'],application_limit:['Too many pending applications.','Слишком много заявок.'],invitation_pending:['An invitation is already pending. Refresh the list.','Приглашение уже отправлено. Обновите список.'],invitation_resolved:['The invitation has already been resolved.','Решение по приглашению уже принято.'],invitation_unavailable:['The invitation is unavailable.','Приглашение недоступно.'],invitation_limit:['Too many pending invitations.','Слишком много приглашений.']};
 const pair=labels[code]||['Could not complete the request. Check your connection and try again.','Не удалось выполнить запрос. Проверьте соединение и повторите.'];return t(pair[0],pair[1]);
}
// Original landscape schematic: preview, not persisted territory or constructed buildings.
const rvTerrainTypes=Object.freeze({
 forest:['Forest','Лес','#537c49','M12 2 4 14h5L3 20h18l-6-6h5z'],
 meadow:['Meadow','Луг','#779747','M3 19q4-8 9 0 5-8 9 0M12 19V5m0 7 6-5m-6 7-6-6'],
 mountain:['Mountain','Гора','#778c9c','M2 20 9 5l5 8 3-4 5 11z']
});
function rvValidPlots(plots){
 return Array.isArray(plots)&&plots.length===9&&plots.every(p=>p&&Number.isInteger(p.slot)&&p.slot>=1&&p.slot<=9&&Object.hasOwn(rvTerrainTypes,p.terrain))&&new Set(plots.map(p=>p.slot)).size===9;
}
const rvBuildingTypes=Object.freeze({
 farm:['Farm','Ферма','M3 20V10l9-7 9 7v10H3zM7 20v-7h10v7M3 10h18'],
 sawmill:['Sawmill','Лесопилка','M2 20V9l7-5v7l7-5v5h6v9zM6 16h3m4 0h3m4 0h1'],
 quarry:['Quarry','Каменоломня','M2 20 7 11l5 2 4-9 6 16zM12 13l5 7M7 11l-2 9'],
 market:['Market','Рынок','M3 10 5 4h14l2 6M3 10h18v3H3zM5 13v8h14v-8M9 21v-6h6v6'],
 townhall:['Town hall','Ратуша','M2 9 12 3l10 6zM4 10v10m5-10v10m6-10v10m5-10v10M2 21h20']
});
function rvBuildingLabel(kind){const b=Object.hasOwn(rvBuildingTypes,kind)?rvBuildingTypes[kind]:null;return b?t(b[0],b[1]):t('Building','Здание')}
function rvTerrainPreview(plots,buildings=[]){
 if(!rvValidPlots(plots))return '<section class="rv-terrain"><h2>'+t('Settlement territory','Территория поселения')+'</h2><p role="status">'+t('Territory data is unavailable. Refresh your kingdom.','Данные территории недоступны. Обновите королевство.')+'</p></section>';
 const grid=[...plots].sort((a,b)=>a.slot-b.slot).map(p=>{const [en,ru,color,icon]=rvTerrainTypes[p.terrain],b=Array.isArray(buildings)?buildings.find(x=>x.slot===p.slot&&Object.hasOwn(rvBuildingTypes,x.kind)):null;return '<details class="rv-plot" data-rv-plot="'+p.slot+'"><summary><span class="rv-plot-art" style="--rv-plot-color:'+color+'">'+rvGlyph(b?rvBuildingTypes[b.kind][2]:icon)+'</span><span class="rv-plot-label"><b>'+t('Plot','Участок')+' '+p.slot+'</b><small>'+String(b?t(b.status==='completed'?'Completed':'Building',b.status==='completed'?'Готово':'Строится'):t(en,ru))+'</small></span></summary><p>'+ (b?rvBuildingLabel(b.kind):t('Available building plot','Свободный участок'))+'</p></details>'}).join('');
 return '<section class="rv-terrain"><div class="rv-terrain-heading"><h2>'+t('Settlement territory','Территория поселения')+'</h2><small>'+t('9 SAVED PLOTS','9 СОХРАНЁННЫХ УЧАСТКОВ')+'</small></div><svg class="rv-landscape" viewBox="0 0 640 320" aria-hidden="true" focusable="false"><rect width="640" height="320" rx="18" fill="#c6d9a8"/><path d="M0 130 82 66 158 103 221 30 314 100 380 55 475 110 640 48V0H0Z" fill="#8da8a0"/><path d="M0 130 82 66 158 103 221 30 314 100 380 55 475 110 640 48" fill="none" stroke="#667f79" stroke-width="4"/><path d="m190 57 31-27 34 36-32-12-14 10zM350 76l30-21 25 20-25-9z" fill="#f3f5e8"/><path d="M0 200Q130 125 270 177T640 142V320H0Z" fill="#96b96d"/><path d="M500 0C460 80 550 114 490 170S380 243 445 320" fill="none" stroke="#ebecd0" stroke-width="35"/><path d="M500 0C460 80 550 114 490 170S380 243 445 320" fill="none" stroke="#66a5b7" stroke-width="24"/><path d="M0 270Q160 219 289 239T640 240" stroke="#d4b77a" stroke-width="15" stroke-linecap="round" fill="none"/><g fill="#386749" stroke="#274c36" stroke-width="2"><path d="m39 107-16 32h10l-17 26h46l-17-26h10z"/><path d="m91 126-17 34h10l-16 25h46l-17-25h10z"/><path d="m144 91-18 33h11l-18 27h50l-17-27h10z"/><path d="m58 180-15 29h9l-15 24h43l-15-24h9z"/><path d="m165 155-16 31h9l-17 26h48l-17-26h9z"/></g><g stroke="#826c42" stroke-width="2" fill="#e1cf9e" stroke-dasharray="6 4"><path d="m219 151 73-25 64 25-73 26z"/><path d="m297 184 73-25 63 25-73 26z"/><path d="m195 202 73-25 64 25-73 26z"/></g><g fill="#e5cb72"><circle cx="564" cy="197" r="5"/><circle cx="582" cy="179" r="4"/><circle cx="603" cy="207" r="5"/><circle cx="551" cy="218" r="3"/></g></svg><p class="rv-note">'+t('Landscape illustration above. The nine plots below are saved for your kingdom; select a plot to inspect it.','Выше — иллюстрация ландшафта. Девять участков ниже сохранены для вашего королевства; выберите участок для просмотра.')+'</p><div class="rv-terrain-options">'+grid+'</div></section>';
}
function rvPageContent(){
 const s=rvState;
 const back='<button type="button" class="rv-back" data-rv-back>‹ '+t(s?.room?'Back to room':'Back to profile',s?.room?'Назад в комнату':'Назад в профиль')+'</button>';
 const frame=body=>back+'<div class="rv-brand"><span>ROOMVERSE</span><small>'+t('PRIVATE PILOT','ЗАКРЫТЫЙ ТЕСТ')+'</small></div>'+body;
 if(s?.access===null&&s.status==='error')return frame('<div class="rv-notice" role="alert">'+esc(rvError(s.error))+'<button type="button" data-rv-refresh>'+t('Try again','Повторить')+'</button></div>');
 if(!s||s.access!==true)return frame('<div class="rv-notice" role="status">'+t('The private pilot is unavailable.','Закрытый тест недоступен.')+'</div>');
 if(s.status==='loading'||s.status==='idle')return frame('<div class="rv-notice" role="status">'+t('Loading your kingdom…','Загрузка королевства…')+'</div>');
 if(s.status==='error')return frame('<div class="rv-notice" role="alert">'+esc(rvError(s.error))+'<button type="button" data-rv-refresh>'+t('Try again','Повторить')+'</button></div>');
 if(s.membershipPanel)return frame(rvMembershipHTML(s));
 if(s.kingdom){
  const k=s.kingdom,level=Math.min(6,Math.max(1,Number(k.level)||1)),stage=rvLevels[level-1],next=rvLevels[level],xp=Math.max(0,Number(k.xp)||0);
  const title='<div class="rv-hero">'+rvShield(k.emblem)+'<div><small>'+t(stage[1],stage[2])+' · '+t(k.role==='governor'?'Governor':'Citizen',k.role==='governor'?'Губернатор':'Гражданин')+'</small><h1 data-rv-name>'+esc(k.name)+'</h1>'+(k.description?'<p>'+esc(k.description)+'</p>':'')+'</div></div>';
  const progress='<section class="rv-progress"><div><b>'+t('Civilization level','Уровень цивилизации')+' '+level+'</b><small>'+xp+' XP'+(next?' / '+next[0]+' XP':'')+'</small></div><progress aria-label="'+t('Civilization progression','Развитие цивилизации')+'" max="'+(next?next[0]-stage[0]:1)+'" value="'+(next?Math.min(next[0]-stage[0],Math.max(0,xp-stage[0])):1)+'"></progress></section>';
  const treasury='<h2>'+t('Treasury','Казна')+'</h2><div class="rv-treasury">'+Object.entries(rvResources).map(([id,[en,ru,icon]])=>'<div class="rv-resource" data-rv-resource="'+id+'"><span class="rv-resource-icon rv-'+id+'">'+rvGlyph(icon)+'</span><div><small>'+t(en,ru)+'</small><b>'+Math.max(0,Number(k.treasury?.[id])||0).toLocaleString(lang==='ru'?'ru-RU':'en-GB')+'</b></div></div>').join('')+'</div>';
  return frame(title+rvTerrainPreview(k.plots,k.buildings)+rvBuildEntry(k)+progress+treasury+rvProfessionEntry(k)+rvGatherEntry(k)+'<button type="button" class="rv-refresh" data-rv-members-view="ledger">'+t('Treasury history','История казны')+' ›</button>'+rvMembershipNav(s)+'<p class="rv-note">'+t('Your kingdom and treasury are saved independently of live rooms. Building construction is available; passive production and trade are not yet enabled.','Королевство и казна сохраняются независимо от эфиров. Строительство доступно; пассивное производство и торговля пока недоступны.')+'</p><button type="button" class="rv-refresh" data-rv-refresh>'+t('Refresh kingdom','Обновить королевство')+'</button>');
 }
 const d=s.draft,locked=s.submitting;
 const options=(values,current)=>values.map(([id,en,ru])=>'<option value="'+id+'" '+(current===id?'selected':'')+'>'+t(en,ru)+'</option>').join('');
 const room=s.room?get(s.room):null;
 return frame(rvMembershipNav(s)+'<div class="rv-hero rv-found-hero">'+rvShield(d.emblem)+'<div><small>'+t('A world that lasts','Мир, который остаётся')+'</small><h1>'+t('Found a kingdom','Основать королевство')+'</h1><p>'+t('Build a permanent civilization, independent of temporary live rooms.','Создайте постоянную цивилизацию, независимую от временных эфиров.')+'</p></div></div><form id="rv-found" class="form rv-form"><fieldset '+(locked?'disabled':'')+'><legend class="rv-legend">'+t('Kingdom identity','Личность королевства')+'</legend><label>'+t('Kingdom name','Название королевства')+'<input class="field" name="name" required minlength="3" maxlength="40" autocomplete="off" placeholder="'+t('Choose a fictional name','Выберите вымышленное название')+'" value="'+esc(d.name)+'"></label><label>'+t('Description (optional)','Описание (необязательно)')+'<input class="field" name="description" maxlength="160" value="'+esc(d.description)+'"></label><fieldset class="rv-emblems"><legend>'+t('Emblem','Герб')+'</legend>'+Object.entries(rvEmblems).map(([id,[en,ru]])=>'<label class="rv-emblem-choice"><input type="radio" name="emblem" value="'+id+'" '+(d.emblem===id?'checked':'')+'>'+rvShield(id)+'<small>'+t(en,ru)+'</small></label>').join('')+'</fieldset><div class="rv-options"><label>'+t('Visibility','Видимость')+'<select class="field" name="visibility">'+options([['invite','Invite only','По приглашению'],['public','Public','Публичное']],d.visibility)+'</select></label><label>'+t('Language','Язык')+'<select class="field" name="language">'+options([['ru','Russian','Русский'],['en','English','Английский'],['any','Any','Любой']],d.language)+'</select></label></div>'+(room?'<label class="rv-link"><input type="checkbox" name="attach" '+(d.attach?'checked':'')+'><span>'+t('Link this live room','Связать этот эфир')+'<small>'+esc(room.title)+'</small></span></label>':'')+'<p class="rv-note">'+t('One kingdom per account. The starting treasury is granted once. Public kingdoms can receive citizenship applications.','Одно королевство на аккаунт. Начальная казна выдаётся один раз. Публичные королевства принимают заявки на гражданство.')+'</p><button type="submit" class="primary rv-found-button">'+t(locked?'Founding…':'Found kingdom',locked?'Создаём…':'Основать королевство')+'</button></fieldset><p class="error" data-rv-error role="alert">'+(s.error?esc(rvError(s.error)):'')+'</p></form><button type="button" class="rv-refresh" data-rv-refresh '+(locked?'disabled':'')+'>'+t('Refresh kingdom','Обновить королевство')+'</button>');
}
function rvPageHTML(){return '<section id="rv-page" class="rv-page">'+rvPageContent()+'</section>'}
function rvPaint(){const page=$('rv-page');if(page&&rvOnPage())page.innerHTML=rvPageContent()}
async function rvLoad(s){
 if(!rvCurrent(s)||s.access!==true||s.loadBusy||s.submitting)return;
 s.loadBusy=true;s.status='loading';s.error='';rvPaint();
 try{const result=await api('/roomverse/me');if(rvCurrent(s)){s.kingdom=result?.kingdom||null;s.status='ready';rvPaint()}}
 catch(e){if(rvCurrent(s)){if(rvAccessDenied(s,e))rvPaintEntries();else{s.status='error';s.error=e.message}rvPaint()}}
 finally{s.loadBusy=false}
}
function rvSetRoom(s,room){const next=room||null;if(s.room!==next||!next)s.draft.attach=false;s.room=next}
function rvAccessDenied(s,e){if(e?.status!==401&&!(e?.status===404&&e.message==='roomverse_unavailable'))return false;s.access=false;s.kingdom=null;s.attempt=null;s.membershipPanel=null;s.applicationNonces?.clear();s.invitationNonces?.clear();s.gatherNonces?.clear();s.professionNonces?.clear();s.buildNonces?.clear();s.draft.attach=false;s.status='idle';s.error='';return true}
function rvOpen(room){
 const s=rvEnsure();if(!s||s.access!==true)return;
 const e=room?get(room):null;if(room&&(!e?.joined||!e.host||!e.live_topic))return;
 rvSetRoom(s,room);s.membershipPanel=null;
 s.status='loading';s.error='';document.querySelector('.overlay')?.remove();
 tab='profile';profileSection='roomverse';active=null;person=null;render();window.scrollTo(0,0);
}
function rvBack(){
 const s=rvState,room=s?.room;
 if(s){rvSetRoom(s,null);s.membershipPanel=null}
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
 catch(e){if(rvCurrent(s)){if(rvAccessDenied(s,e))rvPaintEntries();else{s.error=e.message;s.status='ready'}}}
 finally{if(rvCurrent(s)){s.submitting=false;rvPaint()}}
}
document.addEventListener('input',ev=>{const f=ev.target.closest('#rv-found');if(f&&rvState&&!rvState.submitting)rvRead(f,rvState)});
document.addEventListener('change',ev=>{const f=ev.target.closest('#rv-found');if(f&&rvState&&!rvState.submitting){rvRead(f,rvState);if(ev.target.name==='emblem'){const shield=$('rv-page')?.querySelector('.rv-found-hero>.rv-shield');if(shield)shield.innerHTML=rvGlyph((rvEmblems[rvState.draft.emblem]||rvEmblems.oak)[2])}}});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-rv-open],[data-rv-back],[data-rv-refresh]');if(!b)return;
 ev.stopImmediatePropagation();
 if(b.hasAttribute('data-rv-open'))rvOpen(b.dataset.rvRoom||null);
 else if(b.hasAttribute('data-rv-back'))rvBack();
 else if(rvState&&!rvState.submitting){if(rvState.access===null){rvState.status='loading';rvConfig(rvState)}else rvLoad(rvState)}
},true);
document.addEventListener('submit',ev=>{if(ev.target.id!=='rv-found')return;ev.preventDefault();ev.stopImmediatePropagation();rvSubmit(ev.target)},true);

function rvMembershipNav(s){
 return '<div class="rv-members-nav">'+(!s.kingdom?'<button type="button" data-rv-members-view="discover">'+t('Find a kingdom','Найти королевство')+'</button>':'')+'<button type="button" data-rv-members-view="own">'+t('My applications','Мои заявки')+'</button>'+(s.kingdom?.role==='governor'?'<button type="button" data-rv-members-view="queue">'+t('Review applications','Рассмотреть заявки')+'</button>':'')+'<button type="button" data-rv-members-view="invites">'+t('Invitations','Приглашения')+'</button>'+(s.kingdom?.role==='governor'?'<button type="button" data-rv-members-view="invite-send">'+t('Invite citizens','Пригласить граждан')+'</button>':'')+(s.kingdom?'<button type="button" class="rv-leave-link" data-rv-members-view="leave">'+t('Leave kingdom','Покинуть королевство')+'</button>':'')+'</div>';
}
const rvMemberStatus=status=>({pending:t('Pending','На рассмотрении'),approved:t('Approved','Одобрена'),declined:t('Declined','Отклонена'),withdrawn:t('Withdrawn','Отозвана')}[status]||t('Unavailable','Недоступно'));
function rvMemberButton(action,id,label,disabled){
 return '<button type="button" data-rv-members-action="'+action+'" data-rv-members-id="'+esc(id)+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
}
function rvMembershipHTML(s){
 const p=s.membershipPanel,discover=p.view==='discover',queue=p.view==='queue';
 if(p.view==='build')return rvBuildHTML(s,p);
 if(p.view==='profession')return rvProfessionHTML(s,p);
 if(p.view==='gather')return rvGatherHTML(s,p);
 if(p.view==='ledger')return rvLedgerHTML(p);
 if(['invites','invite-send'].includes(p.view))return rvInvitesHTML(s,p);
 if(p.view==='leave')return '<h1>'+t('Leave your kingdom?','Покинуть королевство?')+'</h1><div class="rv-notice"><b>'+esc(s.kingdom?.name||'')+'</b><p>'+t('You will lose citizenship, not the shared kingdom or its treasury. You must wait 24 hours before joining or founding another kingdom.','Вы потеряете гражданство, но не королевство и его казну. Перед вступлением в другое королевство или его основанием нужно подождать 24 часа.')+'</p>'+(s.kingdom?.role==='governor'?'<p>'+t('An eligible citizen will become interim governor. If nobody remains eligible, the kingdom will remain dormant.','Подходящий гражданин станет временным губернатором. Если таких граждан нет, королевство останется неактивным.')+'</p>':'')+'<div class="rv-members-nav"><button type="button" data-rv-members-view="home" '+(p.busy?'disabled':'')+'>'+t('Cancel','Отмена')+'</button>'+rvMemberButton('leave',s.kingdom.id,t(p.busy?'Leaving…':'Confirm departure',p.busy?'Выход…':'Подтвердить выход'),p.busy)+'</div>'+(p.error?'<p role="alert" class="error">'+esc(rvError(p.error))+'</p>':'')+'</div>';

 const title=discover?t('Discover kingdoms','Поиск королевств'):queue?t('Citizenship applications','Заявки на гражданство'):t('My applications','Мои заявки');
 const search=discover?'<form id="rv-member-search" class="rv-member-search"><input class="field" name="query" aria-label="'+t('Kingdom name','Название королевства')+'" maxlength="40" value="'+esc(p.query)+'"><button '+(p.busy?'disabled':'')+'>'+t('Search','Найти')+'</button></form>':'';
 let rows='';
 if(discover){
  rows=p.kingdoms.map(k=>{
   const a=p.applications.find(a=>a.kingdom_id===k.id&&a.status==='pending');
   return '<article class="rv-member-row">'+rvShield(k.emblem)+'<div><b>'+esc(k.name)+'</b><small>'+Number(k.citizens||0)+' / 50 '+t('citizens','граждан')+' · '+t('Level','Уровень')+' '+Number(k.level||1)+'</small><p>'+esc(k.description||'')+'</p></div><div class="rv-member-actions">'+(a?rvMemberButton('withdraw',a.id,t('Withdraw','Отозвать'),p.busy):Number(k.citizens)>=50?'<small>'+t('Full','Нет мест')+'</small>':rvMemberButton('apply',k.id,t('Apply','Подать заявку'),p.busy))+'</div></article>';
  }).join('');
 }else{
  rows=p.applications.map(a=>'<article class="rv-member-row"><div><b>'+esc(queue?a.alias||t('Applicant','Кандидат'):t('Kingdom','Королевство')+' · '+String(a.kingdom_id).slice(0,8))+'</b><small>'+rvMemberStatus(queue?'pending':a.status)+'</small></div><div class="rv-member-actions">'+(queue?rvMemberButton('approve',a.id,t('Approve','Одобрить'),p.busy)+rvMemberButton('decline',a.id,t('Decline','Отклонить'),p.busy):a.status==='pending'?rvMemberButton('withdraw',a.id,t('Withdraw','Отозвать'),p.busy):'')+'</div></article>').join('');
 }
 return '<div class="rv-members-nav"><button type="button" data-rv-members-view="home">'+t('Back to kingdom','Назад в королевство')+'</button><button type="button" data-rv-members-refresh '+(p.busy?'disabled':'')+'>'+t('Refresh','Обновить')+'</button></div><h1>'+title+'</h1>'+search+(p.error?'<p role="alert" class="error">'+esc(rvError(p.error))+'</p>':'')+(p.busy?'<p role="status">'+t('Updating…','Обновление…')+'</p>':'')+'<div class="rv-members-list">'+(rows||(!p.busy&&!p.error?'<p class="rv-notice">'+t('Nothing to display.','Нет записей.')+'</p>':''))+'</div>'+(discover&&p.next?'<button data-rv-members-more '+(p.busy?'disabled':'')+'>'+t('Load more','Загрузить ещё')+'</button>':'');
}
const rvMemberCurrent=(s,p)=>rvCurrent(s)&&rvOnPage()&&s.membershipPanel===p;
function rvBuildEntry(k){
 if(!k?.building_catalog||!Array.isArray(k.buildings))return '';
 return '<div class="rv-gather-entry"><div><b>'+t('Construction','Строительство')+'</b><small>'+k.buildings.filter(b=>b.status==='completed').length+' / 5 '+t('buildings completed','зданий готово')+'</small></div><button type="button" class="primary" data-rv-members-view="build">'+t('Build','Строить')+'</button></div>';
}
function rvBuildAffordable(k,kind){
 const costs=Object.hasOwn(rvBuildingTypes,kind)&&k.building_catalog?.[kind];
 return !!costs&&Object.keys(costs).length>0&&Object.entries(costs).every(([key,v])=>Object.hasOwn(rvResources,key)&&Number.isSafeInteger(v)&&v>0&&Number(k.treasury?.[key])>=v);
}
function rvBuildHTML(s,p){
 const k=s.kingdom,buildings=Array.isArray(k.buildings)?k.buildings:[],active=buildings.find(b=>b.status==='building'),governor=k.role==='governor',slot=p.slot,kind=p.selected;
 const slots=rvValidPlots(k.plots)?k.plots.map(x=>'<button type="button" data-rv-members-action="build-slot" data-rv-members-id="'+x.slot+'" aria-pressed="'+(slot===x.slot)+'" '+(p.busy||!governor||!!active||buildings.some(b=>b.slot===x.slot)?'disabled':'')+'>'+x.slot+'</button>').join(''):'';
 const cards=Object.keys(rvBuildingTypes).filter(id=>Object.hasOwn(k.building_catalog||{},id)).map(id=>{const exists=buildings.some(b=>b.kind===id),costs=Object.entries(k.building_catalog[id]).filter(([key,v])=>Object.hasOwn(rvResources,key)&&Number.isSafeInteger(v)&&v>0).map(([key,v])=>v+' '+t(...rvResources[key].slice(0,2))).join(' · ');return '<button type="button" class="rv-profession-card" data-rv-members-action="build-kind" data-rv-members-id="'+id+'" aria-pressed="'+(kind===id)+'" '+(p.busy||!governor||!!active||exists||!rvBuildAffordable(k,id)?'disabled':'')+'><span class="rv-building-art">'+rvGlyph(rvBuildingTypes[id][2])+'</span><b>'+rvBuildingLabel(id)+'</b><small>'+esc(costs)+'</small>'+(exists?'<small>'+t('Already placed','Уже построено или строится')+'</small>':!rvBuildAffordable(k,id)?'<small>'+t('Insufficient resources','Недостаточно ресурсов')+'</small>':'')+'</button>'}).join('');
 const rows=buildings.filter(b=>Object.hasOwn(rvBuildingTypes,b.kind)).map(b=>{const done=b.status==='completed',ready=new Date(b.ready_at);return '<article class="rv-ledger-row"><div><b>'+rvBuildingLabel(b.kind)+' · '+t('Plot','Участок')+' '+Number(b.slot)+'</b><small>'+ (done?t('Completed','Готово'):t('Ready at: ','Готовность: ')+esc(Number.isFinite(ready.getTime())?ready.toLocaleString(lang==='ru'?'ru-RU':'en-GB'):'—'))+'</small>'+(!done&&Number.isInteger(b.progress_pct)?'<progress class="rv-build-progress" max="100" value="'+Math.max(0,Math.min(100,b.progress_pct))+'" aria-label="'+t('Construction progress','Ход строительства')+'"></progress>':'')+'</div>'+(!done?'<button type="button" data-rv-members-action="build-complete" data-rv-members-id="'+esc(b.id)+'" '+(p.busy||!b.can_complete?'disabled':'')+'>'+t('Complete','Завершить')+'</button>':'')+'</article>'}).join('');
 const canStart=governor&&!active&&Number.isInteger(slot)&&!buildings.some(b=>b.slot===slot||b.kind===kind)&&rvBuildAffordable(k,kind);
 return '<div class="rv-members-nav"><button type="button" data-rv-members-view="home">'+t('Back to kingdom','Назад в королевство')+'</button><button type="button" data-rv-members-refresh '+(p.busy?'disabled':'')+'>'+t('Refresh queue','Обновить очередь')+'</button></div><h1>'+t('Construction','Строительство')+'</h1><p class="rv-note">'+t('One building at a time. Only governors start construction; any citizen can complete a ready building. Refresh the queue to update construction progress. Passive production is not enabled yet.','Одно здание за раз. Строительство начинает губернатор; завершить готовое здание может любой гражданин. Обновите очередь, чтобы увидеть ход строительства. Пассивное производство пока недоступно.')+'</p><div class="rv-ledger-list">'+rows+'</div><h2>'+t('Select a plot','Выберите участок')+'</h2><div class="rv-build-slots">'+slots+'</div><h2>'+t('Select a building','Выберите здание')+'</h2><div class="rv-profession-grid">'+cards+'</div>'+(canStart?'<button type="button" class="primary" data-rv-members-action="build-start" data-rv-members-id="'+kind+'" '+(p.busy?'disabled':'')+'>'+t('Confirm construction','Подтвердить строительство')+' · '+Number(k.construction_minutes||10)+' '+t('min','мин')+'</button>':'')+(p.receipt?'<p role="status" data-rv-build-receipt class="rv-notice">'+t('Construction updated.','Строительство обновлено.')+'</p>':'')+(p.error?'<p role="alert" class="error">'+esc(rvError(p.error))+'</p>':'');
}
async function rvBuildAction(s,p,action,id){
 if(p.view!=='build'||!s.kingdom)return;
 const k=s.kingdom,buildings=k.buildings||[];
 if(action==='build-slot'&&k.role==='governor'){const slot=Number(id);if(Number.isInteger(slot)&&slot>=1&&slot<=9&&!buildings.some(b=>b.slot===slot)){p.slot=slot;p.error='';rvPaint()}return}
 if(action==='build-kind'&&k.role==='governor'){if(rvBuildAffordable(k,id)&&!buildings.some(b=>b.kind===id)){p.selected=id;p.error='';rvPaint()}return}
 let url='/roomverse/kingdoms/'+encodeURIComponent(k.id)+'/buildings',body={},key,nonce;
 if(action==='build-start'&&k.role==='governor'&&p.selected===id&&Number.isInteger(p.slot)&&p.slot>=1&&p.slot<=9&&rvBuildAffordable(k,id)&&!buildings.some(b=>b.status==='building'||b.kind===id||b.slot===p.slot)){
  key=k.id+':'+p.slot+':'+id;s.buildNonces??=new Map();nonce=s.buildNonces.get(key);
  if(!nonce){try{nonce=crypto.randomUUID()}catch{p.error='network';rvPaint();return}s.buildNonces.set(key,nonce)}body={kind:id,slot:p.slot,nonce};
 }else if(action==='build-complete'&&buildings.some(b=>b.id===id&&b.status==='building'&&b.can_complete))url+='/'+encodeURIComponent(id)+'/complete';else return;
 p.busy=true;p.error='';rvPaint();
 try{const data=await api(url,body);if(data?.kingdom?.id!==k.id||typeof data.building_id!=='string')throw Error('network');if(key&&s.buildNonces.get(key)===nonce)s.buildNonces.delete(key);if(rvMemberCurrent(s,p)){s.kingdom=data.kingdom;p.slot=null;p.selected=null;p.receipt=true}}
 catch(e){if(rvMemberCurrent(s,p)){if(rvAccessDenied(s,e))rvPaintEntries();else p.error=e.message}}
 finally{p.busy=false;if(rvMemberCurrent(s,p)||rvCurrent(s)&&rvOnPage()&&s.access===false)rvPaint()}
}
const rvProfessions=Object.freeze({
 farmer:['Farmer','Фермер','food','Grow food for the kingdom.','Выращивайте продовольствие для королевства.'],
 miner:['Miner','Шахтёр','stone','Extract stone for future construction.','Добывайте камень для будущего строительства.'],
 woodcutter:['Woodcutter','Лесоруб','wood','Supply timber for your settlement.','Заготавливайте древесину для поселения.'],
 merchant:['Merchant','Торговец','gold','Gather gold for the treasury.','Пополняйте казну золотом.']
});
function rvProfessionEntry(k){
 if(typeof k?.profession_can_change!=='boolean')return '';
 const current=Object.hasOwn(rvProfessions,k.profession)?rvProfessions[k.profession]:null;
 return '<div class="rv-gather-entry rv-profession-entry"><div><b>'+t('Your profession','Ваша профессия')+'</b><small data-rv-profession-name>'+ (current?t(current[0],current[1]):t('Not selected','Не выбрана'))+' · '+t('Reputation','Репутация')+' '+Math.max(0,Number(k.reputation)||0)+'</small></div><button type="button" class="rv-refresh" data-rv-members-view="profession">'+t('Professions','Профессии')+' ›</button></div>';
}
function rvProfessionHTML(s,p){
 const k=s.kingdom,current=k.profession,chosen=p.selected,allowed=k.profession_can_change===true;
 const until=new Date(Date.parse(k.profession_changed_at)+168*3600000);
 const cooldown=allowed?'':t('Next change: ','Следующая смена: ')+(Number.isFinite(until.getTime())?until.toLocaleString(lang==='ru'?'ru-RU':'en-GB') : t('Refresh your kingdom','Обновите королевство'));
 const cards=Object.entries(rvProfessions).map(([id,[en,ru,resource,descEn,descRu]])=>{const [resEn,resRu,icon]=rvResources[resource];return '<button type="button" class="rv-profession-card" data-rv-members-action="profession-select" data-rv-members-id="'+id+'" aria-pressed="'+(chosen===id)+'" '+(p.busy||!allowed||current===id?'disabled':'')+'><span class="rv-resource-icon rv-'+resource+'">'+rvGlyph(icon)+'</span><span class="rv-profession-copy"><b>'+t(en,ru)+(current===id?' · '+t('Current','Текущая'):'')+'</b><small>'+t(descEn,descRu)+'</small><strong>+5 '+t(resEn,resRu)+' / '+t('action','действие')+'</strong></span></button>'}).join('');
 return '<div class="rv-members-nav"><button type="button" data-rv-members-view="home">'+t('Back to kingdom','Назад в королевство')+'</button></div><h1>'+t('Choose your profession','Выберите профессию')+'</h1><p class="rv-note">'+t('First choice is free. Changing profession is limited to once every seven days, even if you join another kingdom. Governor is a separate role.','Первый выбор бесплатный. Смена профессии доступна раз в семь дней, даже при переходе в другое королевство. Губернатор — отдельная роль.')+'</p>'+(cooldown?'<p class="rv-notice" data-rv-profession-cooldown>'+esc(cooldown)+'</p>':'')+'<div class="rv-profession-grid">'+cards+'</div>'+(allowed&&Object.hasOwn(rvProfessions,chosen)&&chosen!==current?'<button type="button" class="primary" data-rv-members-action="profession-confirm" data-rv-members-id="'+chosen+'" '+(p.busy?'disabled':'')+'>'+t(p.busy?'Saving…':'Confirm profession',p.busy?'Сохранение…':'Подтвердить профессию')+'</button>':'')+(p.receipt?'<p class="rv-notice" data-rv-profession-receipt role="status">'+t('Profession saved.','Профессия сохранена.')+'</p>':'')+(p.error?'<p role="alert" class="error">'+esc(rvError(p.error))+'</p>':'');
}
async function rvProfessionAction(s,p,action,id){
 if(p.view!=='profession'||!s.kingdom||!Object.hasOwn(rvProfessions,id)||s.kingdom.profession_can_change!==true||s.kingdom.profession===id)return;
 if(action==='profession-select'){p.selected=id;p.error='';rvPaint();return}
 if(action!=='profession-confirm'||p.selected!==id)return;
 const kingdomId=s.kingdom.id,key=kingdomId+':'+id;s.professionNonces??=new Map();let nonce=s.professionNonces.get(key);
 if(!nonce){try{nonce=crypto.randomUUID()}catch{p.error='network';rvPaint();return}s.professionNonces.set(key,nonce)}
 p.busy=true;p.error='';rvPaint();
 try{
  const data=await api('/roomverse/kingdoms/'+encodeURIComponent(kingdomId)+'/profession',{profession:id,nonce});
  if(data?.kingdom?.id!==kingdomId||data?.result?.profession!==id)throw Error('network');
  if(s.professionNonces.get(key)===nonce)s.professionNonces.delete(key);
  if(rvMemberCurrent(s,p)){s.kingdom=data.kingdom;p.selected=null;p.receipt=true}
 }catch(e){if(rvMemberCurrent(s,p)){if(rvAccessDenied(s,e))rvPaintEntries();else p.error=e.message}}
 finally{p.busy=false;if(rvMemberCurrent(s,p)||rvCurrent(s)&&rvOnPage()&&s.access===false)rvPaint()}
}
function rvGatherRemaining(k){
 return Number.isInteger(k?.actions_used)&&k.actions_used>=0?Math.max(0,3-k.actions_used):null;
}
function rvGatherEntry(k){
 const left=rvGatherRemaining(k);
 if(left===null)return '';
 return '<div class="rv-gather-entry"><div><b>'+t('Daily gathering','Ежедневный сбор')+'</b><small>'+left+' / 3 '+t('actions remaining · resets 00:00 UTC','действий осталось · сброс 00:00 UTC')+'</small></div><button type="button" class="primary" data-rv-members-view="gather">'+t('Gather','Собрать')+'</button></div>';
}
const rvGatherProfessions=Object.freeze({gold:'merchant',food:'farmer',wood:'woodcutter',stone:'miner'});
function rvGatherHTML(s,p){
 const k=s.kingdom,left=rvGatherRemaining(k),chosen=p.selected,receipt=p.receipt;
 const amount=key=>Math.max(0,Math.min(5000-Number(k.treasury?.[key]||0),10+(rvGatherProfessions[key]===k.profession?5:0)));
 const locked=key=>p.busy||left===null||left===0||amount(key)===0;
 const choices=Object.entries(rvResources).map(([key,[en,ru,icon]])=>'<button type="button" class="rv-gather-choice" data-rv-members-action="gather-select" data-rv-members-id="'+key+'" aria-pressed="'+(chosen===key)+'" '+(locked(key)?'disabled':'')+'><span class="rv-resource-icon rv-'+key+'">'+rvGlyph(icon)+'</span><span><b>'+t(en,ru)+'</b><small>+'+amount(key)+' · '+Number(k.treasury?.[key]||0)+' / 5000</small></span></button>').join('');
 const confirm=Object.hasOwn(rvGatherProfessions,chosen)?'<button type="button" class="primary" data-rv-members-action="gather-confirm" data-rv-members-id="'+chosen+'" '+(locked(chosen)?'disabled':'')+'>'+t(p.busy?'Gathering…':'Confirm gathering',p.busy?'Сбор…':'Подтвердить сбор')+' +'+amount(chosen)+'</button>':'';
 return '<div class="rv-members-nav"><button type="button" data-rv-members-view="home">'+t('Back to kingdom','Назад в королевство')+'</button></div><h1>'+t('Gather resources','Сбор ресурсов')+'</h1><p class="rv-note">'+t('Contribute to the shared treasury. Each citizen has three actions per UTC day.','Пополняйте общую казну. У каждого гражданина три действия в день по UTC.')+'</p><div class="rv-notice"><b data-rv-actions-left>'+String(left??0)+' / 3 '+t('remaining','осталось')+'</b>'+(left===0?'<p>'+t('All daily actions used. Return after 00:00 UTC.','Все действия использованы. Возвращайтесь после 00:00 UTC.')+'</p>':'')+'</div><div class="rv-gather-choices">'+choices+'</div>'+confirm+(receipt?'<p class="rv-notice" role="status" data-rv-gather-receipt>'+t('Added to treasury','Добавлено в казну')+': +'+esc(String(receipt.amount))+' '+esc(t(...rvResources[receipt.resource].slice(0,2)))+' · +'+esc(String(receipt.xp))+' XP</p>':'')+(p.error?'<p role="alert" class="error">'+esc(rvError(p.error))+'</p>':'');
}
async function rvGatherAction(s,p,action,id){
 if(p.view!=='gather'||!s.kingdom||!Object.hasOwn(rvGatherProfessions,id))return;
 if(action==='gather-select'){p.selected=id;p.error='';rvPaint();return}
 if(action!=='gather-confirm'||p.selected!==id||!(rvGatherRemaining(s.kingdom)>0))return;
 const kingdomId=s.kingdom.id,key=kingdomId+':'+id;s.gatherNonces??=new Map();
 let nonce=s.gatherNonces.get(key);
 if(!nonce){try{nonce=crypto.randomUUID()}catch{p.error='network';rvPaint();return}s.gatherNonces.set(key,nonce)}
 p.busy=true;p.error='';rvPaint();
 try{
  const data=await api('/roomverse/kingdoms/'+encodeURIComponent(kingdomId)+'/actions',{resource:id,nonce});
  if(data?.kingdom?.id!==kingdomId||data?.result?.resource!==id||!Number.isInteger(data.result.amount)||!Number.isInteger(data.result.xp))throw Error('network');
  if(s.gatherNonces.get(key)===nonce)s.gatherNonces.delete(key);
  if(rvMemberCurrent(s,p)){s.kingdom=data.kingdom;p.receipt=data.result;p.selected=null}
 }catch(e){if(rvMemberCurrent(s,p)){if(rvAccessDenied(s,e))rvPaintEntries();else p.error=e.message}}
 finally{p.busy=false;if(rvMemberCurrent(s,p)||rvCurrent(s)&&rvOnPage()&&s.access===false)rvPaint()}
}
function rvLedgerHTML(p){
 const rows=p.entries.map(e=>{const label=Object.hasOwn(rvResources,e.resource)?rvResources[e.resource]:null,reason=e.reason==='construction'?t('Construction','Строительство'):e.reason==='founding'?t('Founding grant','Начальный капитал'):e.reason==='gathering'?t('Gathering','Сбор ресурсов'):e.reason;const time=new Date(e.created_at);return '<article class="rv-ledger-row"><div><b>'+esc(label?t(label[0],label[1]):t('Resource','Ресурс'))+'</b><small>'+esc(reason||'')+' · '+esc(Number.isFinite(time.getTime())?time.toLocaleString(lang==='ru'?'ru-RU':'en-GB'):'')+'</small></div><strong class="'+(e.delta<0?'rv-debit':'rv-credit')+'">'+(e.delta>0?'+':'')+esc(String(e.delta))+'</strong></article>'}).join('');
 return '<div class="rv-members-nav"><button type="button" data-rv-members-view="home">'+t('Back to kingdom','Назад в королевство')+'</button><button type="button" data-rv-members-refresh '+(p.busy?'disabled':'')+'>'+t('Refresh','Обновить')+'</button></div><h1>'+t('Treasury history','История казны')+'</h1><p class="rv-note">'+t('Recorded changes to your shared treasury.','Записанные изменения общей казны.')+'</p>'+(p.error?'<p role="alert" class="error">'+esc(rvError(p.error))+'</p>':'')+(p.busy?'<p role="status">'+t('Updating…','Обновление…')+'</p>':'')+'<div class="rv-ledger-list">'+(rows||(!p.busy&&!p.error?'<p class="rv-notice">'+t('No transactions yet.','Пока нет операций.')+'</p>':''))+'</div>'+(p.next?'<button type="button" data-rv-members-more '+(p.busy?'disabled':'')+'>'+t('Load more','Загрузить ещё')+'</button>':'');
}
async function rvMembersFetch(s,p,append=false){
 if(!rvMemberCurrent(s,p)||p.busy)return;
 p.busy=true;p.error='';rvPaint();
 try{
  if(p.view==='build'){
   const data=await api('/roomverse/me');if(!rvMemberCurrent(s,p))return;if(data?.kingdom?.id!==s.kingdom.id){s.membershipPanel=null;s.kingdom=data?.kingdom||null;rvPaint();return}s.kingdom=data.kingdom;
  }else if(p.view==='ledger'){
   const query=new URLSearchParams({limit:'20'});if(append&&p.next)query.set('after',p.next);
   const data=await api('/roomverse/kingdoms/'+encodeURIComponent(s.kingdom.id)+'/ledger?'+query);
   if(!rvMemberCurrent(s,p))return;
   const items=Array.isArray(data.entries)?data.entries:[];
   const seen=new Set(),merged=[];for(const e of [...(append?p.entries:[]),...items]){if(!e||typeof e.id!=='string'||seen.has(e.id))continue;seen.add(e.id);merged.push(e)}
   p.entries=merged;p.next=data.nextCursor&&data.nextCursor!==query.get('after')?data.nextCursor:null;
  }else if(['invites','invite-send'].includes(p.view)){
   const data=await api(p.view==='invite-send'?'/roomverse/kingdoms/'+encodeURIComponent(s.kingdom.id)+'/invitations':'/roomverse/invitations');
   if(rvMemberCurrent(s,p))p.invitations=Array.isArray(data[p.view==='invite-send'?'candidates':'invitations'])?data[p.view==='invite-send'?'candidates':'invitations']:[];
  }else if(p.view==='discover'){
   const query=new URLSearchParams({q:p.query,limit:'20'});if(append&&p.next)query.set('after',p.next);
   const [list,own]=await Promise.all([api('/roomverse/kingdoms?'+query),api('/roomverse/applications')]);
   if(!rvMemberCurrent(s,p))return;
   const items=Array.isArray(list.kingdoms)?list.kingdoms:[];
   p.kingdoms=append?[...p.kingdoms,...items.filter(k=>!p.kingdoms.some(x=>x.id===k.id))]:items;
   p.next=list.nextCursor||null;p.applications=own.applications||[];
  }else{
   const data=await api(p.view==='queue'?'/roomverse/kingdoms/'+encodeURIComponent(s.kingdom.id)+'/applications':'/roomverse/applications');
   if(rvMemberCurrent(s,p))p.applications=data.applications||[];
  }
 }catch(e){if(rvMemberCurrent(s,p)){if(rvAccessDenied(s,e)){rvPaintEntries();rvPaint()}else p.error=e.message}}
 finally{p.busy=false;if(rvMemberCurrent(s,p))rvPaint()}
}
function rvMembersView(view){
 const s=rvState;if(!rvCurrent(s)||!rvOnPage()||s.submitting)return;
 if(view==='home'){s.membershipPanel=null;rvLoad(s);return}
 if(!['discover','own','queue','leave','invites','invite-send','ledger','gather','profession','build'].includes(view)||view==='discover'&&s.kingdom||view==='queue'&&s.kingdom?.role!=='governor'||['leave','ledger','gather','profession','build'].includes(view)&&!s.kingdom||view==='invite-send'&&s.kingdom?.role!=='governor')return;
 const p={view,query:'',kingdoms:[],applications:[],invitations:[],entries:[],next:null,busy:false,error:''};s.membershipPanel=p;if(['leave','gather','profession'].includes(view))rvPaint();else rvMembersFetch(s,p);
}
async function rvMembersAction(action,id){
 const s=rvState,p=s?.membershipPanel;if(!p||!rvMemberCurrent(s,p)||p.busy)return;
 if(['build-slot','build-kind','build-start','build-complete'].includes(action))return rvBuildAction(s,p,action,id);
 if(['profession-select','profession-confirm'].includes(action))return rvProfessionAction(s,p,action,id);
 if(['gather-select','gather-confirm'].includes(action))return rvGatherAction(s,p,action,id);
 if(['invite','accept-invite','decline-invite','revoke-invite'].includes(action))return rvInvitesAction(s,p,action,id);
 let url,body;
 if(action==='leave'&&p.view==='leave'&&s.kingdom?.id===id){try{p.nonce??=crypto.randomUUID()}catch{p.error='network';rvPaint();return}url='/roomverse/kingdoms/'+encodeURIComponent(id)+'/leave';body={confirm:true,nonce:p.nonce}}
 else if(action==='apply'&&p.view==='discover'&&p.kingdoms.some(k=>k.id===id)){
  s.applicationNonces??=new Map();let nonce=s.applicationNonces.get(id);
  if(!nonce){try{nonce=crypto.randomUUID()}catch{p.error='network';rvPaint();return}s.applicationNonces.set(id,nonce)}
  url='/roomverse/kingdoms/'+encodeURIComponent(id)+'/applications';body={nonce};
 }else{
  const a=p.applications.find(x=>x.id===id);if(!a)return;
  if(action==='withdraw'&&p.view!=='queue'&&a.status==='pending')url='/roomverse/kingdoms/'+encodeURIComponent(a.kingdom_id)+'/applications/'+encodeURIComponent(id);
  else if(['approve','decline'].includes(action)&&p.view==='queue'&&s.kingdom?.role==='governor')url='/roomverse/kingdoms/'+encodeURIComponent(s.kingdom.id)+'/applications/'+encodeURIComponent(id);
  else return;
  body={action};
 }
 p.busy=true;p.error='';rvPaint();
 try{await api(url,body);if(action==='apply')s.applicationNonces.delete(id);p.busy=false;if(rvMemberCurrent(s,p)){if(action==='leave'){s.membershipPanel=null;s.kingdom=null;await rvLoad(s)}else await rvMembersFetch(s,p)}}
 catch(e){p.busy=false;if(rvMemberCurrent(s,p)){if(rvAccessDenied(s,e))rvPaintEntries();else p.error=e.message;rvPaint()}}
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-rv-members-view],[data-rv-members-action],[data-rv-members-refresh],[data-rv-members-more]');if(!b)return;
 ev.stopImmediatePropagation();
 if(b.hasAttribute('data-rv-members-view'))rvMembersView(b.dataset.rvMembersView);
 else if(b.hasAttribute('data-rv-members-action'))rvMembersAction(b.dataset.rvMembersAction,b.dataset.rvMembersId);
 else if(rvState?.membershipPanel)rvMembersFetch(rvState,rvState.membershipPanel,b.hasAttribute('data-rv-members-more'));
},true);
document.addEventListener('submit',ev=>{
 if(ev.target.id!=='rv-member-search')return;ev.preventDefault();ev.stopImmediatePropagation();
 const s=rvState,p=s?.membershipPanel;if(!p||p.busy)return;
 p.query=String(new FormData(ev.target).get('query')||'');p.next=null;rvMembersFetch(s,p);
},true);

function rvInvitesHTML(s,p){
 const send=p.view==='invite-send';
 const title=send?t('Invite citizens','Пригласить граждан'):t('Kingdom invitations','Приглашения в королевства');
 const description=send?t('Invite eligible existing connections. They must accept before becoming citizens.','Приглашайте подходящих пользователей из ваших контактов. Они должны принять приглашение, чтобы стать гражданами.'):t('Accept an invitation to join a kingdom, or decline it.','Примите приглашение, чтобы вступить в королевство, или отклоните его.');
 const rows=p.invitations.map(i=>'<article class="rv-member-row">'+(!send?rvShield(i.emblem):'')+'<div><b>'+esc(send?i.alias:i.name)+'</b><small>'+t(send?(i.invitation_id?'Invitation pending':'Eligible connection'):'Citizenship invitation',send?(i.invitation_id?'Приглашение отправлено':'Подходящий контакт'):'Приглашение на гражданство')+'</small></div><div class="rv-member-actions">'+(send?(i.invitation_id?rvMemberButton('revoke-invite',i.invitation_id,t('Revoke','Отозвать'),p.busy):rvMemberButton('invite',i.id,t('Invite','Пригласить'),p.busy)):rvMemberButton('accept-invite',i.id,t('Accept','Принять'),p.busy)+rvMemberButton('decline-invite',i.id,t('Decline','Отклонить'),p.busy))+'</div></article>').join('');
 return '<div class="rv-members-nav"><button type="button" data-rv-members-view="home">'+t('Back to kingdom','Назад в королевство')+'</button><button type="button" data-rv-members-refresh '+(p.busy?'disabled':'')+'>'+t('Refresh','Обновить')+'</button></div><h1>'+title+'</h1><p class="rv-note">'+description+'</p>'+(p.error?'<p role="alert" class="error">'+esc(rvError(p.error))+'</p>':'')+(p.busy?'<p role="status">'+t('Updating…','Обновление…')+'</p>':'')+'<div class="rv-members-list">'+(rows||(!p.busy&&!p.error?'<p class="rv-notice">'+t(send?'No eligible connections.':'No pending invitations.',send?'Нет подходящих контактов.':'Нет приглашений.')+'</p>':''))+'</div>';
}
async function rvInvitesAction(s,p,action,id){
 let url,body,inviteKey;
 if(action==='invite'&&p.view==='invite-send'&&s.kingdom?.role==='governor'&&p.invitations.some(i=>i.id===id&&!i.invitation_id)){
  s.invitationNonces??=new Map();const key=inviteKey=s.kingdom.id+':'+id;let nonce=s.invitationNonces.get(key);
  if(!nonce){try{nonce=crypto.randomUUID()}catch{p.error='network';rvPaint();return}s.invitationNonces.set(key,nonce)}
  url='/roomverse/kingdoms/'+encodeURIComponent(s.kingdom.id)+'/invitations';body={target:id,nonce};
 }else if(action==='revoke-invite'&&p.view==='invite-send'&&s.kingdom?.role==='governor'&&p.invitations.some(i=>i.invitation_id===id)){
  url='/roomverse/kingdoms/'+encodeURIComponent(s.kingdom.id)+'/invitations/'+encodeURIComponent(id);body={action:'revoke'};
 }else if(['accept-invite','decline-invite'].includes(action)&&p.view==='invites'){
  const i=p.invitations.find(x=>x.id===id);if(!i)return;
  url='/roomverse/kingdoms/'+encodeURIComponent(i.kingdom_id)+'/invitations/'+encodeURIComponent(id);body={action:action==='accept-invite'?'accept':'decline'};
 }else return;
 p.busy=true;p.error='';rvPaint();
 try{
  await api(url,body);
  if(action==='invite')s.invitationNonces.delete(inviteKey);
  p.busy=false;
  if(rvMemberCurrent(s,p)){if(action==='accept-invite'){s.membershipPanel=null;await rvLoad(s)}else await rvMembersFetch(s,p)}
 }catch(e){p.busy=false;if(rvMemberCurrent(s,p)){if(rvAccessDenied(s,e))rvPaintEntries();else p.error=e.message;rvPaint()}}
}
