import { initRamadanPreviews } from './ramadan-previews';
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
  const idleSubmitLabel = submitLabel.textContent || 'Télécharger le guide';
  const syncPhone = () => {
    phone.required = callback.checked;
    phone.disabled = !callback.checked;
    query<HTMLElement>('[data-phone-field]').hidden = !callback.checked;
    if (!callback.checked) clearError('phone');
  };
  callback.addEventListener('change', syncPhone);
  window.addEventListener('pageshow', syncPhone);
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
      form.reset(); syncPhone();
      query<HTMLElement>('[data-success-title]').focus({preventScroll:true});
      panel.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    } catch (error) {
      setStatus('error',error instanceof Error && error.name!=='TimeoutError' ? error.message : 'La connexion a pris trop de temps. Réessayez : votre demande ne sera pas enregistrée deux fois.');
    } finally {
      submitting=false; submit.disabled=false; submit.removeAttribute('aria-busy'); submitLabel.textContent=idleSubmitLabel;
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
    syncPhone();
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
    if (next.campaignId !== initialStudy.campaignId) return;
    study = {...initialStudy, ...next};
    query<HTMLAnchorElement>('[data-redownload]').download = study.pdfFilename;
  };
  fetch(root.dataset.studyConfig!, {cache:'no-store'})
    .then(response => response.ok ? response.json() : null)
    .then(config => { if (config) updateEdition(config); })
    .catch(() => { /* Built-in edition stays usable. */ });
  syncPhone();
  initRamadanPreviews(root, (index) => track('sample_view', {sample_number:index+1}, `${study.version}_v2_${index}`));
}
