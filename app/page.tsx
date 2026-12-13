'use client';
import { useState, type FormEvent } from 'react';
export default function Home() {
  const [content, setContent] = useState('');
  const [ttl, setTtl] = useState('');
  const [views, setViews] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const bytes = new TextEncoder().encode(content).length;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setUrl(''); setCopied(false);
    try {
      const response = await fetch('/api/pastes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content, ...(ttl ? { ttl_seconds: Number(ttl) } : {}), ...(views ? { max_views: Number(views) } : {}) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not create your paste.');
      setUrl(result.url);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create your paste.'); }
    finally { setBusy(false); }
  }
  return <main>
    <header><a className="brand" href="/">P / Pastebin Lite</a><span className="tag">TEXT. LINK. SHARE.</span></header>
    <section className="intro"><p className="eyebrow">SMALL NOTES. SIMPLE SHARING.</p><h1>Paste it.<br /><span>Pass it on.</span></h1><p>A snippet, a thought, a few lines of code.<br />Give your text a link, and choose how long it stays.</p></section>
    <form onSubmit={submit}>
      <div className="label-row"><label htmlFor="content">Your text</label><span className={bytes > 100000 ? 'error' : 'meta'}>{bytes.toLocaleString()} / 100,000 bytes</span></div>
      <textarea id="content" value={content} onChange={e => setContent(e.target.value)} placeholder="Good things start with a few words…" required spellCheck={false} aria-describedby="privacy" />
      <div className="options"><div><label htmlFor="ttl">Expires after</label><select id="ttl" value={ttl} onChange={e => setTtl(e.target.value)}><option value="">No time limit</option><option value="60">1 minute</option><option value="3600">1 hour</option><option value="86400">1 day</option><option value="604800">7 days</option></select></div><div><label htmlFor="views">Maximum views <span className="meta">(optional)</span></label><input id="views" type="number" min="1" max="2147483647" step="1" placeholder="Unlimited" value={views} onChange={e => setViews(e.target.value)} /></div></div>
      <p className="meta" id="privacy">Anyone with the link can read it. Avoid passwords or sensitive information.</p>
      <button disabled={busy || bytes > 100000 || !content.trim()} type="submit">{busy ? 'Creating your link…' : 'Create shareable link'} <span aria-hidden="true">↗</span></button>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
    {url && <section className="success" aria-live="polite"><p className="eyebrow">READY TO PASS ON</p><h2>Your link is ready.</h2><label htmlFor="share">Shareable link</label><input id="share" readOnly value={url} onFocus={e => e.target.select()} /><div className="actions"><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setError('Copy unavailable. Select the link and copy it manually.'); } }}>{copied ? 'Copied!' : 'Copy link'}</button><a href={url}>Open paste ↗</a></div><p className="meta">Opening the paste uses one view. Copying the link does not.</p></section>}
    <footer>Just text. A little less friction.</footer>
  </main>;
}
