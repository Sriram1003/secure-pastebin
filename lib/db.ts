import { neon } from '@neondatabase/serverless';
import { createStore, type Query } from './store';
export function getStore() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Database is not configured');
  const sql = neon(url);
  const query: Query = async <T>(statement: string, values?: unknown[]) => await sql.query(statement, values ?? []) as T[];
  return createStore(query);
}
