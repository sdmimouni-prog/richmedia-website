import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import handler from '../../api/contact.js';
import { PERSONAL_EMAIL_DOMAINS, SECTORS, validateRamadanLead } from '../../api/ramadan-validation.js';

const folder = await mkdtemp(join(tmpdir(),'richmedia-ramadan-tests-'));
const originalFetch = globalThis.fetch;
const previousFile = process.env.CONTACT_LEADS_FILE;
const previousKey = process.env.RESEND_API_KEY;
const previousTo = process.env.CONTACT_TO_EMAIL;
process.env.CONTACT_LEADS_FILE=join(folder,'leads.ndjson');
delete process.env.RESEND_API_KEY;
let calls=[];
globalThis.fetch=async (url,options) => {
  assert.ok(['https://api.resend.com/emails','https://formsubmit.co/ajax/sd.mimouni@richmedia.ma'].includes(url));
  calls.push({url,...JSON.parse(options.body)});
  return new Response(JSON.stringify(url.includes('formsubmit.co') ? {success:'true'} : {id:'test-email'}),{status:200,headers:{'content-type':'application/json'}});
};
const valid = () => ({ _form:'ramadan_2027_playbook', submissionId:randomUUID(), fullName:'Amine Test', email:'amine@acme.example', company:'ACME Test', sector:SECTORS[0], phone:'', startedAt:String(Date.now()-5000), utm_source:'linkedin', utm_medium:'paid_social', utm_campaign:'ramadan_2027', utm_content:'cover', utm_term:'fmcg', referrer:'https://www.linkedin.com/feed/?email=never-store@example.com' });
async function request(body,{origin='http://127.0.0.1:4327',ip=randomUUID()}={}) {
  let payload;const headers={};
  const req={method:'POST',body,headers:{accept:'application/json','content-type':'application/json',origin,host:'127.0.0.1:4327','x-forwarded-for':ip},socket:{remoteAddress:'127.0.0.1'}};
  const res={statusCode:200,setHeader(name,value){headers[name]=value;},end(value){payload=JSON.parse(value);}};
  await handler(req,res);return {status:res.statusCode,payload,headers};
}
const records=async()=> (await readFile(process.env.CONTACT_LEADS_FILE,'utf8')).trim().split('\n').map(JSON.parse);

