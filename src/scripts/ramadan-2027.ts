import { initSlideZoom } from './ramadan-slide-zoom';
import initialStudy from '../../public/assets/richmedia-ramadan-2027/study.json';
import { UTM_KEYS, validateRamadanLead } from '../../api/ramadan-validation.js';

type Study = typeof initialStudy;
type Consent = { analytics: boolean; marketing: boolean };
type Receipt = { leadId: string; version: string; pdfUrl: string; downloadExpiresAt: string };
type Result = { notification?: { endpoint: string; fields: Record<string,string> }; ok?: boolean; leadSaved?: boolean; leadId?: string; firstName?: string; emailSent?: boolean; pdfUrl?: string; downloadExpiresAt?: string; pdfFilename?: string; documentVersion?: string; errors?: Record<string,string>; message?: string };
const PREFIX = 'richmedia_ramadan_2027_';

export function initRamadanPage() {
  const root = document.querySelector<HTMLElement>('#ramadan-page');
  const form = root?.querySelector<HTMLFormElement>('[data-ramadan-form]');
  if (!root || !form) return;
  const query = <T extends Element>(selector:string) => root.querySelector<T>(selector)!;
  let study:Study = initialStudy;
  let completed = false;
  let submitting = false;
  const startedAt = Date.now();
  const memory = new Map<string,string>();
  const storage = {
    get(key:string) { try { return sessionStorage.getItem(PREFIX+key) || memory.get(key) || null; } catch { return memory.get(key) || null; } },
    set(key:string,value:string) { memory.set(key,value); try { sessionStorage.setItem(PREFIX+key,value); } catch { /* Works without browser storage. */ } },
  };
  const readConsent = ():Consent => {
    try { const value = JSON.parse(localStorage.getItem('richmedia_cookie_consent_v1') || '{}'); return {analytics:value.analytics===true,marketing:value.marketing===true}; }
    catch { return {analytics:false,marketing:false}; }
  };
  let consent = readConsent();
  const track = (name:string, detail:Record<string,string|number> = {}, onceKey?:string) => {
    if (!consent.analytics && !consent.marketing) return;
    const key = onceKey ? `event_${name}_${onceKey}` : '';
    if (key && storage.get(key)) return;
    const w = window as Window & { dataLayer?: unknown[] };
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ event:`ramadan_2027_${name}`, campaign_id:study.campaignId, document_version:study.version, page_path:study.pagePath, consent_analytics:consent.analytics, consent_marketing:consent.marketing, ...detail });
    if (key) storage.set(key,'1');
  };
  const pageView = () => track('page_view',{},study.version);
  pageView();
  window.addEventListener('richmedia:consent-updated', (event:Event) => {
    consent = (event as CustomEvent<Consent>).detail;
    pageView();
  });

  let submissionId = storage.get('submission');
  if (!submissionId) { submissionId = crypto.randomUUID(); storage.set('submission',submissionId); }
  const params = new URLSearchParams(window.location.search);
  if (params.get('acces') === 'renouveler') {
    storage.set('receipt','null'); submissionId=crypto.randomUUID(); storage.set('submission',submissionId);
  }
  const attribution:Record<string,string> = {};
  let storedAttribution:Record<string,string> = {};
  try { storedAttribution = JSON.parse(storage.get('attribution') || '{}'); } catch { /* Optional. */ }
  UTM_KEYS.forEach(key => { attribution[key] = (params.get(key) || storedAttribution[key] || '').slice(0,160); });
  storage.set('attribution',JSON.stringify(attribution));
  const phone = query<HTMLInputElement>('#r-phone');
  const callback = query<HTMLInputElement>('#r-callback');
  const status = query<HTMLElement>('[data-form-status]');
  const submit = query<HTMLButtonElement>('.form-submit');
  const submitLabel = query<HTMLElement>('[data-submit-label]');
  const panel = query<HTMLElement>('#telecharger');
  const sticky = query<HTMLAnchorElement>('[data-mobile-sticky]');
  const syncSticky = () => {
    const panelRect = panel.getBoundingClientRect();
    const firstCta = query<HTMLElement>('[data-first-cta]').getBoundingClientRect();
    sticky.hidden = completed || (panelRect.top < window.innerHeight && panelRect.bottom > 85) || firstCta.bottom >= 85;
  };
  window.addEventListener('scroll',syncSticky,{passive:true});
  window.addEventListener('resize',syncSticky);
  syncSticky();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-revealed'); observer.unobserve(entry.target); }
    }),{threshold:.25});
    root.querySelectorAll('[data-reveal]').forEach(element => observer.observe(element));
  }
  callback.addEventListener('change', () => {
    phone.required = callback.checked;
    query('[data-phone-hint]').textContent = callback.checked ? '*' : '(facultatif)';
    if (!callback.checked) clearError('phone');
  });
  const clearError = (name:string) => {
    const element = form.elements.namedItem(name) as HTMLElement | null;
    element?.removeAttribute('aria-invalid');
    const error = query<HTMLElement>(`[data-error="${name}"]`);
    if (error) { error.hidden = true; error.textContent = ''; }
  };
  const displayErrors = (errors:Record<string,string>) => {
    root.querySelectorAll<HTMLElement>('[data-error]').forEach(element => clearError(element.dataset.error!));
    Object.entries(errors).forEach(([name,message]) => {
      // Only render server messages into known, local fields.
      const element = form.elements.namedItem(name) as HTMLElement | null;
      const error = root.querySelector<HTMLElement>(`[data-error="${CSS.escape(name)}"]`);
      if (element && error) { element.setAttribute('aria-invalid','true'); error.textContent=message; error.hidden=false; }
    });
    const first = Object.keys(errors)[0];
    if (first) (form.elements.namedItem(first) as HTMLElement | null)?.focus();
  };
  const setStatus = (state:string,message:string) => { status.hidden = !message; status.dataset.state=state; status.textContent=message; };
  form.addEventListener('focusin', event => {
    if ((event.target as HTMLElement)?.matches('input:not([type=hidden]),select')) track('form_start',{},study.version);
  });
  form.addEventListener('input', event => { const name = (event.target as HTMLInputElement).name; if (name) clearError(name); });

  const safePdf = (path:string) => /^\/api\/ramadan-2027\/download\?token=[a-f0-9]{64}$/.test(path);
  let receipt:Receipt | null = null;
  const showSuccess = (result?:Result) => {
    completed = true;
    form.hidden = true;
    query<HTMLElement>('[data-download-intro]').hidden = true;
    query<HTMLElement>('[data-download-success]').hidden = false;
    query<HTMLElement>('[data-success-title]').textContent = result?.firstName ? `Bonne lecture, ${result.firstName} !` : 'Bonne lecture !';
    query<HTMLElement>('[data-email-confirmation]').hidden = result?.emailSent !== true;
    const link = query<HTMLAnchorElement>('[data-redownload]');
    link.href = result?.pdfUrl && safePdf(result.pdfUrl) ? result.pdfUrl : receipt?.pdfUrl || '#telecharger';
    syncAccess();
    link.download = result?.pdfFilename || study.pdfFilename;
    syncSticky();
  };
  const download = (result:Result) => {
    if (!result.pdfUrl || !safePdf(result.pdfUrl) || !(Date.parse(result.downloadExpiresAt || '') > Date.now())) return;
    const link = document.createElement('a');
    link.href=result.pdfUrl;
    link.download=result.pdfFilename || study.pdfFilename;
    link.rel='noopener noreferrer';
    document.body.append(link); link.click(); link.remove();
    if (receipt) track('download',{},receipt.leadId);
  };
  const notifyTeam = async (result:Result) => {
    if (!result.notification || result.notification.endpoint !== 'https://formsubmit.co/ajax/sd.mimouni@richmedia.ma') return;
    let notificationStatus = 'unknown';
    try {
      const response = await fetch(result.notification.endpoint, {
        method:'POST', keepalive:true, signal:AbortSignal.timeout(180000),
        headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},
        body:new URLSearchParams(result.notification.fields),
      });
      const responseBody = await response.json().catch(()=>({}));
      notificationStatus = response.ok && !response.redirected && !responseBody.error && [true,'true'].includes(responseBody.success) ? 'accepted' : 'rejected';
    } catch { /* The provider may have sent the email despite a lost response. */ }
    try {
      await fetch('/api/contact', {
        method:'POST', keepalive:true,
        headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},
        body:new URLSearchParams({_form:study.campaignId,leadId:result.leadId!,submissionId:submissionId!,notificationStatus}),
      });
    } catch { /* The durable lead remains available even if this receipt is lost. */ }
  };
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting || completed) return;
    const fields = Object.fromEntries(new FormData(form).entries());
    const validation = validateRamadanLead(fields);
    displayErrors(validation.errors);
    if (!validation.valid) { setStatus('error','Merci de vérifier les champs indiqués.'); return; }
    if (fields.company_url) { setStatus('error','Merci de vérifier le formulaire et de réessayer.'); return; }
    submitting=true; submit.disabled=true; submit.setAttribute('aria-busy','true'); submitLabel.textContent='Enregistrement en cours…';
    setStatus('loading','Nous préparons votre guide…');
    const body = new URLSearchParams();
    Object.entries(fields).forEach(([key,value]) => body.set(key,String(value)));
    Object.entries(attribution).forEach(([key,value]) => body.set(key,value));
    body.set('submissionId',submissionId!); body.set('campaignId',study.campaignId); body.set('startedAt',String(startedAt));
    body.set('referrer',document.referrer ? new URL(document.referrer).origin : '');
    body.set('notificationTransport','browser');
    try {
      const response = await fetch('/api/contact', { method:'POST', headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'}, body, signal:AbortSignal.timeout(45000) });
      const result:Result = response.headers.get('content-type')?.includes('application/json') ? await response.json() : {};
      if (!response.ok || response.redirected || result.ok!==true || result.leadSaved!==true || !result.leadId || !result.pdfUrl || !safePdf(result.pdfUrl) || !(Date.parse(result.downloadExpiresAt || '') > Date.now())) {
        if (result.errors) displayErrors(result.errors);
        throw new Error(result.message || 'L’enregistrement n’a pas abouti. Merci de réessayer.');
      }
      receipt = {leadId:result.leadId,version:result.documentVersion || study.version,pdfUrl:result.pdfUrl,downloadExpiresAt:result.downloadExpiresAt!};
      storage.set('receipt',JSON.stringify(receipt));
      track('lead',{},receipt.leadId);
      if (callback.checked) track('callback_request',{},receipt.leadId);
      void notifyTeam(result);
      showSuccess(result);
      download(result);
      form.reset();
      query<HTMLElement>('[data-success-title]').focus({preventScroll:true});
      panel.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    } catch (error) {
      setStatus('error',error instanceof Error && error.name!=='TimeoutError' ? error.message : 'La connexion a pris trop de temps. Réessayez : votre demande ne sera pas enregistrée deux fois.');
    } finally {
      submitting=false; submit.disabled=false; submit.removeAttribute('aria-busy'); submitLabel.textContent='Télécharger le guide gratuitement';
    }
  });
  function syncAccess() {
    const expired = !receipt || !(Date.parse(receipt.downloadExpiresAt) > Date.now());
    query<HTMLElement>('[data-redownload]').hidden = expired;
    query<HTMLElement>('[data-renew-access]').hidden = !expired;
    query('[data-access-status]').textContent = expired ? 'Votre accès de 30 minutes a expiré. Demandez un nouvel accès gratuit.' : 'Votre accès au PDF est valable 30 minutes. Vous pouvez le télécharger à nouveau pendant cette période.';
    return !expired;
  }
  query('[data-renew-access]').addEventListener('click', () => {
    completed = false; receipt = null; storage.set('receipt','null');
    submissionId = crypto.randomUUID(); storage.set('submission',submissionId);
    form.hidden = false; query<HTMLElement>('[data-download-intro]').hidden = false;
    query<HTMLElement>('[data-download-success]').hidden = true;
    phone.required = callback.checked; syncSticky();
    query<HTMLInputElement>('#r-name').focus();
  });
  query('[data-redownload]').addEventListener('click', event => { if (!syncAccess()) { event.preventDefault(); return; } if (receipt) track('download',{},receipt.leadId); });
  window.addEventListener('focus', () => { if (completed) syncAccess(); });
  setInterval(() => { if (completed) syncAccess(); },30000);
  root.querySelectorAll<HTMLElement>('[data-ramadan-event]').forEach(link => link.addEventListener('click',()=>track(link.dataset.ramadanEvent!)));
  root.querySelectorAll<HTMLAnchorElement>('a[href="#telecharger"]').forEach(link=>link.addEventListener('click',()=> {
    if (!completed) (form.elements.namedItem('fullName') as HTMLInputElement).focus({preventScroll:true});
  }));
  try { receipt=JSON.parse(storage.get('receipt') || 'null'); if (receipt?.leadId && safePdf(receipt.pdfUrl || '') && params.get('acces') !== 'renouveler') showSuccess(); } catch { receipt=null; }

  const updateEdition = (next:Study) => {
    if (next.campaignId!==initialStudy.campaignId) return;
    // Six preview slots remain stable; their images, labels and alt text are replaceable.
    study={...next,previews:next.previews?.length===initialStudy.previews.length ? next.previews : initialStudy.previews};
    root.querySelectorAll<HTMLElement>('[data-slide]').forEach((slide,index)=> {
      const preview=study.previews[index];
      const image=slide.querySelector<HTMLImageElement>('img')!;
      image.src=`/assets/richmedia-ramadan-2027/${preview.image}-1600.webp`;
      image.srcset=`/assets/richmedia-ramadan-2027/${preview.image}-800.webp 800w, /assets/richmedia-ramadan-2027/${preview.image}-1600.webp 1600w`;
      image.alt=preview.alt;
      slide.querySelector('figcaption span')!.textContent=preview.title;
      slide.querySelector('button')!.setAttribute('aria-label',`Agrandir l’aperçu : ${preview.title}`);
      root.querySelector(`[data-gallery-dot="${index}"]`)!.setAttribute('aria-label',`Voir l’aperçu ${index+1} : ${preview.title}`);
    });
    root.querySelectorAll('[data-study-count]').forEach(el=> { el.textContent=String(next.slideCount); });
    query('[data-edition-note]').textContent='Découvrez cinq pistes créatives inspirées de véritables habitudes marocaines pour imaginer une campagne Ramadan qui se démarque.';
    if (next.creativeConceptsAvailable) {
      query('[data-creative-summary]').textContent='Cinq concepts créatifs imaginés par Richmedia à partir d’insights marocains.';
      query('[data-creative-description]').textContent='Pour cette édition, nos équipes créatives ont imaginé cinq campagnes originales inspirées de véritables habitudes marocaines.';
      query('[data-creative-tagline]').textContent='Cinq insights. Cinq secteurs. Cinq concepts à découvrir.';
      query('[data-creative-cta]').textContent='Découvrir les concepts créatifs ↓';
      query('[data-final-heading]').textContent='On a imaginé cinq campagnes pour Ramadan 2027. Et si la sixième était la vôtre ?';
    }
    const redownload=query<HTMLAnchorElement>('[data-redownload]'); redownload.download=study.pdfFilename;
  };
  fetch(root.dataset.studyConfig!,{cache:'no-store'}).then(response=>response.ok ? response.json() : null).then(config=> { if(config) updateEdition(config); }).catch(()=> { /* Built-in edition stays usable. */ });

  const chapterMedia = matchMedia('(max-width: 600px)');
  const chapters = Array.from(root.querySelectorAll<HTMLDetailsElement>('[data-chapter]'));
  const syncChapters = () => chapters.forEach((chapter,index) => { chapter.open = !chapterMedia.matches || index === 0; chapter.querySelector('summary')!.tabIndex = chapterMedia.matches ? 0 : -1; });
  chapterMedia.addEventListener('change',syncChapters); syncChapters();
  chapters.forEach(chapter => chapter.addEventListener('toggle', () => {
    if (!chapterMedia.matches && !chapter.open) chapter.open = true;
    if (chapterMedia.matches && chapter.open) chapters.forEach(other => { if (other !== chapter) other.open = false; });
  }));

  // Native horizontal scrolling provides touch swipes without a carousel dependency.
  const trackElement=query<HTMLElement>('[data-gallery-track]');
  const slides=Array.from(root.querySelectorAll<HTMLElement>('[data-slide]'));
  const dots=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-gallery-dot]'));
  const previous=query<HTMLButtonElement>('[data-gallery-prev]');
  const next=query<HTMLButtonElement>('[data-gallery-next]');
  const dialog=query<HTMLDialogElement>('[data-slide-dialog]');
  const dialogImage=query<HTMLImageElement>('[data-dialog-image]');
  let current=0, enlarged=0, galleryVisible=false;
  const sample=()=> { if(galleryVisible) track('sample_view',{sample_number:current+1},`${study.version}_${current}`); };
  const syncGallery=()=> {
    current=Math.max(0,Math.min(slides.length-1,Math.round(trackElement.scrollLeft/(trackElement.clientWidth+24))));
    query('[data-gallery-counter]').textContent=`${String(current+1).padStart(2,'0')} / ${String(slides.length).padStart(2,'0')}`;
    previous.disabled=current===0;next.disabled=current===slides.length-1;
    dots.forEach((dot,i)=>i===current ? dot.setAttribute('aria-current','true') : dot.removeAttribute('aria-current'));
    sample();
  };
  const navigate=(index:number, immediate=false)=>trackElement.scrollTo({left:Math.max(0,Math.min(slides.length-1,index))*(trackElement.clientWidth+24),behavior:immediate || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  previous.addEventListener('click',()=>navigate(current-1));next.addEventListener('click',()=>navigate(current+1));
  dots.forEach((dot,index)=>dot.addEventListener('click',()=>navigate(index)));
  trackElement.addEventListener('scroll',syncGallery,{passive:true});
  trackElement.addEventListener('keydown',event=> {
    if (['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) { event.preventDefault(); navigate(event.key==='Home' ? 0 : event.key==='End' ? slides.length-1 : current+(event.key==='ArrowRight'?1:-1)); }
  });
  if('IntersectionObserver' in window) new IntersectionObserver(([entry])=> {galleryVisible=entry.isIntersecting;sample();},{threshold:.2}).observe(trackElement);
  const setEnlarged=(index:number)=> {
    enlarged=(index+slides.length)%slides.length;
    zoom.reset();
    const preview=study.previews[enlarged];
    dialogImage.src=`/assets/richmedia-ramadan-2027/${preview.image}-1920.webp`;
    dialogImage.alt=preview.alt;
    query('#slide-dialog-title').textContent=preview.title;
    track('sample_view',{sample_number:enlarged+1},`${study.version}_${enlarged}`);
  };
  const zoom = initSlideZoom(query<HTMLElement>('[data-dialog-stage]'), dialogImage, query<HTMLButtonElement>('[data-dialog-reset]'), direction => setEnlarged(enlarged+direction));
  root.querySelectorAll<HTMLElement>('[data-enlarge]').forEach(button=>button.addEventListener('click',()=> {
    setEnlarged(Number(button.dataset.enlarge));dialog.showModal();document.documentElement.style.overflow='hidden';
  }));
  query('[data-dialog-close]').addEventListener('click',()=>dialog.close());
  query('[data-dialog-prev]').addEventListener('click',()=>setEnlarged(enlarged-1));
  query('[data-dialog-next]').addEventListener('click',()=>setEnlarged(enlarged+1));
  dialog.addEventListener('close',()=> { document.documentElement.style.overflow='';zoom.reset();navigate(enlarged,true);slides[enlarged].querySelector('button')?.focus({preventScroll:true}); });
  dialog.addEventListener('click',event=> { if(event.target===dialog) dialog.close(); });
  dialog.addEventListener('keydown',event=> { if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();setEnlarged(enlarged+(event.key==='ArrowRight'?1:-1));} });
  syncGallery();
}
