import http from 'node:http';
import { handleRamadanDownload } from '../api/ramadan-download.js';
import contactHandler from '../api/contact.js';
import { processRamadanNotificationQueue } from '../api/ramadan-notification-queue.js';

const host = process.env.CONTACT_API_HOST || '127.0.0.1';
const port = Number.parseInt(process.env.CONTACT_API_PORT || '8787', 10);

if (!Number.isFinite(port)) {
  throw new Error('CONTACT_API_PORT must be a valid number.');
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (requestUrl.pathname === '/healthz') {
    res.statusCode = 200;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: true, service: 'richmedia-contact-api' }));
    return;
  }

  if (requestUrl.pathname === '/api/ramadan-2027/download') {
    await handleRamadanDownload(req, res);
    return;
  }

  if (requestUrl.pathname !== '/api/contact') {
    res.statusCode = 404;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, message: 'Not found.' }));
    return;
  }

  try {
    await contactHandler(req, res);
    void retryNotifications();
  } catch (error) {
    console.error('[contact-api]', error);

    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }

    if (!res.writableEnded) {
      res.end(JSON.stringify({ ok: false, message: 'Erreur serveur.' }));
    }
  }
});

let notificationRetryRunning = false;
const retryNotifications = async () => {
  if (notificationRetryRunning) return;
  notificationRetryRunning = true;
  try {
    const result = await processRamadanNotificationQueue();
    if (result.claimed) console.log(`[ramadan-notifications] ${JSON.stringify(result)}`);
  } catch { console.error('[ramadan-notifications] retry failed; pending notifications retained'); }
  finally { notificationRetryRunning = false; }
};
const notificationRetryInterval = setInterval(retryNotifications, 60000);
notificationRetryInterval.unref();

server.listen(port, host, () => {
  console.log(`Richmedia contact API listening on http://${host}:${port}`);
  void retryNotifications();
});

const shutdown = () => {
  clearInterval(notificationRetryInterval);
  server.close(() => process.exit(0));
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
