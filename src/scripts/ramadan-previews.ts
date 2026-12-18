import previews from '../data/ramadan-2027-previews.json';
import { initSlideZoom } from './ramadan-slide-zoom';

export function initRamadanPreviews(root:HTMLElement, onView:(index:number)=>void) {
  const query = <T extends Element>(selector:string) => root.querySelector<T>(selector)!;
  const section=query<HTMLElement>('.samples');
  const image=query<HTMLImageElement>('#pageEx');
  const enlarge=query<HTMLButtonElement>('.preview-sheet');
  const panels=Array.from(root.querySelectorAll<HTMLElement>('.change-copy'));
  const dialog=query<HTMLDialogElement>('[data-slide-dialog]');
  const dialogImage=query<HTMLImageElement>('[data-dialog-image]');
  let current=0, enlarged=0, visible=false, returnToForm=false, opener:HTMLElement|null=null;
  const normalize=(index:number)=>(index+previews.length)%previews.length;
  const src=(index:number)=>`/assets/richmedia-ramadan-2027/v2/${previews[index].image}.webp`;
  const paint=(index:number)=> {
    current=normalize(index);
    panels.forEach((panel,i)=>panel.setAttribute('aria-hidden',String(i!==current)));
    image.src=src(current);
    image.srcset=`${src(current).replace('.webp','-800.webp')} 800w, ${src(current)} 1920w`;
    image.alt=previews[current].alt;
    query('#ticker b').textContent=String(current+1).padStart(2,'0');
    enlarge.setAttribute('aria-label',`Agrandir l’extrait ${current+1} sur ${previews.length} · ${previews[current].title}`);
    if (visible) onView(current);
  };
  const show=(index:number)=> {
    enlarged=normalize(index);
    zoom.reset();
    dialogImage.src=src(enlarged);
    dialogImage.alt=previews[enlarged].alt;
    query('#slide-dialog-title').textContent=previews[enlarged].title;
    query('[data-dialog-insight]').textContent=previews[enlarged].story;
    query('[data-dialog-counter]').textContent=`${enlarged+1} / ${previews.length}`;
    onView(enlarged);
  };
  const zoom=initSlideZoom(query<HTMLElement>('[data-dialog-stage]'),dialogImage,query<HTMLButtonElement>('[data-dialog-reset]'),direction=>show(enlarged+direction));
  const open=(index:number,button:HTMLElement)=> { opener=button;returnToForm=false;show(index);dialog.showModal(); };
  query<HTMLButtonElement>('.open-preview').addEventListener('click',event=>open(0,event.currentTarget as HTMLElement));
  enlarge.addEventListener('click',()=>open(current,enlarge));
  query('.nav-pages .earlier').addEventListener('click',()=>paint(current-1));
  query('.nav-pages .later').addEventListener('click',()=>paint(current+1));
  section.addEventListener('keydown',event=> {
    if(event.key==='ArrowLeft'||event.key==='ArrowRight') { event.preventDefault();paint(current+(event.key==='ArrowRight'?1:-1)); }
  });
  // Touch scrolling stays vertical; a deliberate horizontal gesture changes the excerpt.
  let start:{x:number;y:number}|null=null;
  let suppressClick=false;
  enlarge.addEventListener('pointerdown',event=> { start={x:event.clientX,y:event.clientY};suppressClick=false;enlarge.setPointerCapture(event.pointerId); });
  enlarge.addEventListener('pointerup',event=> {
    if(!start)return;
    const dx=event.clientX-start.x,dy=event.clientY-start.y;start=null;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.4) { suppressClick=true;paint(current+(dx<0?1:-1)); }
  });
  enlarge.addEventListener('pointercancel',()=>{start=null;});
  enlarge.addEventListener('click',event=>{if(suppressClick){event.stopImmediatePropagation();suppressClick=false;}},true);
  query('[data-dialog-close]').addEventListener('click',()=>dialog.close());
  query('[data-dialog-prev]').addEventListener('click',()=>show(enlarged-1));
  query('[data-dialog-next]').addEventListener('click',()=>show(enlarged+1));
  dialog.addEventListener('keydown',event=> {
    if(event.key==='ArrowLeft'||event.key==='ArrowRight') {event.preventDefault();show(enlarged+(event.key==='ArrowRight'?1:-1));}
  });
  dialog.addEventListener('click',event=> {
    const box=dialog.getBoundingClientRect();
    if(event.target===dialog&&(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)) dialog.close();
  });
  dialog.addEventListener('close',()=> {
    paint(enlarged);zoom.reset();
    if(returnToForm) {returnToForm=false;focusForm();}
    else opener?.focus({preventScroll:true});
  });
  const focusForm=()=> {
    const form=query<HTMLElement>('#telecharger');
    form.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    const target=Array.from(form.querySelectorAll<HTMLInputElement>('form:not([hidden]) input[required]')).find(input=>!input.validity.valid)
      || form.querySelector<HTMLElement>('[data-download-success]:not([hidden]) [data-success-title]')
      || form.querySelector<HTMLElement>('.form-submit');
    target?.focus({preventScroll:true});
  };
  query('.to-form').addEventListener('click',focusForm);
  query('[data-dialog-download]').addEventListener('click',()=> {returnToForm=true;dialog.close();});
  if('IntersectionObserver' in window) new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)onView(current);},{threshold:.25}).observe(section);
  paint(0);
}
