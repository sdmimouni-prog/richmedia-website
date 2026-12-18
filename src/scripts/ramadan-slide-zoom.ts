// Pointer gestures keep the original slide fitted until the visitor chooses to zoom.
export function initSlideZoom(stage: HTMLElement, image: HTMLImageElement, resetButton: HTMLButtonElement, navigate: (direction:number)=>void) {
  const points = new Map<number,{x:number;y:number}>();
  let scale=1, x=0, y=0, baseline:{distance:number;scale:number;x:number;y:number;cx:number;cy:number}|null=null;
  let start:{x:number;y:number;time:number}|null=null, hadPinch=false;
  const clamp=(value:number,max:number)=>Math.max(-max,Math.min(max,value));
  const render=()=> {
    x=clamp(x,Math.max(0,(image.clientWidth*scale-stage.clientWidth)/2));
    y=clamp(y,Math.max(0,(image.clientHeight*scale-stage.clientHeight)/2));
    image.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
    resetButton.disabled=scale===1; stage.dataset.zoomed=String(scale>1);
  };
  const reset=()=> { scale=1;x=0;y=0;baseline=null;render(); };
  const pinch=()=> {
    const [a,b]=[...points.values()];
    const rect=stage.getBoundingClientRect();
    return { distance:Math.hypot(a.x-b.x,a.y-b.y),cx:(a.x+b.x)/2-rect.left-rect.width/2,cy:(a.y+b.y)/2-rect.top-rect.height/2 };
  };
  stage.addEventListener('pointerdown',event=> {
    if (event.pointerType==='mouse' && event.button!==0) return;
    points.set(event.pointerId,{x:event.clientX,y:event.clientY}); stage.setPointerCapture(event.pointerId);
    if (points.size===1) { start={x:event.clientX,y:event.clientY,time:Date.now()};hadPinch=false; }
    if (points.size===2) { baseline={...pinch(),scale,x,y};hadPinch=true; }
  });
  stage.addEventListener('pointermove',event=> {
    const previous=points.get(event.pointerId); if(!previous) return;
    points.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(points.size===2 && baseline) {
      const next=pinch(); scale=Math.max(1,Math.min(5,baseline.scale*next.distance/Math.max(1,baseline.distance)));
      const ratio=scale/baseline.scale;
      x=next.cx-(baseline.cx-baseline.x)*ratio;y=next.cy-(baseline.cy-baseline.y)*ratio;
    } else if(scale>1) { x+=event.clientX-previous.x;y+=event.clientY-previous.y; }
    render();
  });
  const end=(event:PointerEvent)=> {
    if (!points.has(event.pointerId)) return;
    points.delete(event.pointerId);baseline=null;
    if (event.type==='pointerup' && !points.size && !hadPinch && scale===1 && start) {
      const dx=event.clientX-start.x,dy=event.clientY-start.y;
      if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.5 && Date.now()-start.time<800) navigate(dx<0?1:-1);
    }
    if(!points.size) start=null;
  };
  stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);
  stage.addEventListener('dblclick',()=> { if(scale>1) reset();else {scale=2;render();} });
  resetButton.addEventListener('click',reset);
  image.addEventListener('load',reset);
  // A rotation or viewport change always restores a complete, readable slide.
  if ('ResizeObserver' in window) new ResizeObserver(reset).observe(stage);
  return {reset};
}
