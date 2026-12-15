'use strict';
// Shared art direction for every chapter after the opening: section numbering,
// headline reveals and the pleat dividers. Presentation only; no content is hidden
// from assistive technology and reduced-motion visitors see the final state.
(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const chapters=[['#new-arrivals','01'],['#categories','02'],['#shop','03'],['#lookbook','04'],['#studio','05'],['#rail','06']];
 const found=[];
 for(const [selector,no] of chapters){const s=document.querySelector(selector);if(!s)continue;s.dataset.no=no;s.classList.add('ff-sec');found.push(s)}
 if(!found.length||reduced.matches||!('IntersectionObserver'in window))return;
 document.documentElement.classList.add('ff-art-on');
 const io=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('ff-in');io.unobserve(e.target)}},{threshold:.12,rootMargin:'0px 0px -8% 0px'});
 found.forEach(s=>io.observe(s));
 // A slow drift on the section numerals gives the page depth while scrolling.
 let frame=0;
 const drift=()=>{frame=0;for(const s of found){const r=s.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)continue;s.style.setProperty('--drift',((r.top/innerHeight)*-40).toFixed(1)+'px')}};
 addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(drift)},{passive:true});drift();
})();
