'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/chat-ui.js'),'utf8');
const parts=['function chatActionScope(','async function chatMutate(','async function chatInfo(','function chatSetRows('].map(prefix=>{const line=src.split('\n').find(l=>l.startsWith(prefix));assert.ok(line,prefix);return line}).join('\n');
function harness(){
 const pending=[];const api=()=>new Promise((resolve,reject)=>pending.push({resolve,reject}));
 const build=new Function('api',parts+`
 let seq=0,ctx={id:'a',scope:'private',rows:new Map(),selected:new Set(),selecting:true,reply:null},current=ctx,overlay={},closed=0,opened=0,reloaded=0;
 const chatCurrent=()=>current,chatContextFor=()=>ctx,chatBase=()=>'/people/a',document={querySelector:()=>overlay},closeDialog=()=>{closed++;overlay=null},chatReload=async()=>{reloaded++},dialog=()=>{opened++;return {classList:{add(){}}}},t=a=>a,esc=String,chatBody=m=>m.body;
 return {ctx,chatMutate,chatInfo,chatSetRows,replaceDialog:()=>{overlay={}},navigate:()=>{seq++;current={...ctx}},state:()=>({closed,opened,reloaded})};
 `);
 return {...build(api),pending};
}
test('stale message details do not open a dialog after navigation or a different menu',async()=>{const h=harness();const a=h.chatInfo(h.ctx,{id:'1'});h.navigate();h.pending[0].resolve({});await a;assert.equal(h.state().opened,0);const other=harness();const b=other.chatInfo(other.ctx,{id:'1'});other.replaceDialog();other.pending[0].resolve({});await b;assert.equal(other.state().opened,0)});
test('mutation completion cannot dismiss a new overlay or reload a different conversation',async()=>{const h=harness(),a=h.chatMutate(h.ctx,'star',['1']);h.navigate();h.pending[0].resolve({});assert.equal(await a,false);assert.deepEqual(h.state(),{closed:0,opened:0,reloaded:0});const other=harness(),b=other.chatMutate(other.ctx,'star',['1']);other.replaceDialog();other.pending[0].resolve({});assert.equal(await b,true);assert.deepEqual(other.state(),{closed:0,opened:0,reloaded:1})});
test('current mutation closes only its own dialog and obsolete errors are ignored',async()=>{const h=harness(),a=h.chatMutate(h.ctx,'star',['1']);h.pending[0].resolve({});assert.equal(await a,true);assert.equal(h.state().closed,1);const stale=harness(),b=stale.chatMutate(stale.ctx,'star',['1']);stale.navigate();stale.pending[0].reject(Error('obsolete'));assert.equal(await b,false)});
test('reply draft follows edited message and clears when message is deleted',()=>{const h=harness();h.ctx.reply={id:'1',body:'old'};h.chatSetRows('private','a',[{id:'1',body:'new'}]);assert.equal(h.ctx.reply.body,'new');h.chatSetRows('private','a',[{id:'1',deleted_at:'now'}]);assert.equal(h.ctx.reply,null)});
