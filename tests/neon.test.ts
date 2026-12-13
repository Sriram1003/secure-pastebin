import { afterAll, describe, expect, it } from 'vitest';
import { neon } from '@neondatabase/serverless';
import { createStore, type Query } from '../lib/store';

// Opt in only with a dedicated, migrated test database. Never uses DATABASE_URL.
const url = process.env.NEON_TEST_DATABASE_URL;
describe.skipIf(!url)('live Neon integration', () => {
  const sql = url ? neon(url) : null;
  const query: Query = async <T>(statement: string, values?: unknown[]) => await sql!.query(statement, values ?? []) as T[];
  const store = createStore(query);
  const ids: string[] = [];
  afterAll(async () => {
    for (const id of ids) await query('DELETE FROM pastes WHERE id=$1', [id]);
  });
  it('enforces one final view across 25 independent HTTP database requests', async () => {
    const p = await store.create({ content: 'integration fixture', max_views: 1 }); ids.push(p.id);
    const results = await Promise.all(Array.from({ length: 25 }, () => store.consume(p.id)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(results.find(Boolean)?.remaining_views).toBe(0);
  }, 30000);
  it('persists across store instances and expires by database clock', async () => {
    const p = await store.create({ content: 'integration fixture', ttl_seconds: 60 }); ids.push(p.id);
    expect((await createStore(query).consume(p.id))?.content).toBe('integration fixture');
    await query("UPDATE pastes SET expires_at=statement_timestamp()-interval '1 second' WHERE id=$1", [p.id]);
    expect(await store.consume(p.id)).toBeNull();
  }, 30000);
});
