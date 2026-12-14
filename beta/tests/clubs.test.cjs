'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{validClub,message}=require('../clubs');
test('only known club identifiers accepted',()=>{for(const id of ['chess','quiz','language','social'])assert.equal(validClub(id),true);for(const id of ['constructor','__proto__','bad',null])assert.equal(validClub(id),false)});
test('club posts trimmed and bounded',()=>{assert.equal(message(' hi '),'hi');assert.equal(message('a'.repeat(1000)).length,1000);for(const value of [' ','a'.repeat(1001),null,1])assert.equal(message(value),null)});
