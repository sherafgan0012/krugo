(function(){
'use strict';
const E=typeof module==='object'&&module.exports?require('./chess-engine'):globalThis.KruChessEngine;
const levels={beginner:{depth:0,budget:0},casual:{depth:1,budget:600},advanced:{depth:2,budget:1800},expert:{depth:3,budget:5000}};
const val={p:100,n:320,b:330,r:500,q:900,k:0};
function evaluate(p){let score=0;for(let i=0;i<128;i++){if(i&0x88)continue;const piece=p.b[i];if(piece==='.')continue;const type=piece.toLowerCase(),white=piece===piece.toUpperCase(),file=i&7,rank=i>>4,center=7-Math.abs(file-3.5)-Math.abs(rank-3.5);let v=val[type];if(type==='n'||type==='b')v+=center*7;if(type==='p')v+=(white?6-rank:rank-1)*7+center*3;if(type==='k')v-=center*3;score+=(white?1:-1)*v}return score*p.t}
function order(p,m){const victim=m[3]==='ep'?'p':p.b[m[1]].toLowerCase();return (val[victim]||0)*10-(victim!=='.'?(val[p.b[m[0]].toLowerCase()]||0):0)+(m[2]?val[m[2]]*8:0)}
function choose(p,level='casual',random=Math.random){const cfg=levels[level];if(!cfg)throw Error('Unknown practice difficulty');const moves=E.legal(p);if(!moves.length)return null;if(!cfg.depth)return E.key(moves[Math.min(moves.length-1,Math.floor(random()*moves.length))]);let nodes=0,stopped=false,best=moves[0],root=moves.slice().sort((a,b)=>order(p,b)-order(p,a));
function search(pos,depth,alpha,beta,ply){if(++nodes>cfg.budget){stopped=true;return evaluate(pos)}const all=E.legal(pos);if(!all.length)return E.checked(pos)?-100000+ply:0;if(depth===0)return evaluate(pos);let max=-Infinity;for(const m of all.sort((a,b)=>order(pos,b)-order(pos,a))){const value=-search(E.apply(pos,m),depth-1,-beta,-alpha,ply+1);if(stopped)return value;max=Math.max(max,value);alpha=Math.max(alpha,value);if(alpha>=beta)break}return max}
for(let depth=1;depth<=cfg.depth;depth++){let value=-Infinity,choice=best;const scores=[];for(const m of root){const score=-search(E.apply(p,m),depth-1,-Infinity,-value,1);if(stopped)break;scores.push([m,score]);if(score>value){value=score;choice=m}}if(stopped)break;best=choice;root=scores.sort((a,b)=>b[1]-a[1]).map(x=>x[0])}return E.key(best)}
const api={choose,levels};if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.KruChessBot=api;
})();
