import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import handler from '../../api/contact.js';
import { handleRamadanDownload, DOWNLOAD_TTL_MS } from '../../api/ramadan-download.js';

const folder=await mkdtemp(join(tmpdir(),'ramadan-private-qa-'));
const previous=process.env.CONTACT_LEADS_FILE;
process.env.CONTACT_LEADS_FILE=join(folder,'leads.ndjson');
async function form(body) {
  let payload;
  const req={method:'POST',body,headers:{accept:'application/json','content-type':'application/json',host:'localhost','x-forwarded-for':randomUUID()}};
  const res={setHeader(){},end(value){payload=JSON.parse(value);}};
  await handler(req,res);return {status:res.statusCode,payload};
}
async function download(url,now) {
  let body;const headers={};
  const res={setHeader(k,v){headers[k]=v;},end(value){body=value;}};
  await handleRamadanDownload({method:'GET',url},res,now?{now}:{});
  return {status:res.statusCode,headers,body};
}
const lead=()=>({_form:'ramadan_2027_playbook',submissionId:randomUUID(),fullName:'Test Isolé',email:'qa@richmedia.example',company:'Recette sans notification',startedAt:Date.now()-5000,notificationTransport:'browser'});
try {
 await test('No token, invented token and old public file cannot grant a PDF',async()=> {
  for(const url of ['/api/ramadan-2027/download','/api/ramadan-2027/download?token='+'a'.repeat(64)]) assert.equal((await download(url)).status,403);
  await assert.rejects(readFile(new URL('../../public/downloads/how-to-win-ramadan-2027-richmedia.pdf',import.meta.url)));
 });
 await test('Valid minimal form durably saves a hash, yields an unchanged PDF, allows reuse, and expires at 30 minutes',async()=> {
  const result=await form(lead());assert.equal(result.status,200);
  const token=new URL(result.payload.pdfUrl,'http://localhost').searchParams.get('token');
  const store=await readFile(process.env.CONTACT_LEADS_FILE,'utf8');
  assert.ok(!store.includes(token));
  const record=store.trim().split('\n').map(JSON.parse).find(item=>item.id===result.payload.leadId);
  assert.equal(record.sector,'');assert.equal('role' in record,false);
  assert.equal(record.downloadGrants[0].hash,createHash('sha256').update(token).digest('hex'));
  assert.ok(Date.parse(result.payload.downloadExpiresAt)-Date.now()<=DOWNLOAD_TTL_MS);
  for(let n=0;n<2;n++) {
   const response=await download(result.payload.pdfUrl);assert.equal(response.status,200);assert.equal(response.headers['Content-Type'],'application/pdf');assert.match(response.headers['Cache-Control'],/no-store/);
   assert.equal(createHash('sha256').update(response.body).digest('hex'),'a3a770d67f0cc75d914b6bb4974866d6ea787041ef6c75231ca4a039be071ca4');
  }
  const expired=await download(result.payload.pdfUrl,Date.parse(result.payload.downloadExpiresAt));assert.equal(expired.status,410);assert.match(expired.body,/expiré après 30 minutes/);assert.match(expired.body,/Demander un nouvel accès/);
 });
 await test('Concurrent double click saves one lead and both responses remain usable',async()=> {
  const fields=lead();const results=await Promise.all([form(fields),form(fields)]);
  assert.equal(results[0].payload.leadId,results[1].payload.leadId);
  for(const result of results) assert.equal((await download(result.payload.pdfUrl)).status,200);
  const records=(await readFile(process.env.CONTACT_LEADS_FILE,'utf8')).trim().split('\n').map(JSON.parse);
  assert.equal(records.filter(row=>row.submissionId===fields.submissionId).length,1);
 });
 await test('Failed persistence never grants a download',async()=> {
  const current=process.env.CONTACT_LEADS_FILE;process.env.CONTACT_LEADS_FILE=folder;
  const result=await form(lead());assert.equal(result.status,503);assert.equal(result.payload.pdfUrl,undefined);
  process.env.CONTACT_LEADS_FILE=current;
 });
} finally {
 if(previous===undefined) delete process.env.CONTACT_LEADS_FILE;else process.env.CONTACT_LEADS_FILE=previous;
 await rm(folder,{recursive:true,force:true});
}
