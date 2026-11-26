import { createHash } from 'node:crypto';

const MAX_BODY = 16384;
const EMAIL = /^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/;
const PROJECTS = new Set(['Cuisine', 'Salle de bain', 'Mobilier', 'Autre']);
const fault = (status, code) => Object.assign(new Error(code), { status, code });

export function createHandler({ env = process.env, fetcher = fetch, now = Date.now } = {}) {
  const origins = new Set((env.ALLOWED_ORIGINS || '').split(',').map(v => v.trim()).filter(Boolean));
  const rates = new Map();
  let globalWindow = { until: 0, count: 0 };
  function limit(ip) {
    const time = now();
    for (const [key, bucket] of rates) if (bucket.until <= time) rates.delete(key);
    if (!rates.has(ip) && rates.size >= 10000) throw fault(503, 'busy');
    const bucket = rates.get(ip) || { until: time + 600000, count: 0 };
    if (globalWindow.until <= time) globalWindow = { until: time + 3600000, count: 0 };
    if (bucket.count >= 5 || globalWindow.count >= 50) throw fault(429, 'limit');
    bucket.count++; globalWindow.count++; rates.set(ip, bucket);
  }
  return async function handle(request, { ip = 'unknown' } = {}) {
    const origin = request.headers.get('origin');
    const allowed = origins.has(origin);
    const headers = {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff', 'Vary': 'Origin',
      ...(allowed ? { 'Access-Control-Allow-Origin': origin } : {})
    };
    const json = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...headers, ...extra } });
    if (new URL(request.url).pathname !== '/api/contact') return json(404, { ok: false, error: 'not_found' });
    if (!allowed) return json(403, { ok: false, error: 'origin' });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600' } });
    if (request.method !== 'POST') return json(405, { ok: false, error: 'method' }, { Allow: 'POST, OPTIONS' });
    try {
      limit(ip);
      if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') throw fault(415, 'content_type');
      if (Number(request.headers.get('content-length')) > MAX_BODY) throw fault(413, 'too_large');
      const reader = request.body?.getReader();
      if (!reader) throw fault(400, 'invalid');
      let bytes = 0; const chunks = [];
      try {
        while (true) {
          const { done, value } = await reader.read(); if (done) break;
          bytes += value.byteLength;
          if (bytes > MAX_BODY) { await reader.cancel(); throw fault(413, 'too_large'); }
          chunks.push(value);
        }
      } finally { reader.releaseLock(); }
      let data;
      try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw fault(400, 'invalid'); }
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw fault(400, 'invalid');
      if (data._gotcha) throw fault(400, 'invalid');
      const field = (key, min, max, single = true) => {
        if (data[key] !== undefined && typeof data[key] !== 'string') throw fault(400, 'invalid');
        const value = (data[key] || '').trim();
        if (value.length < min || value.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value) || (single && /[\r\n]/.test(value))) throw fault(400, 'invalid');
        return value;
      };
      const name = field('name', 2, 120), email = field('email', 3, 254);
      const phone = field('phone', 0, 40), city = field('city', 0, 120);
      const project = field('project', 1, 40), message = field('message', 10, 5000, false);
      if (!EMAIL.test(email) || !PROJECTS.has(project) || ![true, 'Contact request and privacy policy acknowledged'].includes(data.consent)) throw fault(400, 'invalid');
      const recipient = env.CONTACT_TO || '';
      if (!env.RESEND_API_KEY || !EMAIL.test(recipient) || !env.CONTACT_FROM || /[\r\n]/.test(env.CONTACT_FROM)) throw fault(503, 'not_configured');
      const language = data.language === 'English' ? 'English' : 'Français';
      const text = `Cuisine Cantley — Demande de projet / Project inquiry\n\nNom / Name: ${name}\nCourriel / Email: ${email}\nTéléphone / Phone: ${phone || '—'}\nVille / City: ${city || '—'}\nProjet / Project: ${project}\nLangue / Language: ${language}\nConsentement / Consent: acknowledged\n\nMessage:\n${message}`;
      const key = createHash('sha256').update(JSON.stringify([recipient, name, email, phone, city, project, message, language])).digest('hex');
      let response;
      try {
        response = await fetcher('https://api.resend.com/emails', {
          method: 'POST', signal: AbortSignal.timeout(10000),
          headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `cantley-${key}` },
          body: JSON.stringify({ from: env.CONTACT_FROM, to: [recipient], reply_to: email, subject: `Cuisine Cantley — ${project}`, text })
        });
        const result = await response.json();
        if (!response.ok || typeof result.id !== 'string' || !result.id) throw new Error('provider');
        return json(200, { ok: true, id: result.id });
      } catch { throw fault(502, 'delivery'); }
    } catch (error) {
      const status = error.status || 500;
      return json(status, { ok: false, error: error.code || 'internal' }, status === 429 ? { 'Retry-After': '600' } : {});
    }
  };
}
