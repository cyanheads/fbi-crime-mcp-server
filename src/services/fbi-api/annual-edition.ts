/**
 * @fileoverview Locate and cache the latest annual CDE edition. Only the signing request uses the API key.
 * @module services/fbi-api/annual-edition
 */
import type { Context } from '@cyanheads/mcp-ts-core';
import { serializationError, serviceUnavailable, timeout } from '@cyanheads/mcp-ts-core/errors';
import {
  BoundedCache,
  httpErrorFromResponse,
  type RetryAttempt,
} from '@cyanheads/mcp-ts-core/utils';
import { SOURCE_BUDGET_MS, withSourceRetry } from '@/services/source-retry.js';
import { FIRST_YEAR, parseAnnualEstimates } from './annual-estimates.js';
import { getFbiApiService } from './fbi-api-service.js';

const origin = 'https://cde-prd-data.s3.us-gov-east-1.amazonaws.com';
const editions = new BoundedCache<Awaited<ReturnType<typeof loadEdition>>>({
  name: 'fbi-annual-estimates',
  ttlMs: 4 * 60 * 60 * 1000,
  maxEntries: 1,
  maxBytes: 16 * 1024 * 1024,
});

/** Native fetch errors and response bodies may contain the signature. Discard them before retry logging. */
async function download(url: URL, timeoutMs: number, { signal, remainingMs }: RetryAttempt) {
  const timer = AbortSignal.timeout(Math.floor(Math.min(timeoutMs, remainingMs)));
  const requestSignal = AbortSignal.any([signal, timer]);
  let response: Response;
  let bytes: Uint8Array | undefined;
  try {
    response = await fetch(url, { signal: requestSignal, redirect: 'manual' });
    if (response.ok) bytes = new Uint8Array(await response.arrayBuffer());
    else await response.body?.cancel();
  } catch {
    signal.throwIfAborted();
    if (timer.aborted) throw timeout('The FBI annual estimates download timed out.');
    throw serviceUnavailable('The FBI annual estimates download failed.');
  }
  if (!bytes) {
    // Forward only the status and retry interval. S3 can echo its request in failure details.
    const safe = new Response(null, { status: response.status, headers: response.headers });
    throw await httpErrorFromResponse(safe, {
      service: 'FBI annual estimates download',
      captureBody: false,
    });
  }
  if (/^\s*<(!DOCTYPE\s+html|html[\s>])/i.test(new TextDecoder().decode(bytes.subarray(0, 512)))) {
    throw serviceUnavailable('The FBI annual estimates download returned HTML.');
  }
  const modified = response.headers.get('last-modified');
  return { bytes, modified };
}

async function loadEdition(latest: number, ctx: Context) {
  const service = getFbiApiService();
  const end = Date.now() + SOURCE_BUDGET_MS;
  const remaining = () => Math.max(1, end - Date.now());
  for (let year = latest; year >= 2025; year--) {
    ctx.signal.throwIfAborted();
    const key = `additional-datasets/srs/estimated_crimes_${FIRST_YEAR}_${year}.csv`;
    const signed = await service.getAnnualEditionUrl(key, ctx, remaining());
    if (signed === undefined) continue;
    const url = URL.parse(signed);
    if (url?.origin !== origin || url.protocol !== 'https:' || url.username || url.password) {
      throw serializationError('CDE returned an invalid annual estimates download location.');
    }
    const { bytes, modified } = await withSourceRetry(
      'FBI Crime Data Explorer',
      ctx,
      (attempt) => download(url, service.timeoutMs, attempt),
      remaining(),
    );
    ctx.signal.throwIfAborted();
    const years = await parseAnnualEstimates(bytes, year);
    ctx.signal.throwIfAborted();
    return { year, years, modified };
  }
  throw serviceUnavailable(
    'FBI Crime Data Explorer has no annual estimates edition available. Try again later.',
  );
}

/** Share a parsed edition across scopes, with independent cancellation for each waiting caller. */
export function getAnnualEdition(ctx: Context) {
  const latest = new Date().getUTCFullYear() - 1;
  return editions.getOrLoad(String(latest), (signal) => loadEdition(latest, { ...ctx, signal }), {
    signal: ctx.signal,
  });
}
