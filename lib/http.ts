import { InputError, readInput } from './validation';
import type { Store } from './store';
export const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow' };
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers });
const unavailable = () => json({ error: 'Paste not found or no longer available.' }, 404);
export const head = () => new Response(null, { status: 405, headers: { ...headers, Allow: 'GET' } });
function origin(request: Request) {
  const configured = process.env.APP_URL;
  const url = new URL(configured || request.url);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid APP_URL');
  return url.origin;
}
export function handlers(getStore: () => Store) {
  return {
    async create(request: Request) {
      try {
        const input = await readInput(request);
        const base = origin(request);
        const paste = await getStore().create(input);
        return json({ id: paste.id, url: `${base}/p/${paste.id}`, expires_at: paste.expires_at }, 201);
      } catch (error) {
        if (error instanceof InputError) return json({ error: error.message }, 400);
        return json({ error: 'Storage is temporarily unavailable.' }, 503);
      }
    },
    async read(id: string) {
      try {
        const paste = await getStore().consume(id);
        return paste ? json({ content: paste.content, remaining_views: paste.remaining_views, expires_at: paste.expires_at }) : unavailable();
      } catch { return json({ error: 'Storage is temporarily unavailable.' }, 503); }
    },
    async health() {
      try { await getStore().healthy(); return json({ ok: true }); }
      catch { return json({ ok: false }, 503); }
    },
    async page(id: string) {
      try {
        const paste = await getStore().consume(id);
        if (!paste) return htmlPage('Paste unavailable', '<p>This paste has expired, reached its view limit, or does not exist.</p>', 404);
        const remaining = paste.remaining_views === null ? 'No view limit' : `${paste.remaining_views} views remaining after this visit`;
        const expiresAt = paste.expires_at ? new Date(paste.expires_at) : null;
        if (expiresAt && !paste.read_at) throw new Error('Missing database read time');
        const expiry = expiresAt ? `Expires at <time id="expiry-time" datetime="${expiresAt.toISOString()}">${expiresAt.toISOString()} UTC</time>` : 'No time limit';
        const remainingMs = expiresAt ? Math.max(0, expiresAt.getTime() - new Date(paste.read_at!).getTime()) : null;
        const expiryData = expiresAt ? ` data-expires-at="${expiresAt.getTime()}" data-remaining-ms="${remainingMs}"` : '';
        return htmlPage('Shared text', `<p class="meta" id="expiry-status"${expiryData}>${remaining} &middot; ${expiry}</p><pre id="paste-content">${escapeHtml(paste.content)}</pre><p class="meta" id="visit-note">Refreshing this page consumes another view.</p>`, 200, Boolean(expiresAt));
      } catch { return htmlPage('Temporarily unavailable', '<p>We could not reach storage. Please try again later.</p>', 503); }
    }
  };
}
export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
function htmlPage(title: string, body: string, status = 200, hasExpiry = false) {
  const script = hasExpiry ? '<script src="/paste-expiry.js" defer></script>' : '';
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Pastebin Lite</title><link rel="stylesheet" href="/paste.css">${script}</head><body><main><a class="brand" href="/">P / Pastebin Lite</a><section><p class="eyebrow">A LITTLE SPACE FOR YOUR WORDS</p><h1>${title}</h1>${body}<a class="button" href="/">Create a new paste</a></section></main></body></html>`, { status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" } });
}
