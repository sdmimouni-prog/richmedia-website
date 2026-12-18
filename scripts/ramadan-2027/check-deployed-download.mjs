// Production-runtime verification, executed as the API user with an isolated store.
// Never writes commercial leads or calls an email/tracking provider.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const release=resolve(process.argv[2] || '.');
const privatePdf=process.argv[3];
assert.ok(privatePdf,'Private PDF path is required');
const folder=await mkdtemp(join(tmpdir(),'richmedia-ramadan-deploy-check-'));
process.env.CONTACT_LEADS_FILE=join(folder,'isolated-leads.ndjson');
process.env.RAMADAN_PRIVATE_PDF=privatePdf;
process.env.RAMADAN_TEST_MODE='1';
process.env.NODE_ENV='test';
delete process.env.RESEND_API_KEY;
globalThis.fetch=async()=>{throw new Error('External network is forbidden in this isolated verification');};
try {
  const {default:handler}=await import(pathToFileURL(join(release,'api/contact.js')));
  const {handleRamadanDownload}=await import(pathToFileURL(join(release,'api/ramadan-download.js')));
  let payload;
  const request={method:'POST',headers:{accept:'application/json','content-type':'application/json',origin:'https://www.richmedia.ma',host:'www.richmedia.ma'},socket:{remoteAddress:'127.0.0.1'},body:{_form:'ramadan_2027_playbook',submissionId:randomUUID(),fullName:'Recette isolée',email:'qa@richmedia.example',company:'TEST — aucun prospect',startedAt:String(Date.now()-5000),utm_source:'verification_deploiement'}};
  const response={statusCode:0,setHeader(){},end(value){payload=JSON.parse(value);}};
  await handler(request,response);
  assert.equal(response.statusCode,200);assert.equal(payload.leadSaved,true);assert.equal(payload.notification,undefined);
  const records=(await readFile(process.env.CONTACT_LEADS_FILE,'utf8')).trim().split('\n').map(JSON.parse);
  assert.equal(records.length,1);assert.equal(records[0].internalAlert.provider,'disabled_test');assert.equal(records[0].role,undefined);
  let pdf;
  const downloadResponse={statusCode:0,setHeader(){},end(value){pdf=value;}};
  await handleRamadanDownload({method:'GET',url:payload.pdfUrl},downloadResponse);
  assert.equal(downloadResponse.statusCode,200);
  assert.equal(createHash('sha256').update(pdf).digest('hex'),'a3a770d67f0cc75d914b6bb4974866d6ea787041ef6c75231ca4a039be071ca4');
  await handleRamadanDownload({method:'GET',url:payload.pdfUrl},downloadResponse,{now:Date.parse(payload.downloadExpiresAt)});
  assert.equal(downloadResponse.statusCode,410);
  console.log(JSON.stringify({ok:true,privatePdfReadable:true,isolatedLeadSaved:true,downloadVerified:true,expiryVerified:true,externalEmails:0,commercialLeads:0}));
} finally {
  await rm(folder,{recursive:true,force:true});
}
