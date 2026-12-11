'use strict';
// Deliberately network-first: never cache authenticated responses, messages, profiles or images.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin||req.mode!=='navigate'||u.pathname!=='/')return;
 event.respondWith(fetch(req).catch(()=>new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#15171c"><title>KruGo — Offline</title><body style="background:#15171c;color:#f2f3f6;font:16px system-ui;padding:32px"><h1 style="color:#ffac70">KruGo.</h1><p>Connection unavailable. Reconnect and reopen KruGo.</p><p>Нет соединения. Подключитесь к интернету и снова откройте KruGo.</p><p><a style="color:#ffac70" href="/">Try again / Повторить</a></p></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
