'use client';
import { useState, type FormEvent } from 'react';
import { toTtlSeconds, type TimeUnit } from '../lib/duration';
export default function Home() {
  const [content, setContent] = useState('');
  const [ttl, setTtl] = useState('');
  const [ttlUnit, setTtlUnit] = useState<TimeUnit>(60);
  const [views, setViews] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const bytes = new TextEncoder().encode(content).length;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setUrl(''); setExpiresAt(null); setCopied(false);
    try {
      const ttlSeconds = toTtlSeconds(ttl, ttlUnit);
      const response = await fetch('/api/pastes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content, ...(ttlSeconds ? { ttl_seconds: ttlSeconds } : {}), ...(views ? { max_views: Number(views) } : {}) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not create your paste.');
      setUrl(result.url);
      setExpiresAt(result.expires_at ?? null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create your paste.'); }
    finally { setBusy(false); }
  }
  return <main>
    <header><a className="brand" href="/">P / Pastebin Lite</a><span className="tag">TEXT. LINK. SHARE.</span></header>
    <section className="intro"><p className="eyebrow">SMALL NOTES. SIMPLE SHARING.</p><h1>Paste it.<br /><span>Pass it on.</span></h1><p>A snippet, a thought, a few lines of code.<br />Give your text a link, and choose how long it stays.</p></section>
    <form onSubmit={submit}>
      <div className="label-row"><label htmlFor="content">Your text</label><span className={bytes > 100000 ? 'error' : 'meta'}>{bytes.toLocaleString()} / 100,000 bytes</span></div>
      <textarea id="content" value={content} onChange={e => setContent(e.target.value)} placeholder="Good things start with a few words…" required spellCheck={false} aria-describedby="privacy" />
      <div className="options"><div><label htmlFor="ttl">Expires after <span className="meta">(optional)</span></label><div className="duration"><input id="ttl" type="number" min="1" max={Math.floor(2_147_483_647 / ttlUnit)} step="1" placeholder="No time limit" value={ttl} onChange={e => setTtl(e.target.value)} /><select aria-label="Expiry unit" value={ttlUnit} onChange={e => setTtlUnit(Number(e.target.value) as TimeUnit)}><option value="1">Seconds</option><option value="60">Minutes</option><option value="3600">Hours</option><option value="86400">Days</option></select></div><p className="meta">The timer starts when you create the paste.</p></div><div><label htmlFor="views">Maximum views <span className="meta">(optional)</span></label><input id="views" type="number" min="1" max="2147483647" step="1" placeholder="Unlimited" value={views} onChange={e => setViews(e.target.value)} /></div></div>
      <p className="meta" id="privacy">Anyone with the link can read it. Avoid passwords or sensitive information.</p>
      <button disabled={busy || bytes > 100000 || !content.trim()} type="submit">{busy ? 'Creating your link…' : 'Create shareable link'} <span aria-hidden="true">↗</span></button>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
    {url && <section className="success" aria-live="polite"><p className="eyebrow">READY TO PASS ON</p><h2>Your link is ready.</h2><label htmlFor="share">Shareable link</label><input id="share" readOnly value={url} onFocus={e => e.target.select()} /><div className="actions"><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setError('Copy unavailable. Select the link and copy it manually.'); } }}>{copied ? 'Copied!' : 'Copy link'}</button><a href={url}>Open paste ↗</a></div>{expiresAt && <p className="meta">Expires at <time dateTime={expiresAt}>{new Date(expiresAt).toLocaleString()} (your local time)</time>. The timer started when you created it.</p>}<p className="meta">Opening the paste uses one view. Copying the link does not.</p></section>}
    <footer>Just text. A little less friction.</footer>
  </main>;
}
