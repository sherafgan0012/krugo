'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createChatStreams,channelKey}=require('../chat-streams');
function harness(allowed=true){
 const timers=[],queries=[];
 const hub=createChatStreams({query:async(sql,params)=>{queries.push({sql,params});return {rowCount:allowed?1:0}}},{max:4,perUser:2,setTimeout:(fn,delay)=>{const t={fn,delay};timers.push(t);return t},clearTimeout:t=>{if(t)t.cancelled=true},setInterval:()=>({}),clearInterval:()=>{}});
 function response(){const r=new EventEmitter();return Object.assign(r,{headers:{},body:'',statusCode:200,set(h){this.headers=h;return this},flushHeaders(){},write(body){this.body+=body;return true},end(){this.writableEnded=true;this.emit('close')},status(n){this.statusCode=n;return this},json(x){this.jsonBody=x;return this}})}
 async function flush(){for(const t of timers.filter(x=>x.delay===200&&!x.cancelled&&!x.ran)){t.ran=true;t.fn();await Promise.resolve();await Promise.resolve();await Promise.resolve()}}
 return {hub,response,flush,queries};
}
test('private conversation channel is symmetric and distinct from group channels',()=>{
 assert.equal(channelKey('private','a','b'),channelKey('private','b','a'));
 assert.notEqual(channelKey('private','a','b'),channelKey('group','a','b'));
});
test('coalesced invalidations are scoped, reauthorized and contain no message content',async()=>{
 const h=harness(),a=h.response(),b=h.response(),c=h.response();
 h.hub.open('group','one','a','token-a',a);h.hub.open('group','one','b','token-b',b);h.hub.open('group','two','c','token-c',c);
 h.hub.signal('group','one','a');h.hub.signal('group','one','a');await h.flush();
 assert.ok(a.body.includes('event: chat\ndata: 1'));assert.ok(b.body.includes('event: chat\ndata: 1'));assert.ok(!c.body.includes('event: chat'));
 assert.equal(h.queries.length,2);assert.ok(h.queries.every(q=>q.sql.includes('token_hash')&&q.sql.includes('beta_blocks')));assert.deepEqual(h.queries[0].params,['a','token-a','one',['a']]);
});
test('authorization failure suppresses invalidations; connection caps and cleanup are enforced',async()=>{
 const h=harness(false),a=h.response(),b=h.response(),c=h.response();
 h.hub.open('private','b','a','token-a',a);h.hub.open('group','x','a','token-a',b);h.hub.open('group','y','a','token-a',c);
 assert.equal(c.statusCode,429);assert.equal(h.hub.stats().total,2);
 h.hub.signal('private','a','b');await h.flush();assert.ok(!a.body.includes('event: chat'));
 a.end();b.end();assert.deepEqual(h.hub.stats(),{total:0,channels:0});
});
