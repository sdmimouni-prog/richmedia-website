import { createHash, randomBytes } from 'node:crypto';
import { access, readFile } from 'node:fs/promises';
import { readLeadRecords, updateLeadRecords } from './lead-store.js';
import { RAMADAN_CAMPAIGN } from './ramadan-validation.js';

export const DOWNLOAD_TTL_MS = 30 * 60 * 1000;
const hash = token => createHash('sha256').update(token).digest('hex');
const privatePdf = () => process.env.RAMADAN_PRIVATE_PDF || new URL('../private/ramadan-2027/guide.pdf', import.meta.url);
export const assertPrivatePdf = () => access(privatePdf());

// Only hashes are retained. Concurrent retries receive independent valid grants;
// no successful response is sent until both lead and grant are durably saved.
export async function grantRamadanDownload(leadId, version, { now = Date.now() } = {}) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(now + DOWNLOAD_TTL_MS).toISOString();
  const result = await updateLeadRecords(records => {
    const record = records.find(item => item.id === leadId && item.campaignId === RAMADAN_CAMPAIGN);
    if (!record) throw new Error('LEAD_NOT_SAVED');
    record.downloadGrants = [...(record.downloadGrants || []).filter(grant => Date.parse(grant.expiresAt) > now), { hash: hash(token), expiresAt, version }];
  });
  if (!result.ok) throw new Error('DOWNLOAD_GRANT_NOT_SAVED');
  return { pdfUrl: `/api/ramadan-2027/download?token=${token}`, downloadExpiresAt: expiresAt };
}

export async function handleRamadanDownload(req, res, { now = Date.now() } = {}) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  const reject = (status, message) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'");
    res.end(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Accès au guide — Richmedia</title><body style="margin:0;background:#08080d;color:white;font:18px/1.6 system-ui;padding:8vh 8vw"><main style="max-width:620px;margin:auto"><h1>Votre guide Ramadan 2027</h1><p>${message}</p><a style="color:#c9adff" href="/insights/how-to-win-ramadan-2027/?acces=renouveler#telecharger">Demander un nouvel accès au guide →</a></main></body></html>`);
  };
  if (!['GET', 'HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD'); return reject(405, 'Veuillez utiliser le lien de téléchargement.'); }
  const token = new URL(req.url, 'http://localhost').searchParams.get('token') || '';
  if (!/^[a-f0-9]{64}$/.test(token)) return reject(403, 'Remplissez le formulaire pour obtenir votre accès gratuit.');
  try {
    const records = await readLeadRecords();
    const grant = records.filter(record => record.campaignId === RAMADAN_CAMPAIGN).flatMap(record => record.downloadGrants || []).find(item => item.hash === hash(token));
    if (!grant) return reject(403, 'Cet accès n’est pas valide. Demandez un nouvel accès gratuit.');
    if (Date.parse(grant.expiresAt) <= now) return reject(410, 'Votre lien a expiré après 30 minutes. Remplissez à nouveau le formulaire pour recevoir un nouvel accès.');
    const pdf = await readFile(privatePdf());
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="How-to-Win-Ramadan-2027-Richmedia.pdf"');
    res.setHeader('Content-Length', String(pdf.length));
    res.end(req.method === 'HEAD' ? undefined : pdf);
  } catch {
    return reject(503, 'Le téléchargement est momentanément indisponible. Réessayez dans un instant.');
  }
}
