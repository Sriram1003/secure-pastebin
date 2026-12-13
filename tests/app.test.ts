import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { createStore, type Query } from '../lib/store';
import { handlers, head } from '../lib/http';
import { validate, MAX_BODY_BYTES } from '../lib/validation';
import { toTtlSeconds } from '../lib/duration';

const db = new PGlite();
const query: Query = async <T>(sql: string, values?: unknown[]) => (await db.query<T>(sql, values)).rows;
const store = createStore(query);
const api = handlers(() => store);
const request = (data: unknown) => new Request('http://localhost:3000/api/pastes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
beforeAll(async () => { await db.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8')); }, 30000);
beforeEach(async () => { await db.exec('DELETE FROM pastes'); });
afterAll(async () => { await db.close(); });

describe('input validation', () => {
  it('converts manually entered durations and rejects invalid limits', () => {
    expect(toTtlSeconds('', 60)).toBeUndefined();
    expect(toTtlSeconds('1', 60)).toBe(60);
    expect(toTtlSeconds('2', 3600)).toBe(7200);
    expect(toTtlSeconds('3', 86400)).toBe(259200);
    expect(() => toTtlSeconds('1.5', 60)).toThrow();
    expect(() => toTtlSeconds('0', 60)).toThrow();
    expect(() => toTtlSeconds('25000', 86400)).toThrow();
  });
  it.each([null, [], {}, { content: '' }, { content: ' \n' }, { content: 1 }, { content: 'x', extra: true }, { content: '\u0000' }, { content: '\ud800' }, { content: 'x', ttl_seconds: 0 }, { content: 'x', max_views: -1 }, { content: 'x', max_views: 1.5 }, { content: 'x', max_views: '2' }, { content: 'x', ttl_seconds: null }, { content: 'x', ttl_seconds: 2147483648 }])('rejects invalid input %j', value => {
    expect(() => validate(value)).toThrow();
  });
  it('preserves whitespace and valid Unicode', () => { expect(validate({ content: '  hello 🙂\n' }).content).toBe('  hello 🙂\n'); });
  it('enforces UTF-8 byte size', () => {
    expect(validate({ content: 'x'.repeat(100000) }).content).toHaveLength(100000);
    expect(() => validate({ content: '🙂'.repeat(25001) })).toThrow();
  });
  it('rejects malformed JSON', async () => {
    const response = await api.create(new Request('http://localhost/api/pastes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' }));
    expect(response.status).toBe(400);
  });
  it('rejects wrong content type', async () => {
    expect((await api.create(new Request('http://localhost/api/pastes', { method: 'POST', body: '{}' }))).status).toBe(400);
  });
  it('bounds body size without trusting Content-Length', async () => {
    const response = await api.create(request({ content: 'x'.repeat(MAX_BODY_BYTES) }));
    expect(response.status).toBe(400);
  });
});
describe('database and HTTP behavior', () => {
  it('creates a share URL and preserves text', async () => {
    const response = await api.create(request({ content: '  hello\nworld 🙂' }));
    expect(response.status).toBe(201);
    const { id, url, expires_at } = await response.json();
    expect(id).toMatch(/^[\w-]{22}$/);
    expect(url).toBe(`http://localhost:3000/p/${id}`);
    expect(expires_at).toBeNull();
    expect(await (await api.read(id)).json()).toEqual({ content: '  hello\nworld 🙂', remaining_views: null, expires_at: null, remaining_ms: null });
  });
  it('returns 404 for unknown and malformed identifiers', async () => {
    for (const id of ['missing', 'a'.repeat(22), "' OR 1=1 --"]) expect((await api.read(id)).status).toBe(404);
  });
  it('allows exactly N views and returns zero on the last view', async () => {
    const p = await store.create({ content: 'hello', max_views: 2 });
    expect((await (await api.read(p.id)).json()).remaining_views).toBe(1);
    expect((await (await api.read(p.id)).json()).remaining_views).toBe(0);
    expect((await api.read(p.id)).status).toBe(404);
  });
  it('does not let link previews consume the only view', async () => {
    const p = await store.create({ content: 'hello', max_views: 1 });
    for (let i = 0; i < 3; i++) expect((await api.page(p.id)).status).toBe(200);
    expect((await db.query<{ remaining_views: number }>('SELECT remaining_views FROM pastes WHERE id=$1', [p.id])).rows[0].remaining_views).toBe(1);
    expect((await api.read(p.id)).status).toBe(200);
    expect((await api.page(p.id)).status).toBe(404);
  });
  it('permits only one of 25 competing final-view calls (embedded DB serializes statements)', async () => {
    const p = await store.create({ content: 'one', max_views: 1 });
    const responses = await Promise.all(Array.from({ length: 25 }, () => api.read(p.id)));
    expect(responses.filter(r => r.status === 200)).toHaveLength(1);
    expect(responses.filter(r => r.status === 404)).toHaveLength(24);
    expect((await db.query<{ remaining_views: number }>('SELECT remaining_views FROM pastes WHERE id=$1', [p.id])).rows[0].remaining_views).toBe(0);
  });
  it('uses database timestamps for TTL creation', async () => {
    const p = await store.create({ content: 'hello', ttl_seconds: 60 });
    const result = await db.query<{ seconds: string }>('SELECT EXTRACT(EPOCH FROM (expires_at-created_at))::text AS seconds FROM pastes WHERE id=$1', [p.id]);
    expect(Number(result.rows[0].seconds)).toBe(60);
    expect((await api.read(p.id)).status).toBe(200);
    const response = await api.create(request({ content: 'timed', ttl_seconds: 60 }));
    expect(new Date((await response.json()).expires_at).getTime()).toBeGreaterThan(Date.now());
  });
  it('expires without consuming another view', async () => {
    const p = await store.create({ content: 'hello', ttl_seconds: 60, max_views: 2 });
    await db.query("UPDATE pastes SET expires_at=statement_timestamp()-interval '1 second' WHERE id=$1", [p.id]);
    expect((await api.read(p.id)).status).toBe(404);
    expect((await api.page(p.id)).status).toBe(404);
    expect((await db.query<{ remaining_views: number }>('SELECT remaining_views FROM pastes WHERE id=$1', [p.id])).rows[0].remaining_views).toBe(2);
  });
  it('includes a timed browser expiry for an open paste', async () => {
    const limited = await store.create({ content: 'short lived', ttl_seconds: 60 });
    const html = await (await api.page(limited.id)).text();
    expect(html).toContain('src="/paste-view.js"');
    expect(html).toContain(`data-paste-id="${limited.id}"`);
    expect(html).toContain('id="paste-content"');
    expect(html).not.toContain('short lived');
    const unlimited = await store.create({ content: 'no deadline' });
    expect(await (await api.page(unlimited.id)).text()).toContain('src="/paste-view.js"');
  });
  it('removes already-open content when its deadline arrives', async () => {
    const script = await readFile(new URL('../public/paste-view.js', import.meta.url), 'utf8');
    let elapsed = 0;
    let removed = false;
    let noteRemoved = false;
    let scheduled: (() => void) | undefined;
    const status = { textContent: 'Loading', append: () => {} };
    const content = { textContent: '', hidden: true };
    const note = { hidden: true };
    const heading = { textContent: 'Shared text' };
    const root = { dataset: { pasteId: 'a'.repeat(22) } };
    const document = {
      title: 'Shared text',
      hidden: false,
      getElementById: (id: string) => ({ 'paste-view': root, 'paste-status': status, 'paste-content': content, 'visit-note': note })[id as 'paste-view' | 'paste-status' | 'paste-content' | 'visit-note'],
      querySelector: () => heading,
      createElement: () => ({ dateTime: '', textContent: '' }),
      addEventListener: () => {}
    };
    const window = { clearTimeout: () => {}, setTimeout: (callback: () => void) => { scheduled = callback; return 1; }, addEventListener: () => {} };
    class SkewedDate extends Date { static now() { return 99999999; } }
    runInNewContext(script, { document, window, Date: SkewedDate, performance: { now: () => elapsed }, fetch: async () => ({ ok: true, status: 200, json: async () => ({ content: '<script>unsafe</script>', remaining_views: 0, expires_at: new Date(99999999 + 2000).toISOString(), remaining_ms: 2000 }) }), encodeURIComponent });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(content.textContent).toBe('<script>unsafe</script>');
    expect(content.hidden).toBe(false);
    expect(scheduled).toBeDefined();
    elapsed = 2000;
    scheduled?.();
    expect(content.textContent).toBe('');
    expect(content.hidden).toBe(true);
    expect(note.hidden).toBe(true);
    expect(heading.textContent).toBe('Paste unavailable');
    expect(status.textContent).toBe('This paste has expired.');
  });
  it('treats the exact expiry boundary as unavailable', async () => {
    const p = await store.create({ content: 'hello' });
    await db.query('UPDATE pastes SET expires_at=statement_timestamp() WHERE id=$1', [p.id]);
    expect(await store.consume(p.id)).toBeNull();
  });
  it('keeps untrusted text out of server HTML and enforces a restrictive policy', async () => {
    const p = await store.create({ content: '</pre><script>alert(1)</script><img src=x onerror=alert(1)> & "hello"' });
    const response = await api.page(p.id);
    const html = await response.text();
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('alert(1)');
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect((await (await api.read(p.id)).json()).content).toContain('<script>alert(1)</script>');
  });
  it('stores SQL-looking text as data', async () => {
    const content = "'); DROP TABLE pastes; --";
    const p = await store.create({ content });
    expect((await store.consume(p.id))?.content).toBe(content);
    await expect(store.healthy()).resolves.toBeUndefined();
  });
  it('does not consume on HEAD', async () => {
    const p = await store.create({ content: 'one', max_views: 1 });
    expect(head().status).toBe(405);
    expect((await api.read(p.id)).status).toBe(200);
  });
  it('disables caching for successes and errors', async () => {
    const p = await store.create({ content: 'hello' });
    for (const response of [await api.read(p.id), await api.read('missing'), await api.page(p.id), await api.page('missing')]) expect(response.headers.get('Cache-Control')).toContain('no-store');
  });
  it('reports database readiness', async () => { expect(await (await api.health()).json()).toEqual({ ok: true }); });
  it('does not leak storage errors', async () => {
    const broken = handlers(() => { throw new Error('secret connection string'); });
    for (const response of [await broken.create(request({ content: 'hi' })), await broken.read('a'.repeat(22)), await broken.page('a'.repeat(22)), await broken.health()]) {
      expect(response.status).toBe(503);
      expect(await response.text()).not.toContain('secret');
    }
  });
});
