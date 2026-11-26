import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from './contact.mjs';
const origin = 'https://loogart.github.io';
const env = { ALLOWED_ORIGINS: origin, RESEND_API_KEY: 'test-key', CONTACT_TO: 'hey@loogart.com', CONTACT_FROM: 'test@example.invalid' };
const input = { name: 'Test visiteur', email: 'visitor@example.invalid', phone: '819 000 0000', city: 'Cantley', project: 'Cuisine', message: 'TEST UNIQUEMENT — demande de cuisine.', consent: 'Contact request and privacy policy acknowledged', language: 'Français' };
const req = (data = input, from = origin) => new Request('https://service.example/api/contact', { method: 'POST', headers: { Origin: from, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
const accepted = async () => new Response(JSON.stringify({ id: 'test-message-id' }));
test('all fields reach the server recipient; visitor cannot change sender or recipient', async () => {
 let call; const handle = createHandler({ env, fetcher: async (url, options) => { call = { url, ...options }; return accepted(); } });
 const response = await handle(req({ ...input, to: 'attacker@example.invalid', from: 'forged@example.invalid' }));
 assert.equal(response.status, 200); assert.equal((await response.json()).ok, true);
 const mail = JSON.parse(call.body); assert.deepEqual(mail.to, ['hey@loogart.com']); assert.equal(mail.from, env.CONTACT_FROM); assert.equal(mail.reply_to, input.email);
 for (const v of [input.name, input.email, input.phone, input.city, input.project, input.message, 'acknowledged']) assert.ok(mail.text.includes(v));
 assert.equal(mail.html, undefined); assert.equal(call.url, 'https://api.resend.com/emails'); assert.match(call.headers['Idempotency-Key'], /^cantley-[a-f0-9]{64}$/);
});
test('bad origins, invalid fields, oversized requests and honeypots never send email', async () => {
 let calls = 0;
 for (const request of [req(input, 'https://evil.example'), req({ ...input, email: 'a@example.com\r\nBcc: other@example.com' }), req({ ...input, consent: false }), req({ ...input, name: '' }), req({ ...input, project: 'Injected' }), req({ ...input, _gotcha: 'bot' }), req({ ...input, message: 'x'.repeat(17000) }), req({ ...input, phone: {} })]) {
  const handle = createHandler({ env, fetcher: async () => { calls++; return accepted(); } }); assert.ok((await handle(request)).status >= 400);
 }
 assert.equal(calls, 0);
});
test('CORS preflight grants only the configured origin, without credential cookies', async () => {
 const handle = createHandler({ env }); const r = await handle(new Request('https://service.example/api/contact', { method: 'OPTIONS', headers: { Origin: origin } }));
 assert.equal(r.status, 204); assert.equal(r.headers.get('Access-Control-Allow-Origin'), origin); assert.equal(r.headers.get('Access-Control-Allow-Credentials'), null);
});
test('missing credentials and provider errors cannot claim successful delivery', async () => {
 assert.equal((await createHandler({ env: { ALLOWED_ORIGINS: origin } })(req())).status, 503);
 for (const fetcher of [async () => { throw Error('offline'); }, async () => new Response('{}'), async () => new Response('{"id":"rejected"}', { status: 403 }), async () => new Response('not json')]) {
  const r = await createHandler({ env, fetcher })(req()); assert.equal(r.status, 502); assert.equal((await r.json()).ok, false);
 }
});
test('per-address limits stop repeated mail attempts, then expire', async () => {
 let time = 0, calls = 0; const handle = createHandler({ env, now: () => time, fetcher: async () => { calls++; return accepted(); } });
 for (let i = 0; i < 5; i++) assert.equal((await handle(req(), { ip: 'test-ip' })).status, 200);
 const r = await handle(req(), { ip: 'test-ip' }); assert.equal(r.status, 429); assert.equal(r.headers.get('Retry-After'), '600'); assert.equal(calls, 5);
 time = 600001; assert.equal((await handle(req(), { ip: 'test-ip' })).status, 200);
});
test('identical retries use the same provider idempotency key', async () => {
 const keys = []; const handle = createHandler({ env, fetcher: async (_, options) => { keys.push(options.headers['Idempotency-Key']); return accepted(); } });
 await handle(req()); await handle(req()); assert.equal(keys[0], keys[1]);
});
