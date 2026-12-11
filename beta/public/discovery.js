/* Pure date and discovery logic, shared by browser and automated tests. */
(function(root){
  'use strict';
  const dateKey=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
  const addDays=(key,days)=>{const d=new Date(key+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)};
  const weekend=key=>{const day=new Date(key+'T12:00:00Z').getUTCDay();const start=day===0?addDays(key,-1):addDays(key,(6-day+7)%7);return [start,addDays(start,1)]};
  const normalize=value=>String(value??'').trim().normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
  const eventDay=e=>e?.meeting_at?dateKey(e.meeting_at):'';
  const hasSpace=e=>!e.join_locked&&Number(e.count)<Number(e.capacity);
  const isUpcoming=(e,today)=>!e.completed_at&&!e.deleted_at&&(!eventDay(e)||eventDay(e)>=today);
  function filterEvents(events,filters={},today=dateKey(Date.now()),localize={}){
    const q=normalize(filters.query),city=filters.city||'all',area=normalize(filters.area||''),category=filters.category||'all',when=filters.when||'all';
    const [sat,sun]=weekend(today);
    return events.filter(e=>{
      if(!isUpcoming(e,today))return false;
      const d=eventDay(e);
      if(!e.discussion_only&&city!=='all'&&e.city!==city)return false;
      if(area&&normalize(e.area)!==area)return false;
      if(category!=='all'&&(e.discussion_only?'discussion':e.category)!==category)return false;
      if(filters.available&&!hasSpace(e))return false;
      if(when==='today'&&d!==today)return false;
      if(when==='tomorrow'&&d!==addDays(today,1))return false;
      if(when==='weekend'&&(!d||d<sat||d>sun))return false;
      if(when==='flexible'&&d)return false;
      if(q&&!normalize([e.title,e.description,e.location,e.area,e.city,localize.city?.(e.city),localize.category?.(e.category)].join(' ')).includes(q))return false;
      return true;
    }).sort((a,b)=>{
      if(Boolean(a.discussion_only)!==Boolean(b.discussion_only))return a.discussion_only?-1:1;const x=eventDay(a),y=eventDay(b);
      return (x||'9999-12-31').localeCompare(y||'9999-12-31')||Number(hasSpace(b))-Number(hasSpace(a))||String(a.title).localeCompare(String(b.title));
    });
  }
  function areaOptions(events,city='all',today=dateKey(Date.now())){
    const m=new Map();
    for(const e of events)if(isUpcoming(e,today)&&(city==='all'||e.city===city)&&normalize(e.area))m.set(normalize(e.area),String(e.area).trim());
    return [...m.values()].sort((a,b)=>a.localeCompare(b));
  }
  const api={dateKey,addDays,weekend,normalize,eventDay,isUpcoming,filterEvents,areaOptions};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.KruGoDiscovery=api;
})(globalThis);
