'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),v=require('../live');
const body={title:'  Fictional test  ',topic:'games',duration:60,capacity:12,language:'ru'};
test('valid live room options',()=>assert.deepEqual(v.options(body),{...body,title:'Fictional test'}));
test('invalid room options rejected',()=>{for(const bad of [{title:''},{title:'a'.repeat(81)},{duration:999},{capacity:1000},{topic:'unknown'},{language:'bad'}])assert.equal(v.options({...body,...bad}),null)});

test('scheduled dates require UTC and a 5-minute to 30-day future window',()=>{const now=Date.parse('2026-01-01T00:00:00.000Z');assert.equal(v.scheduleTime('2026-01-01T00:10:00.000Z',now),'2026-01-01T00:10:00.000Z');for(const x of [null,'2026-01-01T00:00','2026-01-01T00:04:59.000Z','2026-02-01T00:00:00.000Z'])assert.equal(v.scheduleTime(x,now),null)});

test('weekly series validates every date and preserves three-room maximum',()=>{const now=Date.parse('2026-01-01T00:00:00.000Z');assert.deepEqual(v.weeklyDates('2026-01-02T18:00:00.000Z',3,now),['2026-01-02T18:00:00.000Z','2026-01-09T18:00:00.000Z','2026-01-16T18:00:00.000Z']);assert.equal(v.weeklyDates('2026-01-25T18:00:00.000Z',2,now),null);assert.equal(v.weeklyDates('2026-01-02T18:00:00.000Z',4,now),null);assert.equal(v.weeklyDates('2026-01-02T18:00:00.000Z','2',now),null)});
