'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{validCode}=require('../referrals');
test('referral code requires 48 lowercase hex characters',()=>{assert.equal(validCode('a'.repeat(48)),true);for(const x of [null,123,'a'.repeat(47),'G'.repeat(48),'a'.repeat(49),'../'+ 'a'.repeat(45)])assert.equal(validCode(x),false)});
