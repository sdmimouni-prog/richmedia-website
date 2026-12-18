// Manual server-fallback diagnostic: one marked notification, temporary lead store only.
// The primary website flow sends from the browser; this checks the fallback transport.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const release = resolve(process.argv[2] || '.');
const { default: handler } = await import(pathToFileURL(join(release, 'api/contact.js')));
const { handleRamadanDownload } = await import(pathToFileURL(join(release, 'api/ramadan-download.js')));
const { processRamadanNotificationQueue } = await import(pathToFileURL(join(release, 'api/ramadan-notification-queue.js')));
const folder = await mkdtemp(join(tmpdir(), 'richmedia-ramadan-live-check-'));
process.env.CONTACT_LEADS_FILE = join(folder, 'test-leads.ndjson');
delete process.env.RESEND_API_KEY;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (...args) => {
  let response;
  try { response = await originalFetch(...args); }
  catch (error) {
    console.log(JSON.stringify({ provider: 'FormSubmit', error: error.name, cause: error.cause?.code, message: error.message }));
    throw error;
  }
  const result = await response.clone().json().catch(() => ({}));
  console.log(JSON.stringify({ provider: 'FormSubmit', httpStatus: response.status, success: result.success, message: String(result.message || '').slice(0, 250) }));
  return response;
};
try {
  let payload;
  const req = {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json', origin: 'https://www.richmedia.ma', host: 'www.richmedia.ma' },
    socket: { remoteAddress: '127.0.0.1' },
    body: {
      _form: 'ramadan_2027_playbook', submissionId: randomUUID(),
      fullName: 'TEST TECHNIQUE — formulaire Ramadan', email: 'sd.mimouni@richmedia.ma',
      company: 'Richmedia — TEST de mise en production, aucun prospect',
      sector: 'Autre', callbackRequested: false,
      startedAt: String(Date.now() - 5000), utm_source: 'verification_technique',
    },
  };
  const res = { statusCode: 200, setHeader() {}, end(value) { payload = JSON.parse(value); } };
  await handler(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(payload.leadSaved, true);
  await processRamadanNotificationQueue();
  const rows = (await readFile(process.env.CONTACT_LEADS_FILE, 'utf8')).trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].internalAlert.to, ['sd.mimouni@richmedia.ma', 't.elabbadi@richmedia.ma']);
  assert.equal(rows[0].internalAlert.provider, 'formsubmit');
  assert.equal(rows[0].internalAlert.status, 'sent', 'FormSubmit did not accept the notification');
  let pdf;
  const downloadResponse = {setHeader(){},end(value){pdf=value;}};
  await handleRamadanDownload({method:'GET',url:payload.pdfUrl},downloadResponse);
  assert.equal(downloadResponse.statusCode,200);
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  console.log(JSON.stringify({ ok: true, isolatedLeadSaved: true, notificationAccepted: true, recipients: rows[0].internalAlert.to, pdfBytes: pdf.length }));
} finally {
  globalThis.fetch = originalFetch;
  await rm(folder, { recursive: true, force: true });
}
