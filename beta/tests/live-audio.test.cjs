'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),v=require('../live-audio');
test('bounded signaling formats',()=>{assert.equal(v.MAX_PEERS,6);assert.equal(v.validSignal({type:'offer',sdp:'v=0\r\n'}),true);assert.equal(v.validSignal({type:'ice',candidate:'candidate:test',sdpMid:'0',sdpMLineIndex:0}),true);for(const x of [null,[],{type:'video'},{type:'offer',sdp:'v=0'+'x'.repeat(18001)},{type:'ice',candidate:'x'.repeat(1025),sdpMid:'0',sdpMLineIndex:0}])assert.equal(v.validSignal(x),false)});
