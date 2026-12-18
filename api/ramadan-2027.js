import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { appendLeadRecordOnce, updateLeadRecords } from './lead-store.js';
import { RAMADAN_CAMPAIGN, sanitizeAttribution, validateRamadanLead } from './ramadan-validation.js';

const buckets = new Map();
const WINDOW_MS = 15 * 60 * 1000;
export const RAMADAN_NOTIFICATION_EMAILS = ['sd.mimouni@richmedia.ma', 't.elabbadi@richmedia.ma'];
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function readRamadanStudy() {
  // VPS: dist/ is the webroot and api/ sits alongside it. Local dev: public/.
  for (const path of ['../assets/richmedia-ramadan-2027/study.json', '../public/assets/richmedia-ramadan-2027/study.json']) {
    try {
      const study = JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
      if (study.campaignId !== RAMADAN_CAMPAIGN || !/^\/downloads\/[a-z0-9-]+\.pdf$/.test(study.pdfUrl)) throw new Error('INVALID_STUDY_CONFIG');
      return study;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  throw new Error('STUDY_CONFIG_MISSING');
}

function allowRequest(req) {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.expires <= now) buckets.delete(key);
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const key = createHash('sha256').update(ip).digest('hex');
  const bucket = buckets.get(key) || { count: 0, expires: now + WINDOW_MS };
  bucket.count += 1;
  buckets.set(key, bucket);
  return bucket.count <= 15;
}

function originAllowed(req) {
  if (!req.headers.origin) return true;
  try {
    const origin = new URL(req.headers.origin);
    if (['https://richmedia.ma', 'https://www.richmedia.ma'].includes(origin.origin)) return true;
    // Same-origin previews/local tests; the comparison includes the port.
    return origin.host === String(req.headers.host || '');
  } catch { return false; }
}

export async function sendRamadanNotification(record, { timeoutMs = 12000 } = {}) {
  const response = await fetch(`https://formsubmit.co/ajax/${RAMADAN_NOTIFICATION_EMAILS[0]}`, {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Origin: 'https://www.richmedia.ma',
      Referer: 'https://www.richmedia.ma/',
    },
    body: JSON.stringify({
      _subject: `[Richmedia] Ramadan 2027${record.isFmcg ? ' — FMCG' : ''}${record.callbackRequested ? ' — RAPPEL DEMANDÉ' : ''}`,
      _cc: RAMADAN_NOTIFICATION_EMAILS.slice(1).join(','),
      _replyto: record.email,
      _template: 'table',
      _captcha: 'false',
      _url: record.sourcePage,
      name: record.fullName,
      email: record.email,
      Entreprise: record.company,
      Fonction: record.role,
      Téléphone: record.phone || 'Non renseigné',
      Secteur: record.sector,
      'Rappel demandé': record.callbackRequested ? 'Oui — consentement explicite' : 'Non',
      Campagne: record.campaignId,
      'Source d’acquisition': record.acquisitionSource,
      'Page source': record.sourcePage,
      'Date de demande': record.submittedAt,
      'Identifiant de demande': record.id,
      ...record.utm,
    }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || response.redirected || result.error || ![true, 'true'].includes(result.success)) {
    throw new Error('FORMSUBMIT_DELIVERY_FAILED');
  }
}

export async function handleRamadanLead(req, res, fields, { sendResponse }) {
  const respond = (status, payload) => sendResponse(req, res, status, payload);
  try {
    if (!originAllowed(req)) return respond(403, { ok: false, message: 'Cette demande ne peut pas être envoyée depuis ce site.' });
    if (!allowRequest(req)) {
      res.setHeader('Retry-After', '900');
      return respond(429, { ok: false, message: 'Trop de tentatives. Merci de réessayer dans quelques minutes.' });
    }
    if (fields.company_url || (fields.startedAt && Date.now() - Number(fields.startedAt) < 1200)) {
      return respond(400, { ok: false, message: 'Merci de vérifier le formulaire et de réessayer.' });
    }
    const { lead, valid, errors } = validateRamadanLead(fields);
    if (!valid) return respond(422, { ok: false, message: 'Merci de vérifier les champs indiqués.', errors });
    if (!uuidPattern.test(String(fields.submissionId || ''))) return respond(400, { ok: false, message: 'Veuillez actualiser la page avant de réessayer.' });
    const study = await readRamadanStudy();
    const now = new Date();
    const leadRecord = {
      type: 'lead', schemaVersion: 2, id: randomUUID(),
      submissionId: fields.submissionId, campaignId: RAMADAN_CAMPAIGN,
      formName: 'Téléchargement How to Win Ramadan 2027', language: 'fr',
      submittedAt: now.toISOString(),
      sourcePage: `https://www.richmedia.ma${study.pagePath}`,
      ...lead,
      firstName: lead.fullName.split(/\s+/)[0],
      lastName: lead.fullName.split(/\s+/).slice(1).join(' '),
      ...sanitizeAttribution(fields),
      isFmcg: lead.sector === 'FMCG / Produits de grande consommation',
      qualification: [lead.sector === 'FMCG / Produits de grande consommation' ? 'FMCG' : 'AUTRE_SECTEUR', ...(lead.callbackRequested ? ['RAPPEL_DEMANDE'] : [])],
      consent: { callback: lead.callbackRequested, callbackAt: lead.callbackRequested ? now.toISOString() : null, purpose: 'study_download', privacyPolicy: '/confidentialite/' },
      document: { version: study.version, slideCount: study.slideCount, pdfUrl: study.pdfUrl },
      followUp: { status: 'not_applicable', reason: 'RAMADAN_NO_AUTOMATIC_PROSPECTING' },
      internalAlert: {
        status: 'pending', provider: 'formsubmit', to: RAMADAN_NOTIFICATION_EMAILS,
        attempts: 1, lastAttemptAt: now.toISOString(),
        nextAttemptAt: new Date(now.getTime() + 5 * 60 * 1000).toISOString(),
      },
      downloadEmail: { status: 'not_sent', reason: 'IMMEDIATE_BROWSER_DOWNLOAD' },
    };
    // Durable save comes first. Never claim a successful download for an unsaved lead.
    const saved = await appendLeadRecordOnce(leadRecord);
    if (!saved.ok) return respond(503, { ok: false, message: 'L’enregistrement est momentanément indisponible. Merci de réessayer dans un instant.' });
    if (saved.duplicate && saved.record.email !== lead.email) return respond(409, { ok: false, message: 'Veuillez actualiser la page pour envoyer une nouvelle demande.' });
    const record = saved.record;
    if (!saved.duplicate) {
      try {
        await sendRamadanNotification(record);
        record.internalAlert = { ...record.internalAlert, status: 'sent', acceptedAt: new Date().toISOString() };
      } catch {
        record.internalAlert = { ...record.internalAlert, status: 'failed', reason: 'FORMSUBMIT_DELIVERY_FAILED' };
        console.warn('[ramadan-2027] FormSubmit notification failed; lead retained');
      }
      // Delivery errors do not invalidate the saved lead or the download.
      try {
        await updateLeadRecords(records => {
          const stored = records.find(item => item.id === record.id);
          if (stored) { stored.internalAlert = record.internalAlert; stored.downloadEmail = record.downloadEmail; }
        });
      } catch { console.warn('[ramadan-2027] email status update failed'); }
    }
    return respond(200, {
      ok: true, leadSaved: true, leadId: record.id, duplicate: saved.duplicate,
      firstName: lead.fullName.split(/\s+/)[0],
      pdfUrl: study.pdfUrl, pdfFilename: study.pdfFilename, documentVersion: study.version,
      emailSent: false,
    });
  } catch {
    // Do not expose submitted values, recipient addresses, provider payloads or filesystem paths.
    console.error('[ramadan-2027] lead request failed');
    return respond(503, { ok: false, message: 'L’enregistrement n’a pas abouti. Merci de réessayer dans un instant.' });
  }
}
