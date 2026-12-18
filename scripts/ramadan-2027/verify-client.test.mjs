import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// Isolated DOM tests: no real browser, tracking requests, commercial leads or email.
// npm install --prefix /tmp/richmedia-ramadan-qa --ignore-scripts jsdom esbuild
const deps = process.env.RAMADAN_QA_DEPS || '/tmp/richmedia-ramadan-qa/node_modules';
const { JSDOM } = await import(pathToFileURL(`${deps}/jsdom/lib/api.js`).href);
const { build } = await import(pathToFileURL(`${deps}/esbuild/lib/main.js`).href);
const html = await readFile(new URL('../../dist/insights/how-to-win-ramadan-2027/index.html', import.meta.url), 'utf8');
const study = JSON.parse(await readFile(new URL('../../public/assets/richmedia-ramadan-2027/study.json', import.meta.url), 'utf8'));
const bundle = await build({entryPoints:[new URL('../../src/scripts/ramadan-2027.ts',import.meta.url).pathname],bundle:true,write:false,format:'iife',globalName:'Ramadan',platform:'browser'});
const tick = () => new Promise(resolve => setTimeout(resolve,0));
const accepted = {analytics:true,marketing:true};
const validResult = {ok:true,leadSaved:true,leadId:'test-id',firstName:'Camille',pdfUrl:'/api/ramadan-2027/download?token='+'a'.repeat(64),downloadExpiresAt:new Date(Date.now()+1800000).toISOString(),pdfFilename:study.pdfFilename,documentVersion:study.version,emailSent:false};
function page({consent,session={},result=validResult,status=200,config=study,setup=()=>{}}={}) {
  const dom = new JSDOM(html,{url:'https://www.richmedia.ma/insights/how-to-win-ramadan-2027/?utm_source=linkedin&utm_medium=paid_social&utm_campaign=ramadan_2027&utm_content=cover&utm_term=fmcg',runScripts:'outside-only'});
  const w=dom.window, requests=[], downloads=[];
  if(consent) w.localStorage.setItem('richmedia_cookie_consent_v1',JSON.stringify(consent));
  for(const [key,value] of Object.entries(session)) w.sessionStorage.setItem(key,value);
  w.matchMedia=()=>({matches:false,addEventListener(){}}); w.CSS={escape:s=>s}; w.AbortSignal=AbortSignal;
  w.IntersectionObserver=class { constructor(fn){this.fn=fn;} observe(){} unobserve(){} disconnect(){} };
  w.HTMLElement.prototype.scrollTo=function(){};w.HTMLElement.prototype.scrollIntoView=function(){};
  w.HTMLAnchorElement.prototype.click=function(){downloads.push(this.getAttribute('href'));};
  w.document.addEventListener('click',event=>{if(event.target.closest('a')) event.preventDefault();});
  w.fetch=async(_url,options)=>{
    if(!options?.method) return {ok:true,json:async()=>config};
    requests.push(Object.fromEntries(new URLSearchParams(options.body)));
    return {ok:status===200,status,redirected:false,headers:new Headers({'Content-Type':'application/json'}),json:async()=>result};
  };
  setup(w);
  w.eval(bundle.outputFiles[0].text+';Ramadan.initRamadanPage();');
  const $=selector=>w.document.querySelector(selector);
  const fill=()=>{
    for(const [id,value] of Object.entries({'r-name':'Camille Recette','r-email':'recette@example.com','r-company':'Test local','r-phone':'+212600000000'})) $(`#${id}`).value=value;
    $('#r-callback').checked=true;$('#r-callback').dispatchEvent(new w.Event('change'));
  };
  const submit=async()=>{$('[data-ramadan-form]').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();await tick();};
  const events=()=> (w.dataLayer||[]).filter(e=>e.event?.startsWith('ramadan_2027_'));
  return {w,$,requests,downloads,fill,submit,events,close:()=>w.close()};
}

