'use strict';
// Apply the saved palette before the stylesheet and first paint on every page.
(()=>{const allowed=['premium','cream','orange'];let saved;try{saved=localStorage.getItem('krugo.beta.palette.v3')}catch{}const requested=new URLSearchParams(location.search).get('palette');const id=allowed.includes(requested)?requested:allowed.includes(saved)?saved:'premium';document.documentElement.dataset.palette=id;const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',id==='cream'?'#f5f0e5':id==='orange'?'#fffaf6':'#15171c')})();
