import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendLeadRecord, readLeadRecords } from '../../api/lead-store.js';
import { processRamadanNotificationQueue } from '../../api/ramadan-notification-queue.js';

async function isolated(run) {
  const folder = await mkdtemp(join(tmpdir(), 'richmedia-ramadan-queue-'));
  const previousFile = process.env.CONTACT_LEADS_FILE;
  const originalFetch = globalThis.fetch;
  process.env.CONTACT_LEADS_FILE = join(folder, 'test.ndjson');
  try { await run(); }
  finally {
    globalThis.fetch = originalFetch;
    if (previousFile === undefined) delete process.env.CONTACT_LEADS_FILE;
    else process.env.CONTACT_LEADS_FILE = previousFile;
    await rm(folder, { recursive: true, force: true });
  }
}
const lead = (now, overrides = {}) => ({
  id: randomUUID(), campaignId: 'ramadan_2027_playbook', submittedAt: new Date(now - 600000).toISOString(),
  fullName: 'Test technique', email: 'test@acme.example', company: 'Test', role: 'Autre', sector: 'Autre',
  sourcePage: 'https://www.richmedia.ma/insights/how-to-win-ramadan-2027/',
  internalAlert: { status: 'failed', provider: 'formsubmit', attempts: 1, ...overrides },
});
const accepted = () => new Response(JSON.stringify({ success: 'true' }), { status: 200 });

await test('Concurrent queue workers send one notification, only to the two requested recipients', () => isolated(async () => {
  const now = Date.now(); let calls = 0;
  await appendLeadRecord(lead(now));
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://formsubmit.co/ajax/sd.mimouni@richmedia.ma');
    assert.equal(new URLSearchParams(options.body).get('_cc'), 't.elabbadi@richmedia.ma');
    calls += 1;
    await new Promise(resolve => setTimeout(resolve, 20));
    return accepted();
  };
  await Promise.all([processRamadanNotificationQueue({ now }), processRamadanNotificationQueue({ now })]);
  assert.equal(calls, 1);
  const [record] = await readLeadRecords();
  assert.equal(record.internalAlert.status, 'sent');
  assert.equal(record.internalAlert.attempts, 2);
  await processRamadanNotificationQueue({ now: now + 86400000 });
  assert.equal(calls, 1);
}));

await test('Provider outages retain the notification, back off, and recover without a new submission', () => isolated(async () => {
  const now = Date.now(); let calls = 0;
  await appendLeadRecord(lead(now));
  globalThis.fetch = async () => { calls += 1; return new Response('{}', { status: 503 }); };
  const failed = await processRamadanNotificationQueue({ now });
  assert.equal(failed.failed, 1);
  const [record] = await readLeadRecords();
  assert.equal(record.internalAlert.status, 'failed');
  assert.ok(Date.parse(record.internalAlert.nextAttemptAt) > now);
  await processRamadanNotificationQueue({ now: now + 1000 });
  assert.equal(calls, 1);
  globalThis.fetch = async () => { calls += 1; return accepted(); };
  const recovered = await processRamadanNotificationQueue({ now: Date.parse(record.internalAlert.nextAttemptAt) });
  assert.equal(recovered.sent, 1);
  assert.equal((await readLeadRecords())[0].internalAlert.status, 'sent');
}));

await test('Worker restart recovers expired claims without taking active deliveries or other campaigns', () => isolated(async () => {
  const now = Date.now(); let calls = 0;
  await appendLeadRecord(lead(now, { status: 'sending', claimId: 'old-worker', claimedAt: new Date(now - 360000).toISOString() }));
  await appendLeadRecord(lead(now, { status: 'sending', claimId: 'active-worker', claimedAt: new Date(now).toISOString() }));
  await appendLeadRecord({ ...lead(now), campaignId: 'unrelated_campaign' });
  globalThis.fetch = async () => { calls += 1; return accepted(); };
  await processRamadanNotificationQueue({ now });
  assert.equal(calls, 1);
  const rows = await readLeadRecords();
  assert.equal(rows[0].internalAlert.status, 'sent');
  assert.equal(rows[1].internalAlert.claimId, 'active-worker');
  assert.equal(rows[2].internalAlert.status, 'failed');
}));

await test('A lost response never triggers repeated emails after a potentially successful send', () => isolated(async () => {
  const now = Date.now(); let calls = 0;
  await appendLeadRecord(lead(now));
  globalThis.fetch = async () => { calls += 1; throw new DOMException('Response timed out', 'TimeoutError'); };
  const result = await processRamadanNotificationQueue({ now });
  assert.equal(result.unknown, 1);
  assert.equal((await readLeadRecords())[0].internalAlert.status, 'delivery_unknown');
  await processRamadanNotificationQueue({ now: now + 86400000 });
  assert.equal(calls, 1);
}));
