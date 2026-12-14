/* KruGo image preparation — originals remain on the device. */
(() => {
 'use strict';
 const maxBytes=150*1024;
 function geometry(w,h,W,H,fit,x=.5,y=.5){
  const k=fit==='contain'?Math.min(W/w,H/h):Math.max(W/w,H/h);
  return {x:(W-w*k)*x,y:(H-h*k)*y,w:w*k,h:h*k};
 }
 function draw(canvas,img,kind,fit,x,y){
  canvas.width=kind==='liveCover'?600:kind==='cover'?1200:256;canvas.height=kind==='liveCover'?800:kind==='cover'?400:256;
  const W=canvas.width,H=canvas.height,w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,ctx=canvas.getContext('2d',{alpha:false});
  ctx.fillStyle='#efe4d9';ctx.fillRect(0,0,W,H);
  if(fit==='contain'){
   let g=geometry(w,h,W,H,'cover');ctx.save();ctx.filter='blur(28px) brightness(0.78)';ctx.drawImage(img,g.x-40,g.y-40,g.w+80,g.h+80);ctx.restore();
  }
  let g=geometry(w,h,W,H,fit,x,y);ctx.drawImage(img,g.x,g.y,g.w,g.h);
  for(let q=.86;q>=.34;q-=.08){let uri=canvas.toDataURL('image/jpeg',q);if((uri.length-23)*.75<=maxBytes)return uri}
  throw Error('Image cannot be compressed sufficiently');
 }
 function load(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)return Promise.reject(Error('Choose a JPG, PNG or WebP under 10 MB'));
  return new Promise((resolve,reject)=>{const u=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(u);if(img.naturalWidth*img.naturalHeight>32000000||Math.min(img.naturalWidth,img.naturalHeight)<100){reject(Error('Choose an image at least 100 pixels wide and high, under 32 megapixels'));return}resolve(img)};img.onerror=()=>{URL.revokeObjectURL(u);reject(Error('Cannot open this image'))};img.src=u});
 }
 window.KruGoImages={load,draw,geometry};
})();
