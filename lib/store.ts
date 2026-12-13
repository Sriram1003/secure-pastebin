import { randomBytes } from 'node:crypto';
import type { PasteInput } from './validation';
export type Row = { id: string; content: string; expires_at: string | Date | null; remaining_views: number | null; read_at?: string | Date };
export type Query = <T>(sql: string, values?: unknown[]) => Promise<T[]>;
export const CONSUME_SQL = `UPDATE pastes
 SET remaining_views = CASE WHEN remaining_views IS NULL THEN NULL ELSE remaining_views - 1 END
 WHERE id = $1 AND (expires_at IS NULL OR expires_at > statement_timestamp())
 AND (remaining_views IS NULL OR remaining_views > 0)
 RETURNING id, content, expires_at, remaining_views, statement_timestamp() AS read_at`;
export function createStore(query: Query) {
  return {
    async create(input: PasteInput) {
      const id = randomBytes(16).toString('base64url');
      const rows = await query<Row>(`INSERT INTO pastes (id, content, expires_at, remaining_views)
        VALUES ($1, $2, CASE WHEN $3::integer IS NULL THEN NULL ELSE statement_timestamp() + $3::integer * interval '1 second' END, $4)
        RETURNING id, content, expires_at, remaining_views`, [id, input.content, input.ttl_seconds ?? null, input.max_views ?? null]);
      return rows[0];
    },
    async consume(id: string) {
      if (!/^[A-Za-z0-9_-]{22}$/.test(id)) return null;
      return (await query<Row>(CONSUME_SQL, [id]))[0] ?? null;
    },
    async available(id: string) {
      if (!/^[A-Za-z0-9_-]{22}$/.test(id)) return false;
      const rows = await query<{ id: string }>(`SELECT id FROM pastes
        WHERE id = $1 AND (expires_at IS NULL OR expires_at > statement_timestamp())
        AND (remaining_views IS NULL OR remaining_views > 0)`, [id]);
      return rows.length > 0;
    },
    async healthy() { await query('SELECT id FROM pastes LIMIT 0'); }
  };
}
export type Store = ReturnType<typeof createStore>;
