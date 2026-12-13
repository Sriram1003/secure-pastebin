export const MAX_CONTENT_BYTES = 100_000;
export const MAX_BODY_BYTES = 650_000;
export class InputError extends Error {}
export type PasteInput = { content: string; ttl_seconds?: number; max_views?: number };
export function validate(input: unknown): PasteInput {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new InputError('Expected a JSON object.');
  const data = input as Record<string, unknown>;
  if (Object.keys(data).some(k => !['content', 'ttl_seconds', 'max_views'].includes(k))) throw new InputError('Unknown field.');
  if (typeof data.content !== 'string' || !data.content.trim()) throw new InputError('Content must be non-empty text.');
  if (data.content.includes('\u0000') || /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(data.content)) throw new InputError('Content must be valid Unicode without null characters.');
  if (Buffer.byteLength(data.content, 'utf8') > MAX_CONTENT_BYTES) throw new InputError('Content must be at most 100,000 UTF-8 bytes.');
  for (const key of ['ttl_seconds', 'max_views'] as const) {
    const value = data[key];
    if (value !== undefined && (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 2_147_483_647)) throw new InputError(`${key} must be an integer between 1 and 2147483647.`);
  }
  return data as PasteInput;
}
export async function readInput(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new InputError('Use Content-Type: application/json.');
  const reader = request.body?.getReader();
  if (!reader) throw new InputError('JSON body is required.');
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) { await reader.cancel(); throw new InputError('Request body is too large.'); }
      chunks.push(value);
    }
    let data: unknown;
    try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))); }
    catch { throw new InputError('Invalid JSON body.'); }
    return validate(data);
  } finally { reader.releaseLock(); }
}
