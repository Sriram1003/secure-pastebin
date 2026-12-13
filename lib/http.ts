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
        if (!paste) return unavailable();
        const remaining_ms = paste.expires_at && paste.read_at
          ? Math.max(0, new Date(paste.expires_at).getTime() - new Date(paste.read_at).getTime())
          : null;
        return json({ content: paste.content, remaining_views: paste.remaining_views, expires_at: paste.expires_at, remaining_ms });
      } catch { return json({ error: 'Storage is temporarily unavailable.' }, 503); }
    },
    async health() {
      try { await getStore().healthy(); return json({ ok: true }); }
      catch { return json({ ok: false }, 503); }
    },
    async page(id: string) {
      try {
        if (!await getStore().available(id)) return htmlPage('Paste unavailable', '<p>This paste has expired, reached its view limit, or does not exist.</p>', 404);
        return htmlPage('Shared text', `<div id="paste-view" data-paste-id="${id}"><p class="meta" id="paste-status">Loading paste… Enable JavaScript to view it.</p><pre id="paste-content" hidden></pre><p class="meta" id="visit-note" hidden>Refreshing this page consumes another view.</p></div>`, 200, true);
      } catch { return htmlPage('Temporarily unavailable', '<p>We could not reach storage. Please try again later.</p>', 503); }
    }
  };
}
function htmlPage(title: string, body: string, status = 200, needsScript = false) {
  const script = needsScript ? '<script src="/paste-view.js" defer></script>' : '';
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Pastebin Lite</title><link rel="stylesheet" href="/paste.css">${script}</head><body><main><a class="brand" href="/">P / Pastebin Lite</a><section><p class="eyebrow">A LITTLE SPACE FOR YOUR WORDS</p><h1>${title}</h1>${body}<a class="button" href="/">Create a new paste</a></section></main></body></html>`, { status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" } });
}
