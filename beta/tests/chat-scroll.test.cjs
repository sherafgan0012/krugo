'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const line=src.split('\n').find(x=>x.startsWith('function replaceGroupChatContent('));
const fn=new Function('messageMotionSnapshot','animateNewMessages',line+';return replaceGroupChatContent')(()=>new Set(),()=>{});
function dom({top=200,old=220,replacement=280,removed=false}={}){
 let content='before',rows=[{dataset:{liveComment:'anchor'},getBoundingClientRect:()=>({top:old,bottom:old+50})}];
 const el={scrollHeight:1000,clientHeight:250,scrollTop:top,getBoundingClientRect:()=>({top:200}),querySelectorAll:()=>rows};
 Object.defineProperty(el,'innerHTML',{get:()=>content,set:value=>{content=value;rows=removed?[]:[{dataset:{liveComment:'anchor'},getBoundingClientRect:()=>({top:replacement,bottom:replacement+50})}]}});
 return el;
}
test('forced refresh keeps the visible row anchored instead of jumping to latest',()=>{const el=dom();fn(el,'after',true);assert.equal(el.scrollTop,260)});
test('if the anchor was removed keep the old numeric position',()=>{const el=dom({removed:true});fn(el,'after',true);assert.equal(el.scrollTop,200)});
test('explicit initial load or send follows latest, including an unchanged snapshot',()=>{const el=dom();fn(el,'before',true,true);assert.equal(el.scrollTop,1000);el.scrollTop=100;fn(el,'after',true,true);assert.equal(el.scrollTop,1000)});
test('reader already at the bottom continues following latest',()=>{const el=dom({top:745});fn(el,'after');assert.equal(el.scrollTop,1000)});
test('unchanged forced refresh does not disturb an older reading position',()=>{const el=dom();fn(el,'before',true);assert.equal(el.scrollTop,200)});