test('A rejected consent still permits the functional download without advertising events',async()=>{
  const p=page({consent:{analytics:false,marketing:false}});p.fill();await p.submit();
  assert.equal(p.requests.length,1);assert.deepEqual(p.downloads,[validResult.pdfUrl]);assert.deepEqual(p.events(),[]);p.close();
});
test('Confirmed success preserves attribution, personalizes, and emits conversion only once',async()=>{
  const p=page({consent:accepted});p.fill();p.$('#r-name').dispatchEvent(new p.w.FocusEvent('focusin',{bubbles:true}));p.$('#r-email').dispatchEvent(new p.w.FocusEvent('focusin',{bubbles:true}));await p.submit();
  assert.equal(p.$('[data-success-title]').textContent,'Bonne lecture, Camille !');assert.equal(p.$('[data-email-confirmation]').hidden,true);
  for(const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']) assert.ok(p.requests[0][key]);
  for(const name of ['page_view','form_start','lead','download','callback_request']) assert.equal(p.events().filter(e=>e.event===`ramadan_2027_${name}`).length,1,name);
  p.$('[data-redownload]').dispatchEvent(new p.w.MouseEvent('click',{bubbles:true,cancelable:true}));await p.submit();
  assert.equal(p.events().filter(e=>e.event==='ramadan_2027_download').length,1);assert.equal(p.requests.length,1);
  const data=JSON.stringify(p.events());for(const value of ['Camille','example.com','212600000000','utm_']) assert.ok(!data.includes(value));
  const session=Object.fromEntries(Object.keys(p.w.sessionStorage).map(key=>[key,p.w.sessionStorage.getItem(key)]));p.close();
  const resumed=page({consent:accepted,session});await tick();assert.equal(resumed.$('[data-ramadan-form]').hidden,true);assert.equal(resumed.events().length,0);assert.equal(resumed.downloads.length,0);assert.equal(resumed.requests.length,0);resumed.close();
});
test('Invalid fields and callback without telephone never submit',async()=>{
  const p=page();await p.submit();assert.equal(p.requests.length,0);assert.equal(p.$('#r-name').getAttribute('aria-invalid'),'true');p.fill();p.$('#r-email').value='recette@gmail.com';p.$('#r-phone').value='';await p.submit();assert.equal(p.requests.length,0);assert.equal(p.$('#r-phone').required,true);assert.equal(p.$('#r-email').getAttribute('aria-invalid'),'true');assert.equal(p.$('#r-phone').getAttribute('aria-invalid'),'true');p.close();
});
test('Direct FormSubmit delivery never blocks the PDF and records the provider receipt',async()=>{
  const notification={endpoint:'https://formsubmit.co/ajax/sd.mimouni@richmedia.ma',fields:{_cc:'t.elabbadi@richmedia.ma',name:'Camille Recette',email:'recette@example.com'}};
  const p=page({result:{...validResult,notification}});
  const originalFetch=p.w.fetch;let acceptDelivery;
  p.w.fetch=async(url,options)=>{
    if(url===notification.endpoint){
      assert.equal(options.keepalive,true);assert.equal(new URLSearchParams(options.body).get('_cc'),'t.elabbadi@richmedia.ma');
      return await new Promise(resolve=> {acceptDelivery=()=>resolve({ok:true,redirected:false,json:async()=>({success:'true'})});});
    }
    return originalFetch(url,options);
  };
  p.fill();await p.submit();
  assert.deepEqual(p.downloads,[validResult.pdfUrl]);assert.equal(p.requests.length,1);
  assert.equal(p.requests[0].notificationTransport,'browser');
  acceptDelivery();await tick();await tick();
  assert.equal(p.requests[1].notificationStatus,'accepted');p.close();
});
test('Server failure and a fake success without leadSaved never download or emit a lead',async()=>{
  for(const config of [{result:{ok:false,message:'Stockage indisponible'},status:503},{result:{...validResult,leadSaved:false}}]){
    const p=page({consent:accepted,...config});p.fill();await p.submit();assert.equal(p.downloads.length,0);assert.equal(p.$('[data-download-success]').hidden,true);assert.equal(p.$('.form-submit').disabled,false);assert.ok(!p.events().some(e=>e.event==='ramadan_2027_lead'));p.close();
  }
});
test('Consent changes enable future events and all commercial links use dedicated event names',async()=>{
  const p=page();assert.equal(p.events().length,0);p.w.dispatchEvent(new p.w.CustomEvent('richmedia:consent-updated',{detail:{analytics:false,marketing:true}}));p.w.dispatchEvent(new p.w.CustomEvent('richmedia:consent-updated',{detail:accepted}));
  assert.equal(p.events().filter(e=>e.event==='ramadan_2027_page_view').length,1);
  for(const name of ['whatsapp_click','meeting_click']){p.$(`[data-ramadan-event="${name}"]`).dispatchEvent(new p.w.MouseEvent('click',{bubbles:true,cancelable:true}));assert.equal(p.events().filter(e=>e.event===`ramadan_2027_${name}`).length,1);}
  p.w.dispatchEvent(new p.w.CustomEvent('richmedia:consent-updated',{detail:{analytics:false,marketing:false}}));const count=p.events().length;p.$('[data-ramadan-event="meeting_click"]').dispatchEvent(new p.w.MouseEvent('click',{bubbles:true,cancelable:true}));assert.equal(p.events().length,count);p.close();
});
test('Replacing the manifest updates the edition without exposing a permanent download URL',async()=>{
  const next={...study,version:'final-30-test',slideCount:30,creativeConceptsAvailable:true,pdfUrl:'/downloads/ramadan-final-test.pdf'};
  const p=page({config:next});await tick();await tick();assert.equal(p.$('[data-redownload]').download,next.pdfFilename);assert.equal(p.$('[data-redownload]').getAttribute('href'),'#telecharger');p.close();
});
test('The existing cookie loader loads GTM once with marketing-only consent, without GA4',()=>{
  const dom=new JSDOM(html,{url:'https://www.richmedia.ma/',runScripts:'outside-only'});const w=dom.window;
  w.localStorage.setItem('richmedia_cookie_consent_v1',JSON.stringify({analytics:false,marketing:true}));
  const consentScript=[...w.document.scripts].find(s=>s.textContent.includes('const CONSENT_KEY'));
  assert.ok(consentScript);w.eval(consentScript.textContent);
  assert.equal(w.document.querySelectorAll('#richmedia-gtm').length,1);assert.equal(w.document.querySelectorAll('#richmedia-ga4').length,0);
  w.document.querySelector('[data-cookie-modal-accept]').click();assert.equal(w.document.querySelectorAll('#richmedia-gtm').length,1);dom.window.close();
});

test('An expired saved grant offers renewal and never exposes an old static PDF',async()=> {
  const session={richmedia_ramadan_2027_receipt:JSON.stringify({leadId:'expired',version:study.version,pdfUrl:validResult.pdfUrl,downloadExpiresAt:new Date(Date.now()-1000).toISOString()})};
  const p=page({session});await tick();
  assert.equal(p.$('[data-redownload]').hidden,true);assert.equal(p.$('[data-renew-access]').hidden,false);
  assert.match(p.$('[data-access-status]').textContent,/expiré/);
  p.$('[data-renew-access]').click();assert.equal(p.$('[data-ramadan-form]').hidden,false);
  p.fill();await p.submit();assert.equal(p.downloads.length,1);p.close();
});
test('Legacy static links and missing expiry cannot be accepted as download grants',async()=> {
  for(const result of [{...validResult,pdfUrl:'/downloads/how-to-win-ramadan-2027-richmedia.pdf'},{...validResult,downloadExpiresAt:undefined}]) {
    const p=page({result});p.fill();await p.submit();assert.equal(p.downloads.length,0);assert.equal(p.$('[data-download-success]').hidden,true);p.close();
  }
});
test('A double click during submission sends one request',async()=> {
  const p=page();p.fill();await Promise.all([p.submit(),p.submit()]);assert.equal(p.requests.length,1);assert.equal(p.downloads.length,1);p.close();
});
test('Touch pinch, pan, fit reset, swipe and rotation maintain explicit zoom state',async()=> {
  const zoomBundle=await build({entryPoints:[new URL('../../src/scripts/ramadan-slide-zoom.ts',import.meta.url).pathname],bundle:true,write:false,format:'iife',globalName:'Zoom',platform:'browser'});
  const dom=new JSDOM('<div id="stage"><img></div><button></button>',{runScripts:'outside-only'});const w=dom.window;
  const stage=w.document.querySelector('div'),image=w.document.querySelector('img'),button=w.document.querySelector('button');let resize;const navigations=[];
  w.ResizeObserver=class{constructor(fn){resize=fn;}observe(){}};stage.setPointerCapture=()=>{};
  for(const [el,width,height] of [[stage,390,650],[image,390,219]]){Object.defineProperty(el,'clientWidth',{value:width});Object.defineProperty(el,'clientHeight',{value:height});}
  stage.getBoundingClientRect=()=>({left:0,top:0,width:390,height:650});
  w.eval(zoomBundle.outputFiles[0].text+';window.ZoomTest=Zoom;');w.ZoomTest.initSlideZoom(stage,image,button,direction=>navigations.push(direction));
  const pointer=(type,id,x,y)=>{const event=new w.Event(type);Object.assign(event,{pointerId:id,clientX:x,clientY:y,pointerType:'touch'});stage.dispatchEvent(event);};
  pointer('pointerdown',1,100,300);pointer('pointerdown',2,200,300);pointer('pointermove',2,400,300);
  assert.match(image.style.transform,/scale\(3\)/);assert.equal(button.disabled,false);
  pointer('pointerup',2,400,300);pointer('pointermove',1,150,300);assert.ok(!image.style.transform.includes('translate(0px'));pointer('pointerup',1,150,300);assert.deepEqual(navigations,[]);
  button.click();assert.match(image.style.transform,/scale\(1\)/);assert.equal(button.disabled,true);
  pointer('pointerdown',1,300,300);pointer('pointerup',1,100,300);assert.deepEqual(navigations,[1]);
  pointer('pointerdown',1,100,300);pointer('pointerup',1,300,300);assert.deepEqual(navigations,[1,-1]);
  stage.dispatchEvent(new w.MouseEvent('dblclick'));assert.match(image.style.transform,/scale\(2\)/);resize();assert.match(image.style.transform,/scale\(1\)/);
  dom.window.close();
});

test('The V2 phone stays hidden and excluded until a callback is requested',async()=> {
  const p=page();
  assert.equal(p.$('[data-phone-field]').hidden,true);assert.equal(p.$('#r-phone').disabled,true);
  for(const [id,value] of Object.entries({'r-name':'Camille Recette','r-email':'recette@example.com','r-company':'Test local'})) p.$(`#${id}`).value=value;
  await p.submit();assert.equal(p.downloads.length,1);assert.equal(p.requests[0].phone,undefined);assert.equal(p.requests[0].sector,undefined);p.close();
  const q=page();q.fill();assert.equal(q.$('[data-phone-field]').hidden,false);assert.equal(q.$('#r-phone').required,true);
  q.$('#r-callback').checked=false;q.$('#r-callback').dispatchEvent(new q.w.Event('change'));
  assert.equal(q.$('[data-phone-field]').hidden,true);assert.equal(q.$('#r-phone').disabled,true);q.close();
});
test('V2 previews wrap, open the current image, sync on close and return to the form',async()=> {
  const p=page();const dialog=p.$('[data-slide-dialog]');
  dialog.showModal=()=>dialog.setAttribute('open','');dialog.close=()=>{dialog.removeAttribute('open');p.w.setTimeout(()=>dialog.dispatchEvent(new p.w.Event('close')),0);};
  p.$('.nav-pages .earlier').click();assert.match(p.$('#pageEx').src,/preview-cpc.webp/);assert.equal(p.$('#ticker b').textContent,'03');
  p.$('.preview-sheet').click();assert.equal(dialog.hasAttribute('open'),true);assert.match(p.$('[data-dialog-image]').src,/preview-cpc.webp/);
  p.$('[data-dialog-next]').click();assert.match(p.$('[data-dialog-image]').src,/preview-media.webp/);
  p.$('[data-dialog-close]').click();await tick();assert.equal(p.$('#ticker b').textContent,'01');
  p.$('.open-preview').click();p.$('[data-dialog-download]').click();await tick();assert.equal(dialog.hasAttribute('open'),false);assert.equal(p.w.document.activeElement.id,'r-name');
  p.close();
});

test('V3 respects reduced motion, remembers explicit choice and pauses only landing-page animations',()=> {
  let onPreferenceChange, scopedCancellations=0;
  const preference={matches:true,addEventListener(_type,fn){onPreferenceChange=fn;}};
  const p=page({setup(w){
    Object.defineProperty(w.document,'hidden',{value:false});
    w.matchMedia=query=>query.includes('reduced-motion')?preference:{matches:false};
    w.requestAnimationFrame=()=>1;w.cancelAnimationFrame=()=>{};
    w.document.getAnimations=()=>{throw new Error('Shared-site animations must not be cancelled');};
    w.document.querySelector('#ramadan-page').getAnimations=()=>[{cancel(){scopedCancellations++;}}];
  }});
  const root=p.$('#ramadan-page'),toggle=p.$('.motion-opt');
  assert.equal(root.classList.contains('spectra'),false);
  assert.equal(toggle.hidden,false);assert.equal(toggle.getAttribute('aria-label'),'Activer les animations');
  preference.matches=false;onPreferenceChange();assert.equal(root.classList.contains('spectra'),true);
  preference.matches=true;onPreferenceChange();assert.equal(root.classList.contains('spectra'),false);
  toggle.click();assert.equal(root.classList.contains('spectra'),true);assert.equal(root.classList.contains('opt-into-motion'),true);
  assert.equal(p.w.sessionStorage.getItem('rm-animation-pref'),'yes');
  toggle.click();assert.equal(root.classList.contains('spectra'),false);assert.equal(p.w.sessionStorage.getItem('rm-animation-pref'),'no');
  preference.matches=false;onPreferenceChange();assert.equal(root.classList.contains('spectra'),false);
  assert.equal(scopedCancellations,3);
  p.close();
  const resumed=page({session:{'rm-animation-pref':'no'},setup(w){w.requestAnimationFrame=()=>1;}});
  assert.equal(resumed.$('#ramadan-page').classList.contains('spectra'),false);resumed.close();
});

test('V3 horizontal flick changes one page; vertical scroll, cancellation and keyboard clicks stay usable',()=> {
  const p=page(),pad=p.$('.samples .lane'),sheet=p.$('.preview-sheet'),dialog=p.$('[data-slide-dialog]');
  let captured=0;pad.setPointerCapture=()=>captured++;
  Object.defineProperty(sheet,'clientWidth',{value:340});
  dialog.showModal=()=>dialog.setAttribute('open','');
  const pointer=(type,x,y)=>{const event=new p.w.Event(type,{bubbles:true});Object.assign(event,{pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y});sheet.dispatchEvent(event);};
  pointer('pointerdown',200,200);pointer('pointermove',210,310);pointer('pointerup',210,320);
  assert.equal(p.$('#ticker b').textContent,'01');assert.equal(captured,0);
  pointer('pointerdown',290,200);pointer('pointermove',240,205);pointer('pointercancel',200,205);
  assert.equal(p.$('#ticker b').textContent,'01');
  pointer('pointerdown',290,200);pointer('pointermove',210,205);pointer('pointerup',150,205);
  assert.equal(p.$('#ticker b').textContent,'02');assert.equal(captured,2);
  sheet.dispatchEvent(new p.w.MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
  assert.equal(dialog.open,false);
  sheet.dispatchEvent(new p.w.MouseEvent('click',{bubbles:true,cancelable:true,detail:0}));
  assert.equal(dialog.open,true);assert.match(p.$('[data-dialog-image]').src,/preview-influence.webp/);
  p.close();
});