try {
  await test('All required fields and the Barometer personal-domain policy are enforced on the server',async()=> {
    for (const field of ['fullName','email','company']) {
      const body=valid();delete body[field]; const result=await request(body);
      assert.equal(result.status,422);assert.equal(result.payload.ok,false);assert.ok(result.payload.errors[field]);
    }
    for(const domain of PERSONAL_EMAIL_DOMAINS) assert.equal(validateRamadanLead({...valid(),email:`reader@${domain}`}).valid,false,domain);
    const invalid=await request({...valid(),email:'reader@GMAIL.COM'});assert.equal(invalid.status,422);
    assert.equal(validateRamadanLead({...valid(),role:'Injected',sector:'Unknown'}).valid,false);
  });
  await test('Callback is optional and a valid phone becomes mandatory only when requested',async()=> {
    assert.equal(validateRamadanLead(valid()).valid,true);
    assert.equal(validateRamadanLead({...valid(),sector:'',role:'obsolete'}).valid,true);
    assert.equal('role' in validateRamadanLead({...valid(),role:'obsolete'}).lead,false);
    assert.ok(validateRamadanLead({...valid(),callbackRequested:'true'}).errors.phone);
    assert.ok(validateRamadanLead({...valid(),phone:'abc123'}).errors.phone);
    const result=await request({...valid(),callbackRequested:'true',phone:'+212 600 000 000'});
    assert.equal(result.payload.leadSaved,true);
    const row=(await records()).find(item=>item.id===result.payload.leadId);
    assert.equal(row.callbackRequested,true);assert.equal(row.consent.callback,true);assert.ok(row.consent.callbackAt);
    assert.equal(row.isFmcg,true);assert.ok(row.qualification.includes('RAPPEL_DEMANDE'));
  });
  await test('A saved lead retains all UTM fields and sanitized acquisition context, with no false email claim',async()=> {
    const result=await request(valid());assert.equal(result.status,200);assert.equal(result.payload.ok,true);assert.equal(result.payload.emailSent,false);
    assert.equal(result.payload.firstName,'Amine');assert.match(result.payload.pdfUrl,/^\/api\/ramadan-2027\/download\?token=[a-f0-9]{64}$/);assert.ok(Date.parse(result.payload.downloadExpiresAt)>Date.now());
    const row=(await records()).find(item=>item.id===result.payload.leadId);
    assert.deepEqual(row.utm,{utm_source:'linkedin',utm_medium:'paid_social',utm_campaign:'ramadan_2027',utm_content:'cover',utm_term:'fmcg'});
    assert.equal(row.referrerHost,'www.linkedin.com');assert.equal(row.acquisitionSource,'linkedin');
    assert.equal(row.campaignId,'ramadan_2027_playbook');assert.equal(row.callbackRequested,false);
    assert.equal(row.sourcePage,'https://www.richmedia.ma/insights/how-to-win-ramadan-2027/');
    assert.equal(row.followUp.status,'not_applicable');assert.equal(row.document.slideCount,25);
    assert.ok(!JSON.stringify(row).includes('never-store'));assert.equal(row.internalAlert.provider,'formsubmit');assert.equal(row.internalAlert.status,'pending');
  });
  await test('Retries persist a single lead, do not resend email, and reject an identity mismatch',async()=> {
    process.env.RESEND_API_KEY='TEST_KEY_NEVER_SENT';calls=[];
    process.env.CONTACT_TO_EMAIL='unrelated@acme.example';
    const body=valid();const first=await request(body);const second=await request(body);
    assert.equal(first.payload.emailSent,false);assert.equal(second.payload.duplicate,true);
    assert.equal(first.payload.leadId,second.payload.leadId);assert.equal(calls.length,0);
    assert.equal((await records()).filter(row=>row.submissionId===body.submissionId).length,1);
    assert.deepEqual((await records()).find(row=>row.id===first.payload.leadId).internalAlert.to,['sd.mimouni@richmedia.ma','t.elabbadi@richmedia.ma']);
    assert.equal((await request({...body,email:'other@acme.example'})).status,409);
    delete process.env.RESEND_API_KEY;
    if(previousTo===undefined) delete process.env.CONTACT_TO_EMAIL; else process.env.CONTACT_TO_EMAIL=previousTo;
  });
  await test('Concurrent submissions are atomically deduplicated',async()=> {
    const body=valid();const result=await Promise.all(Array.from({length:4},()=>request(body)));
    assert.ok(result.every(item=>item.payload.ok===true));
    assert.equal(new Set(result.map(item=>item.payload.leadId)).size,1);
    assert.equal((await records()).filter(row=>row.submissionId===body.submissionId).length,1);
  });
  await test('Browser delivery uses server-validated recipients and authenticates its receipt to the saved submission',async()=> {
    const body={...valid(),notificationTransport:'browser',sector:'',role:'ignored',_cc:'unrelated@acme.example'};
    const result=await request(body);
    assert.equal(result.payload.notification.endpoint,'https://formsubmit.co/ajax/sd.mimouni@richmedia.ma');
    assert.equal(result.payload.notification.fields._cc,'t.elabbadi@richmedia.ma');
    assert.equal(result.payload.notification.fields.email,body.email);
    assert.equal(result.payload.notification.fields.Fonction,undefined);
    assert.equal(result.payload.notification.fields.Secteur,'Non renseigné');
    const receipt={_form:body._form,submissionId:body.submissionId,leadId:result.payload.leadId,notificationStatus:'accepted'};
    assert.equal((await request({...receipt,submissionId:randomUUID()})).status,404);
    assert.equal((await request(receipt)).status,200);
    assert.equal((await records()).find(row=>row.id===receipt.leadId).internalAlert.status,'accepted_client');
    assert.equal((await request(body)).payload.notification,undefined);
  });
  await test('A browser rejection queues a retry; an uncertain response never triggers a blind duplicate',async()=> {
    for(const notificationStatus of ['rejected','unknown']) {
      const body={...valid(),notificationTransport:'browser'};
      const first=await request(body);
      await request({_form:body._form,submissionId:body.submissionId,leadId:first.payload.leadId,notificationStatus});
      const row=(await records()).find(item=>item.id===first.payload.leadId);
      assert.equal(row.internalAlert.status,notificationStatus==='rejected'?'failed':'delivery_unknown');
      assert.equal(row.internalAlert.provider,notificationStatus==='rejected'?'formsubmit':'formsubmit-browser');
    }
  });
  await test('Storage failures never produce success or a download link',async()=> {
    const current=process.env.CONTACT_LEADS_FILE;
    delete process.env.CONTACT_LEADS_FILE;
    const missing=await request(valid());assert.equal(missing.status,503);assert.equal(missing.payload.ok,false);assert.equal(missing.payload.pdfUrl,undefined);
    process.env.CONTACT_LEADS_FILE=join(current,'impossible','leads');
    const broken=await request(valid());assert.equal(broken.status,503);assert.equal(broken.payload.ok,false);
    process.env.CONTACT_LEADS_FILE=current;
  });
  await test('The download does not wait for the email provider',async()=> {
    const savedFetch=globalThis.fetch;let notificationCalls=0;
    globalThis.fetch=async()=> { notificationCalls++;throw new Error('Provider unavailable'); };
    const result=await request(valid());assert.equal(result.payload.ok,true);assert.equal(result.payload.emailSent,false);
    const row=(await records()).find(item=>item.id===result.payload.leadId);
    assert.equal(row.internalAlert.status,'pending');assert.equal(notificationCalls,0);
    assert.ok(row.internalAlert.nextAttemptAt);assert.equal(row.internalAlert.attempts,0);
    globalThis.fetch=savedFetch;
  });
  await test('Honeypot, cross-origin and burst submissions are rejected without fake success',async()=> {
    assert.equal((await request({...valid(),company_url:'https://spam.example'})).payload.ok,false);
    assert.equal((await request(valid(),{origin:'https://unrelated.example'})).status,403);
    assert.equal((await request({...valid(),startedAt:String(Date.now())})).status,400);
    const ip=randomUUID();let result;
    for(let i=0;i<16;i++) result=await request({...valid(),email:'bad'},{ip});
    assert.equal(result.status,429);assert.equal(result.headers['Retry-After'],'900');
  });
  await test('Original contact and Barometer submissions retain their existing behavior',async()=> {
    process.env.RESEND_API_KEY='TEST_KEY_NEVER_SENT';
    const result=await request({_form:'Téléchargement Baromètre Marketing Digital Maroc 2026','Nom et prénom':'Client Test','Email professionnel':'client@acme.example','Société':'ACME',_page:'https://www.richmedia.ma/insights/barometre-marketing-digital-maroc-2026/'});
    assert.equal(result.payload.ok,true);
    const row=(await records()).find(item=>item.formName==='Téléchargement Baromètre Marketing Digital Maroc 2026');
    assert.equal(row.followUp.status,'scheduled');assert.equal(row.campaignId,undefined);assert.equal(row.company,'ACME');
    const contact=await request({_form:'Contact FR','Nom complet':'Client Test',Email:'client@acme.example',Message:'Test'});
    assert.equal(contact.payload.ok,true);
    delete process.env.RESEND_API_KEY;
  });
} finally {
  globalThis.fetch=originalFetch;
  if(previousFile===undefined) delete process.env.CONTACT_LEADS_FILE; else process.env.CONTACT_LEADS_FILE=previousFile;
  if(previousKey===undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY=previousKey;
  if(previousTo===undefined) delete process.env.CONTACT_TO_EMAIL; else process.env.CONTACT_TO_EMAIL=previousTo;
  await rm(folder,{recursive:true,force:true});
}
