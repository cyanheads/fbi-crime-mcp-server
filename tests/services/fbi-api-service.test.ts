/**
 * @fileoverview Tests for FbiApiService upstream error handling — classification and retry.
 * @module tests/services/fbi-api-service.test
 */

import { parseConfig } from '@cyanheads/mcp-ts-core/config';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { createInMemoryStorage, createMockContext } from '@cyanheads/mcp-ts-core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FbiApiService } from '@/services/fbi-api/fbi-api-service.js';

const serverConfig = {
  apiKey: 'TEST_KEY',
  baseUrlCde: 'https://api.usa.gov/crime/fbi/cde',
  requestTimeoutMs: 15_000,
};

describe('FbiApiService', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps malformed signing responses out of error causes that reach logs', async () => {
    vi.stubGlobal('fetch', async () => new Response('PRIVATE-SIGNATURE...'));
    const svc = new FbiApiService(parseConfig(), createInMemoryStorage(), serverConfig);
    const result = svc.getAnnualEditionUrl('file.csv', createMockContext(), 50_000);
    await expect(result).rejects.toMatchObject({ code: JsonRpcErrorCode.SerializationError });
    await expect(result).rejects.not.toHaveProperty('cause', expect.any(SyntaxError));
  });

  it('does not capture a failed signing response in server-side error data', async () => {
    vi.stubGlobal('fetch', async () => new Response('PRIVATE-SIGNATURE', { status: 403 }));
    const svc = new FbiApiService(parseConfig(), createInMemoryStorage(), serverConfig);
    const result = svc.getAnnualEditionUrl('file.csv', createMockContext(), 50_000);
    await expect(result).rejects.toMatchObject({ data: { status: 403 } });
    await expect(result).rejects.not.toHaveProperty(
      'cause.data.body',
      expect.stringContaining('PRIVATE-SIGNATURE'),
    );
  });

  it('classifies an upstream 500 as ServiceUnavailable and retries it', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(
      async () =>
        new Response('upstream failure', { status: 500, statusText: 'Internal Server Error' }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const svc = new FbiApiService(parseConfig(), createInMemoryStorage(), serverConfig);

    const outcome = svc.getLeokaYtd({ year: 2022 }, createMockContext()).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(await outcome).toMatchObject({
      code: JsonRpcErrorCode.ServiceUnavailable,
      data: { retryAttempts: 4 },
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
