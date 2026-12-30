// Swipeable photo carousels with keyboard-accessible controls.
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
for(const project of document.querySelectorAll('[data-project-carousel]')){
 const rail=project.querySelector('[data-project-rail]');
 const controls=project.querySelector('[data-project-controls]');
 const prev=project.querySelector('[data-project-prev]');
 const next=project.querySelector('[data-project-next]');
 const status=project.querySelector('[data-project-status]');
 const total=rail.children.length;
 let current=0, queued=false;
 function update(){const i=Math.max(0,Math.min(total-1,Math.round(rail.scrollLeft/Math.max(1,rail.clientWidth))));
  if(i!==current){current=i;status.textContent=(i+1)+' / '+total;}
  prev.disabled=current===0;next.disabled=current===total-1;
 }
 function go(i){rail.scrollTo({left:Math.max(0,Math.min(total-1,i))*rail.clientWidth,behavior:reduceMotion.matches?'auto':'smooth'});}
 prev.addEventListener('click',()=>go(current-1));next.addEventListener('click',()=>go(current+1));
 rail.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;update();});}},{passive:true});
 rail.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();go(current+(event.key==='ArrowRight'?1:-1));}});
 controls.hidden=false;update();
 const observer=new ResizeObserver(()=>{rail.scrollTo({left:current*rail.clientWidth,behavior:'instant'});update();});observer.observe(rail);
}
// Preserve local previews and open the actual public Instagram embed only on request.
const dialog=document.querySelector('[data-instagram-dialog]');
if(dialog&&typeof dialog.showModal==='function'){
 const original=dialog.querySelector('[data-instagram-original]');
 const embed=dialog.querySelector('[data-instagram-embed]');
 const title=dialog.querySelector('[data-instagram-title]');
 let trigger;
 for(const link of document.querySelectorAll('[data-instagram-post]')){
  link.addEventListener('click',event=>{
   if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
   const url=new URL(link.href);
   if(url.origin!=='https://www.instagram.com'||!/^\/(p|reel)\/[A-Za-z0-9_-]+\/$/.test(url.pathname))return;
   event.preventDefault();trigger=link;title.textContent=link.dataset.postTitle;original.href=url.href;
   const frame=document.createElement('iframe');frame.title=link.dataset.postTitle+' on Instagram';
   frame.src=url.origin+url.pathname+'embed/';frame.allow='encrypted-media; fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
   embed.replaceChildren(frame);dialog.showModal();dialog.querySelector('[data-instagram-close]').focus();
  });
 }
 dialog.querySelector('[data-instagram-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
 dialog.addEventListener('close',()=>{embed.replaceChildren();trigger?.focus();});
}