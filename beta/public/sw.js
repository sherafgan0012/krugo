'use strict';
// Only the public app shell is stored. Never cache authenticated API responses,
// messages, user profiles, uploaded images, or any other private content.
const CACHE='krugo-public-shell-438';
const SHELL='/';
const ASSETS=['/telegram-ui.js?v=404','/yandex-ui.js?v=404','/chat-ui.js?v=419','/push-ui.js?v=404','/app-icon-192.png?v=5','/krugo-logo.webp?v=5','/app-icon-512.webp?v=5','/theme-init.js?v=404','/style.css?v=437','/discovery.js?v=344','/images.js?v=404','/media-ui.js?v=404','/chess-engine.js?v=436','/chess-bot.js?v=436','/chess-bot-worker.js?v=436','/games-ui.js?v=438','/game-art-chess.svg?v=404','/game-art-trivia.svg?v=404','/game-art-impostor.svg?v=404','/game-art-mission.svg?v=404','/game-art-codebreaker.svg?v=404','/install-device.js?v=360','/pilot-ui.js?v=369','/live-ui.js?v=437','/live-art-all.svg?v=404','/live-art-following.svg?v=404','/live-art-social.svg?v=404','/live-art-games.svg?v=404','/live-art-quiz.svg?v=404','/live-art-language.svg?v=404','/live-audio-ui.js?v=404','/app.js?v=437'];
const publicRequest=url=>new Request(url,{credentials:'omit',cache:'reload',redirect:'error'});
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll([SHELL,...ASSETS].map(publicRequest));await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('krugo-public-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin)return;
 if(req.mode==='navigate'&&u.pathname==='/'){
   const fresh=(async()=>{const response=await fetch(publicRequest(SHELL));if(response.ok&&response.headers.get('content-type')?.includes('text/html')){const cache=await caches.open(CACHE);await cache.put(SHELL,response.clone())}return response})();
   event.waitUntil(fresh.then(()=>{},()=>{}));
   event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fresh;if(response.ok)return response;return (await cache.match(SHELL))||response}catch(err){const cached=await cache.match(SHELL);if(cached)return cached;throw err}})());
 }else if(ASSETS.includes(u.pathname+u.search)){
   event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(req);if(cached)return cached;const response=await fetch(publicRequest(u.pathname+u.search));if(response.ok)await cache.put(req,response.clone());return response})());
 }
});

self.addEventListener('push',event=>{let p={};try{p=event.data?.json()||{}}catch{}const body=typeof p.body==='string'?p.body.slice(0,160):'У вас новые уведомления KruGo.';const tag=typeof p.tag==='string'&&/^krugo-[a-z0-9-]{1,32}$/.test(p.tag)?p.tag:'krugo-notice';event.waitUntil(self.registration.showNotification('KruGo',{body,tag,icon:'/app-icon-192.png?v=5',badge:'/app-icon-192.png?v=5',data:{type:'krugo-notifications'}}))});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});const client=windows.find(c=>new URL(c.url).origin===self.location.origin&&new URL(c.url).pathname==='/');if(client){await client.focus();client.postMessage({type:'krugo-notifications'})}else await self.clients.openWindow('/?notifications=1')})())});
