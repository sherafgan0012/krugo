'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const sharp=require('sharp');
const {normalize}=require('../media');
const uri=b=>'data:image/jpeg;base64,'+b.toString('base64');
test('canonical test banners and avatars are accepted and re-encoded',async()=>{
 for(const [kind,w,h] of [['cover',1200,400],['liveCover',600,800],['avatar',256,256]]){
  const source=await sharp({create:{width:w,height:h,channels:3,background:'#d68243'}}).jpeg().toBuffer();
  const out=await normalize(uri(source),kind),m=await sharp(out).metadata();
  assert.equal(m.format,'jpeg');assert.equal(m.width,w);assert.equal(m.height,h);assert.ok(out.length<=150*1024);assert.equal(m.exif,undefined);
 }
 assert.equal(await normalize(null,'cover'),null);
});
test('reject mislabeled, oversized, malformed or wrong-dimension images',async()=>{
 const portrait=await sharp({create:{width:400,height:1200,channels:3,background:'#a74735'}}).jpeg().toBuffer();
 await assert.rejects(normalize(uri(portrait),'cover'));
 await assert.rejects(normalize('data:image/jpeg;base64,AAAA','avatar'));
 await assert.rejects(normalize('data:image/png;base64,AAAA','cover'));
 await assert.rejects(normalize(uri(Buffer.alloc(160*1024)),'cover'));
});
