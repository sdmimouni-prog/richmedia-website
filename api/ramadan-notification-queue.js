import { randomUUID } from 'node:crypto';
import { updateLeadRecords } from './lead-store.js';
import { sendRamadanNotification } from './ramadan-2027.js';
import { RAMADAN_CAMPAIGN } from './ramadan-validation.js';

const INITIAL_DELAY = 5 * 60 * 1000;
const CLAIM_TIMEOUT = 5 * 60 * 1000;

// Durable retries: API restarts do not lose pending notifications.
// FormSubmit has no idempotency key; a lost provider response can cause a duplicate email.
export async function processRamadanNotificationQueue({ now = Date.now(), batchSize = 3 } = {}) {
  const claimed = [];
  const claimId = randomUUID();
  const saved = await updateLeadRecords(records => {
    for (const record of records) {
      if (claimed.length >= batchSize) break;
      if (record.campaignId !== RAMADAN_CAMPAIGN || record.internalAlert?.provider !== 'formsubmit') continue;
      const alert = record.internalAlert;
      const dueAt = Date.parse(alert.nextAttemptAt || '') || Date.parse(record.submittedAt || '') + INITIAL_DELAY;
      const staleClaim = alert.status === 'sending' && Date.parse(alert.claimedAt || '') + CLAIM_TIMEOUT <= now;
      if (!staleClaim && (!['pending', 'failed'].includes(alert.status) || !(dueAt <= now))) continue;
      record.internalAlert = { ...alert, status: 'sending', claimId, claimedAt: new Date(now).toISOString(), lastAttemptAt: new Date(now).toISOString(), attempts: (Number(alert.attempts) || 0) + 1 };
      claimed.push(structuredClone(record));
    }
    return { write: claimed.length > 0 };
  });
  const summary = { ok: saved.ok, claimed: claimed.length, sent: 0, failed: 0, unknown: 0 };
  await Promise.all(claimed.map(async lead => {
    let sent = false;
    let retryable = false;
    try { await sendRamadanNotification(lead, { timeoutMs: 180000 }); sent = true; }
    catch (error) {
      retryable = error.name === 'FormSubmitRejectedError' || ['ENOTFOUND', 'ECONNREFUSED', 'UND_ERR_CONNECT_TIMEOUT'].includes(error.cause?.code);
    }
    await updateLeadRecords(records => {
      const record = records.find(item => item.id === lead.id);
      if (record?.internalAlert?.claimId !== claimId) return { write: false };
      const alert = record.internalAlert;
      delete alert.claimId;
      delete alert.claimedAt;
      alert.status = sent ? 'sent' : retryable ? 'failed' : 'delivery_unknown';
      if (sent) {
        alert.acceptedAt = new Date().toISOString();
        delete alert.reason;
        delete alert.nextAttemptAt;
        summary.sent += 1;
      } else if (retryable) {
        alert.reason = 'FORMSUBMIT_DELIVERY_FAILED';
        const delay = Math.min(6 * 60 * 60 * 1000, INITIAL_DELAY * 2 ** Math.min(alert.attempts - 1, 7));
        alert.nextAttemptAt = new Date(now + delay).toISOString();
        summary.failed += 1;
      } else {
        // A timeout may occur after FormSubmit has sent the email. Do not resend
        // blindly: retain the lead and request a manual delivery check instead.
        alert.reason = 'FORMSUBMIT_RESPONSE_LOST_CHECK_DELIVERY';
        delete alert.nextAttemptAt;
        summary.unknown += 1;
      }
    });
  }));
  return summary;
}
