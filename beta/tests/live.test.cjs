'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),v=require('../live');
const body={title:'  Fictional test  ',topic:'games',duration:60,capacity:12,language:'ru'};
test('valid live room options',()=>assert.deepEqual(v.options(body),{...body,title:'Fictional test'}));
test('invalid room options rejected',()=>{for(const bad of [{title:''},{title:'a'.repeat(81)},{duration:999},{capacity:1000},{topic:'unknown'},{language:'bad'}])assert.equal(v.options({...body,...bad}),null)});
