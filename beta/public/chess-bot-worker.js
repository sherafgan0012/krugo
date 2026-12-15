'use strict';
importScripts('/chess-engine.js?v=454','/chess-bot.js?v=436');
self.onmessage=ev=>{const {position,level}=ev.data;try{self.postMessage({move:self.KruChessBot.choose(position,level)})}catch{self.postMessage({error:true})}};
