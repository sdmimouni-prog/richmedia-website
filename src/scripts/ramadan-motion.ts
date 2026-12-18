import { richMotion } from './ramadan-motion-paint';

/** V3 motion is decorative: the form and previews also work without this controller. */
export function initRamadanMotion(root: HTMLElement) {
  const query = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const engine = richMotion();
  const { smooth, sat } = engine;
  const prefers = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width:820px)');
  const toggler = query<HTMLButtonElement>('.motion-opt');
  const sky = query<HTMLCanvasElement>('.skyglass');
  const cut = query<HTMLCanvasElement>('.arc-space canvas');
  const ribbon = query<HTMLCanvasElement>('.projection canvas');
  const sheet = query<HTMLElement>('.preview-sheet');
  const quote = query<HTMLElement>('#hook em');
  const viewer = query<HTMLElement>('.scene');
  const nav = query<HTMLElement>('.nav-pages');
  const text = query<HTMLElement>('.sample-text');
  const finalText = query<HTMLElement>('#hook');
  const story = query<HTMLElement>('.final-text p');
  const progress = query<HTMLElement>('.progress-ink');
  const dialog = query<HTMLDialogElement>('[data-slide-dialog]');
  let preference: string | null = null;
  try { preference = sessionStorage.getItem('rm-animation-pref'); } catch { /* Optional preference. */ }
  let play = preference === null ? !prefers.matches : preference === 'yes';
  const supported = typeof requestAnimationFrame === 'function';
  const enabled = () => supported && play && !document.hidden;
  const animate = (element: Element, frames: Keyframe[], options: KeyframeAnimationOptions = {}) => {
    if (!enabled() || typeof element.animate !== 'function') return;
    return element.animate(frames, { duration: 640, easing: 'cubic-bezier(.16,.78,.19,1)', ...options });
  };
  if (!supported || !sky || !cut || !ribbon) return { enabled: () => false, animate, wake: () => {} };

  const frames = new Image();
  frames.src = '/assets/richmedia-ramadan-2027/v3/film-frames.webp';
  const rects = new Map<HTMLCanvasElement, { c: CanvasRenderingContext2D; w: number; h: number }>();
  let frameId = 0, previous = 0, elapsed = 0, dirty = true, layout = true;
  const hand = { x: .7, y: .42, power: 0 };

  function prepare(canvas: HTMLCanvasElement) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1, 1760 / w);
    const width = Math.round(w * ratio), height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const c = canvas.getContext('2d');
    if (!c) return;
    c.setTransform(width / w, 0, 0, height / h, 0, 0);
    c.imageSmoothingEnabled = true;
    const dimensions = { c, w, h };
    rects.set(canvas, dimensions);
    return dimensions;
  }
  function paint(canvas: HTMLCanvasElement, rect: DOMRect, time: number, position: number) {
    if (rect.bottom < -12 || rect.top > innerHeight + 12) return;
    const dimensions = rects.get(canvas) || prepare(canvas);
    if (!dimensions) return;
    const { c, w, h } = dimensions;
    c.clearRect(0, 0, w, h);
    if (canvas === sky) engine.sky(c, w, h, time, position, hand);
    else if (canvas === cut) engine.ornament(c, w, h, time, position);
    else engine.reel(c, w, h, time, position, frames.complete && frames.naturalWidth ? frames : null);
  }
  function draw(time: number) {
    if (layout) { [sky, cut, ribbon].forEach(prepare); layout = false; }
    const y = Math.max(0, window.scrollY), h = innerHeight;
    const room = Math.max(1, document.documentElement.scrollHeight - h);
    const rs = sky.getBoundingClientRect(), rc = cut.getBoundingClientRect(), rr = ribbon.getBoundingClientRect();
    const sample = query('.samples .lane').getBoundingClientRect();
    const last = query('.finale .lane').getBoundingClientRect();
    const cutP = sat((h - rc.top) / (h + rc.height));
    const reelP = sat((h - rr.top) / Math.min(h * .77, Math.max(160, room - y + h - rr.top)));
    const entry = smooth(.035, .57, cutP), into = smooth(.05, .56, reelP), end = smooth(.18, .88, reelP);
    paint(sky, rs, play ? time : 1.8, y / (rs.height || 1));
    paint(cut, rc, play ? time : 1.8, play ? cutP : .46);
    paint(ribbon, rr, play ? time : 1.8, play ? reelP : .49);
    progress.style.transform = `scaleX(${sat(y / room)})`;
    if (!play) return;
    const sheetTop = small.matches ? nav.getBoundingClientRect().top - sheet.offsetHeight : sample.top;
    const arrival = smooth(-.02, .91, sat((h - sheetTop) / (Math.min(h * .41, 374) || 1)));
    const tilt = (small.matches ? 1 : .64) * (1 - arrival);
    if (sample.bottom > -30 && sample.top < h + 80) {
      text.style.transform = `translate3d(0,${18 * (1 - entry)}px,0)`;
      text.style.opacity = String(.35 + .65 * entry);
      sheet.style.transform = `perspective(950px) translate3d(0,${15 * tilt}px,0) rotateX(${42 * tilt}deg) rotateZ(${-7 * tilt}deg) scale(${1 - .19 * tilt})`;
      sheet.style.setProperty('--loose', `${-5.2 - 15 * tilt}deg`);
      sheet.style.setProperty('--middle', `${-2.65 - 7.1 * tilt}deg`);
      sheet.style.setProperty('--reflect', String(Math.sin(arrival * Math.PI)));
      sheet.style.setProperty('--sweep', `${100 - 100 * arrival}%`);
    }
    if (last.top < h + 80 && last.bottom > 0) {
      viewer.style.setProperty('--warm', String(.58 + .28 * Math.sin(time * 1.62)));
      viewer.style.opacity = String(.24 + .76 * end);
      finalText.style.transform = `translate3d(0,${(1 - into) * 22}px,0)`;
      finalText.style.opacity = String(.34 + .66 * into);
      quote.style.clipPath = `inset(0 ${(1 - smooth(.20, .80, reelP)) * 75}% 0 0)`;
      quote.style.transform = `translate3d(${15 * (1 - end)}px,0,0)`;
      story.style.opacity = String(.33 + .67 * end);
    }
  }
  function reset() {
    [viewer, text, sheet, finalText, quote, story].forEach(element => element.removeAttribute('style'));
    // Never cancel animations belonging to the shared header, footer or cookie UI.
    root.getAnimations?.({ subtree: true }).forEach(animation => animation.cancel());
    root.querySelectorAll('.ghost').forEach(element => element.remove());
    query<HTMLElement>('.stacked').removeAttribute('style');
  }
  function run(now: number) {
    frameId = 0;
    if (document.hidden) return;
    const delta = Math.max(0, Math.min(90, now - previous));
    if (dirty || layout || delta > 31) {
      if (play) { elapsed += delta * .001; hand.power *= Math.exp(-delta / 410); }
      draw(elapsed); previous = now; dirty = false;
    }
    const bounds = root.getBoundingClientRect();
    if (play && !dialog.open && bounds.bottom > 0 && bounds.top < innerHeight) frameId = requestAnimationFrame(run);
  }
  function wake(resize = false) {
    if (resize) layout = true;
    dirty = true;
    if (!frameId && !document.hidden) frameId = requestAnimationFrame(run);
  }
  function sync() {
    root.classList.toggle('spectra', play);
    root.classList.toggle('opt-into-motion', play && prefers.matches);
    toggler.hidden = false;
    toggler.setAttribute('aria-label', play ? 'Suspendre les animations' : 'Activer les animations');
    toggler.title = toggler.getAttribute('aria-label')!;
    toggler.classList.toggle('paused', !play);
    if (!play) reset();
    wake(true);
  }
  toggler.addEventListener('click', () => {
    play = !play; preference = play ? 'yes' : 'no';
    try { sessionStorage.setItem('rm-animation-pref', preference); } catch { /* Optional preference. */ }
    sync();
  });
  prefers.addEventListener?.('change', () => { if (preference === null) { play = !prefers.matches; sync(); } });
  frames.addEventListener('load', () => wake());
  window.addEventListener('scroll', () => wake(), { passive: true });
  window.addEventListener('resize', () => wake(true), { passive: true });
  window.addEventListener('pageshow', () => wake(true));
  document.addEventListener('visibilitychange', () => {
    previous = performance.now();
    if (document.hidden) { cancelAnimationFrame(frameId); frameId = 0; }
    else wake(true);
  });
  dialog.addEventListener('close', () => wake(true));
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => wake(true));
    ['.wrap', '.form', '.visual', '.arc-space', '.projection'].forEach(selector => observer.observe(query(selector)));
  }
  const glint = (event: PointerEvent) => {
    if (!enabled()) return;
    const rect = sky.getBoundingClientRect();
    hand.x = sat((event.clientX - rect.left) / rect.width);
    hand.y = sat((event.clientY - rect.top) / rect.height);
    hand.power = 1; wake();
  };
  query<HTMLElement>('.hero').addEventListener('pointermove', glint, { passive: true });
  query<HTMLElement>('.hero').addEventListener('pointerdown', glint, { passive: true });
  sync();
  if (play) {
    root.querySelectorAll('h1 span,.hero .sub').forEach((element, index) => animate(element,
      [{ opacity: .03, transform: 'translate3d(0,17px,0)', clipPath: 'inset(0 0 83% 0)' }, { opacity: 1, transform: 'none', clipPath: 'inset(0)' }],
      { delay: index * 82 + 10, fill: 'backwards', duration: 720 }));
    animate(query('.art'), [{ opacity: .27 }, { opacity: 1 }], { duration: 840, easing: 'ease-out' });
    root.querySelectorAll('.proof div').forEach((element, index) => animate(element,
      [{ transform: 'translateY(8px)', opacity: .04 }, { transform: 'none', opacity: 1 }],
      { delay: 305 + 80 * index, duration: 580, fill: 'backwards' }));
  }
  document.fonts?.ready.then(() => wake(true));
  return { enabled, animate, wake };
}
