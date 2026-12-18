import previews from '../data/ramadan-2027-previews.json';
import { initSlideZoom } from './ramadan-slide-zoom';
import { initRamadanMotion } from './ramadan-motion';

export function initRamadanPreviews(root:HTMLElement, onView:(index:number)=>void) {
  const query = <T extends Element>(selector:string) => root.querySelector<T>(selector)!;
  const section=query<HTMLElement>('.samples');
  const image=query<HTMLImageElement>('#pageEx');
  const enlarge=query<HTMLButtonElement>('.preview-sheet');
  const panels=Array.from(root.querySelectorAll<HTMLElement>('.change-copy'));
  const dialog=query<HTMLDialogElement>('[data-slide-dialog]');
  const dialogImage=query<HTMLImageElement>('[data-dialog-image]');
  const motion=initRamadanMotion(root);
  const card=query<HTMLElement>('.stacked');
  let current=0, enlarged=0, visible=false, returnToForm=false, opener:HTMLElement|null=null;
  const normalize=(index:number)=>((index%previews.length)+previews.length)%previews.length;
  const src=(index:number)=>`/assets/richmedia-ramadan-2027/v3/${previews[index].image}.webp`;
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
    if(dialog.open) motion.animate(query('[data-dialog-stage]'),[{opacity:.25},{opacity:1}],{duration:290,easing:'ease-out'});
    onView(enlarged);
  };
  const zoom=initSlideZoom(query<HTMLElement>('[data-dialog-stage]'),dialogImage,query<HTMLButtonElement>('[data-dialog-reset]'),direction=>show(enlarged+direction));
  const open=(index:number,button:HTMLElement)=> { opener=button;returnToForm=false;show(index);dialog.showModal(); };
  query<HTMLButtonElement>('.open-preview').addEventListener('click',event=>open(0,event.currentTarget as HTMLElement));
  enlarge.addEventListener('click',()=>open(current,enlarge));
  const cardPose=(distance:number)=> {
    const x=Math.max(-1,Math.min(1,distance));
    return `translate3d(${x*78}%,0,0) rotateY(${-x*26}deg) rotateZ(${x*9}deg) scale(${1-.05*Math.abs(x)})`;
  };
  const resetCard=()=> {
    enlarge.classList.remove('is-dragging');card.style.transform='';card.style.opacity='';
    enlarge.style.removeProperty('--loose');enlarge.style.removeProperty('--middle');
  };
  const step=(direction:number,start=0)=> {
    const from=cardPose(start);resetCard();
    enlarge.querySelectorAll('.ghost').forEach(element=>element.remove());
    if(!motion.enabled()) {paint(current+direction);return;}
    const ghost=card.cloneNode(true) as HTMLElement;
    ghost.classList.add('ghost');ghost.setAttribute('aria-hidden','true');
    ghost.querySelectorAll('[id]').forEach(element=>element.removeAttribute('id'));
    ghost.querySelector('.zoom')?.remove();
    ghost.style.cssText='position:absolute;inset:0;z-index:4;pointer-events:none';
    enlarge.appendChild(ghost);paint(current+direction);
    const outgoing=motion.animate(ghost,[{transform:from,opacity:1},{transform:cardPose(-.94*direction),opacity:0}],{duration:360,easing:'cubic-bezier(.21,.55,.32,1)'});
    if(outgoing) outgoing.onfinish=outgoing.oncancel=()=>ghost.remove();else ghost.remove();
    motion.animate(card,[{transform:`translateX(${direction*13}%) rotateZ(${direction*6}deg) rotateY(${direction*12}deg) scale(.89)`,opacity:.42},{transform:'none',opacity:1}],{duration:485});
    motion.animate(panels[current],[{opacity:.02,transform:`translateX(${direction*18}px)`},{opacity:1,transform:'none'}],{duration:420});
    motion.animate(query('#ticker'),[{opacity:.38,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:300});
  };
  query('.nav-pages .earlier').addEventListener('click',()=>step(-1));
  query('.nav-pages .later').addEventListener('click',()=>step(1));
  section.addEventListener('keydown',event=> {
    if(event.key==='ArrowLeft'||event.key==='ArrowRight') { event.preventDefault();step(event.key==='ArrowRight'?1:-1); }
  });
  // Capture only horizontal gestures; vertical scrolling and pinch zoom remain native.
  const pad=query<HTMLElement>('.samples .lane');
  let held:{x:number;y:number;time:number;id:number;axis:'x'|'y'|null}|null=null;
  let suppressUntil=0,drag=0;
  pad.addEventListener('pointerdown',event=> {
    if(!event.isPrimary||event.button!==0||(event.target as Element).closest('.nav-pages'))return;
    held={x:event.clientX,y:event.clientY,time:performance.now(),axis:null,id:event.pointerId};
  },{passive:true});
  pad.addEventListener('pointermove',event=> {
    if(!held||event.pointerId!==held.id)return;
    const dx=event.clientX-held.x,dy=event.clientY-held.y;
    if(!held.axis&&Math.max(Math.abs(dx),Math.abs(dy))>7) {
      held.axis=Math.abs(dx)>1.3*Math.abs(dy)?'x':'y';
      if(held.axis==='x')pad.setPointerCapture(event.pointerId);
    }
    if(held.axis!=='x')return;
    drag=Math.min(.98,Math.max(-.98,dx/Math.max(1,enlarge.clientWidth)));
    if(motion.enabled()) {enlarge.classList.add('is-dragging');card.style.transform=cardPose(drag);card.style.opacity=String(1-Math.abs(drag)*.28);}
  },{passive:true});
  const drop=(event:PointerEvent)=> {
    if(!held||event.pointerId!==held.id)return;
    const start=held;held=null;
    if(start.axis!=='x')return;
    suppressUntil=performance.now()+310;
    const dx=event.clientX-start.x,velocity=dx/Math.max(1,performance.now()-start.time);
    if(event.type==='pointerup'&&(Math.abs(dx)>enlarge.clientWidth*.16||(Math.abs(dx)>23&&Math.abs(velocity)>.33))) step(-Math.sign(dx),drag);
    else {const from=cardPose(drag);resetCard();motion.animate(card,[{transform:from},{transform:'none'}],{duration:255});}
    drag=0;
  };
  pad.addEventListener('pointerup',drop);pad.addEventListener('pointercancel',drop);pad.addEventListener('lostpointercapture',drop);
  enlarge.addEventListener('click',event=> {
    if(event.detail&&performance.now()<suppressUntil) {event.preventDefault();event.stopImmediatePropagation();}
  },true);
  pad.addEventListener('dragstart',event=>event.preventDefault());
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
    form.scrollIntoView({block:'start',behavior:motion.enabled()?'smooth':'instant'});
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
