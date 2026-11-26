# Cuisine Cantley contact service

Own JavaScript backend for the static GitHub Pages site. No PHP and no hosted form builder. Resend is used only as the email delivery provider.

## Current state

Implemented and tested locally with simulated email-provider responses. **Not deployed or connected to real email delivery. No real test email has been sent.** The website remains in email-draft mode until a deployed service URL is configured. Its temporary draft recipient is hey@loogart.com.

## Run

Node.js 22 or newer; no package installation required.

```sh
cp service/.env.example service/.env
# Fill service/.env on your own computer. Never commit it.
node --env-file=service/.env service/server.mjs
```

POST JSON to `/api/contact`. Required: `name`, `email`, `project`, `message`, `consent`. Optional: `phone`, `city`, `language`, `_gotcha` (must be empty). Project values: Cuisine, Salle de bain, Mobilier, Autre. Consent is `true` or the exact existing website consent string. The browser includes the permitted Origin header.

## Activate sending

1. Create a Resend account at https://resend.com/ and configure a sender allowed by that account. Its testing sender may be restricted to your account's own email; check that hey@loogart.com is eligible before testing.
2. Create a sending-only API key. Save it as `RESEND_API_KEY` in the backend host's private environment settings, never in website code, GitHub, logs, or chat.
3. Set `CONTACT_FROM` to the allowed sender and `CONTACT_TO=hey@loogart.com`. Changing CONTACT_TO changes the recipient without editing the website.
4. Deploy the `service/` directory to a Node/container host using the included Dockerfile. Provide HTTPS. Use a single service instance; limits are held in memory and reset on restart. For multiple instances or serverless scale, replace the limiter with a shared store before launch. The socket IP is used; forwarded client headers are deliberately not trusted. Behind a reverse proxy, requests may share the same limit until a trusted-proxy configuration is added.
5. Set `ALLOWED_ORIGINS=https://loogart.github.io` for this preview. Add the final production origin only when needed.
6. Set `dist/config.js` formEndpoint to `https://YOUR-BACKEND/api/contact`. Do not put any credential in this file. Commit/push the public URL and test the deployed form.
7. Confirm the message in the intended inbox, including the name, email, phone, city, project, message, language and consent. A provider acceptance ID confirms acceptance, not arrival in the inbox.

## Controls

16 KiB request limit; strict server-side field lengths/types; no attachments; no visitor-controlled recipient, sender, subject or HTML; plaintext email and visitor Reply-To; honeypot; five requests per socket address per ten minutes and 50 globally per hour; 10-second provider timeout; generic errors without secret/personal-data logging; exact-origin CORS and no cookies; Resend idempotency key for duplicate normalized requests. CORS helps browsers but is not authentication; non-browser clients can forge Origin. Public forms may need a challenge service if targeted by spam.

No submission database is created by this service. Resend and the receiving mailbox process the submitted content according to their own retention settings.

## Verification

```sh
node --test tests/contact.test.cjs service/contact.test.mjs
```

Tests cover payload completeness, immutable recipient/sender, invalid input, origin restrictions, honeypots, oversized bodies, rate limits, idempotency, missing credentials and provider failure responses. Provider calls are mocked: they do not send real emails.
