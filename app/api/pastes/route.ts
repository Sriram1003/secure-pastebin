import { handlers } from '../../../lib/http';
import { getStore } from '../../../lib/db';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const POST = handlers(getStore).create;
