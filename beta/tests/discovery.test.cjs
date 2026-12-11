const test=require('node:test');
const assert=require('node:assert/strict');
const d=require('../public/discovery.js');
const today='2026-12-11';
const base={city:'Saint Petersburg',category:'coffee',capacity:6,count:2};
const event=(title,date,extra={})=>({...base,title,meeting_at:date?date+'T12:00:00+03:00':null,...extra});
const rows=[event('Friday',today,{area:'Central'}),event('Saturday','2026-12-12',{area:'Central',count:6}),event('Sunday','2026-12-13',{area:'Petrogradsky'}),event('Flexible',null,{city:'Moscow'}),event('Old','2026-12-10'),event('Finished',today,{completed_at:'2026-12-11'}),event('Deleted',today,{deleted_at:'2026-12-11'})];
const names=filters=>d.filterEvents(rows,filters,today).map(e=>e.title);
test('date is Moscow local, including midnight boundaries',()=>assert.equal(d.dateKey('2026-12-10T21:15:00Z'),today));
test('all hides completed, deleted and past events, includes unscheduled',()=>assert.deepEqual(names({}),['Friday','Saturday','Sunday','Flexible']));
test('today and tomorrow',()=>{assert.deepEqual(names({when:'today'}),['Friday']);assert.deepEqual(names({when:'tomorrow'}),['Saturday'])});
test('weekend Friday through Sunday and next weekend on Monday',()=>{assert.deepEqual(names({when:'weekend'}),['Saturday','Sunday']);assert.deepEqual(d.weekend('2026-12-13'),['2026-12-12','2026-12-13']);assert.deepEqual(d.weekend('2026-12-14'),['2026-12-19','2026-12-20']);assert.deepEqual(d.filterEvents(rows,{when:'weekend'},'2026-12-13').map(e=>e.title),['Sunday'])});
test('flexible date and city filters combine',()=>assert.deepEqual(names({when:'flexible',city:'Moscow'}),['Flexible']));
test('area matches normalized value, availability excludes full events',()=>{assert.deepEqual(names({area:' central ',available:true}),['Friday']);assert.deepEqual(d.areaOptions(rows,'Saint Petersburg',today),['Central','Petrogradsky'])});
test('search includes city, category, area, description and place',()=>{assert.deepEqual(names({query:'PETROGRADSKY'}),['Sunday']);assert.deepEqual(d.filterEvents([event('walk',today,{location:'Fictional Park',description:'quiet route'})],{query:'quiet route'},today).map(e=>e.title),['walk'])});
test('calendar arithmetic crosses year boundary',()=>assert.equal(d.addDays('2026-12-31',1),'2027-01-01'));

test('discussion category separates global conversations from local meetups',()=>{const group={...base,id:'discussion-test',title:'Discussion test',category:'social',discussion_only:true,meeting_at:null,city:'All cities'};const meetup=event('meetup',today,{category:'social'});assert.deepEqual(d.filterEvents([group,meetup],{city:'Saint Petersburg',category:'discussion'},today).map(e=>e.id),['discussion-test']);assert.deepEqual(d.filterEvents([group,meetup],{category:'social'},today).map(e=>e.title),['meetup']);assert.equal(d.filterEvents([group],{when:'today'},today).length,0)});
