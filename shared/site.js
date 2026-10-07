
const menu=document.querySelector('.menu-toggle');
const navigation=document.querySelector('#navigation');
menu?.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));navigation.classList.toggle('is-open',open);});
navigation?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{menu.setAttribute('aria-expanded','false');navigation.classList.remove('is-open');}));
document.addEventListener('keydown',event=>{if(event.key==='Escape'){menu?.setAttribute('aria-expanded','false');navigation?.classList.remove('is-open');}});
document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{
  const group=button.closest('section');
  group.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  group.querySelectorAll('[data-category]').forEach(item=>item.hidden=button.dataset.filter!=='all'&&item.dataset.category!==button.dataset.filter);
}));
const box=document.querySelector('.lightbox');
let current=0, visible=[],trigger;
const update=()=>{const button=visible[current];box.querySelector('.lightbox-image').src=button.dataset.photo;box.querySelector('.lightbox-image').alt=button.querySelector('img').alt;box.querySelector('.lightbox-caption').textContent=button.dataset.caption;box.querySelector('.lightbox-count').textContent=`${current+1} / ${visible.length}`;};
document.querySelectorAll('.photo-open').forEach(button=>button.addEventListener('click',()=>{
  visible=[...button.closest('section').querySelectorAll('.photo-open')].filter(b=>!b.closest('[hidden]'));current=visible.indexOf(button);trigger=button;update();box.showModal();document.body.style.overflow='hidden';
}));
box?.querySelector('.lightbox-close').addEventListener('click',()=>box.close());
box?.addEventListener('click',e=>{if(e.target===box)box.close();});
box?.addEventListener('close',()=>{document.body.style.overflow='';trigger?.focus();});
const next=(step)=>{if(!visible.length)return;current=(current+step+visible.length)%visible.length;update();};
box?.querySelector('.lightbox-prev').addEventListener('click',()=>next(-1));
box?.querySelector('.lightbox-next').addEventListener('click',()=>next(1));
box?.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();next(1);}if(e.key==='ArrowLeft'){e.preventDefault();next(-1);}});
const scenes=[...document.querySelectorAll('.hero-scene')];
document.querySelectorAll('[data-scene]').forEach(button=>button.addEventListener('click',()=>{
  scenes.forEach((scene,i)=>scene.hidden=i!==Number(button.dataset.scene));
  document.querySelectorAll('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  document.querySelector('.scene-number').textContent='0'+(Number(button.dataset.scene)+1);
}));
