import { handlers, head } from '../../../lib/http';
import { getStore } from '../../../lib/db';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  return handlers(getStore).page((await context.params).id);
}
export const HEAD = head;
