/**
 * @fileoverview Annual edition retrieval and the boundary with reported monthly counts.
 * @module tests/tools/get-annual-crime-estimates.tool.test
 */

import { parseConfig } from '@cyanheads/mcp-ts-core/config';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { createInMemoryStorage, runToolContract } from '@cyanheads/mcp-ts-core/testing';
import { writeXlsx } from 'hucre/xlsx';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fbiGetAnnualCrimeEstimates as annual } from '@/mcp-server/tools/definitions/get-annual-crime-estimates.tool.js';
import { fbiGetCrimeEstimates } from '@/mcp-server/tools/definitions/get-crime-estimates.tool.js';
import { parseAnnualEstimates } from '@/services/fbi-api/annual-estimates.js';
import { initFbiApiService } from '@/services/fbi-api/fbi-api-service.js';

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  initFbiApiService(parseConfig(), createInMemoryStorage(), {
    apiKey: 'TEST_KEY',
    baseUrlCde: 'https://cde.example.test',
    requestTimeoutMs: 15000,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('keeps reported violent crime counts at partial coverage on the monthly tool', async () => {
  fetchMock.mockResolvedValue(
    Response.json({
      offenses: {
        actuals: { 'California Offenses': { '01-2021': 123 } },
        rates: { 'California Offenses': { '01-2021': 21.98 } },
      },
      tooltips: { 'Percent of Population Coverage': { California: { '01-2021': 20.82 } } },
    }),
  );
  const result = await runToolContract(fbiGetCrimeEstimates, {
    scope: 'state',
    state_abbr: 'CA',
    from_year: 2021,
    to_year: 2021,
    to_month: 1,
    offense: 'violent-crime',
  });
  expect(result.structuredContent).toMatchObject({
    months: [{ actual_count: 123, population_coverage_percent: 20.82 }],
  });
  expect(result.content).toMatchObject([{ text: expect.stringContaining('| 21.98 | — | 123 |') }]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

const national = { scope: 'national' as const, from_year: 2015, to_year: 2026 };
const key = 'additional-datasets/srs/estimated_crimes_1979_2025.csv';
const location = 'https://cde-prd-data.s3.us-gov-east-1.amazonaws.com/data?signature=PRIVATE';
const sign = () => Response.json({ [key]: location });
const header =
  'year,state_abbr,state_name,population,violent_crime,homicide,rape_legacy,rape_revised,robbery,aggravated_assault,property_crime,burglary,larceny,motor_vehicle_theft,caveats';
const states =
  'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(
    ' ',
  );

function csvEdition() {
  const lines = [header];
  for (let year = 1979; year <= 2025; year++) {
    if (year < 2017 || year > 2020) lines.push(`${year},,,"5,100,000",203,1,,5,6,7,8,9,10,11,`);
    for (const code of states) {
      const nd = year === 2022 && code === 'ND';
      const id = nd ? 'NC,     North Dakota' : `${code},`;
      const violent = nd ? '" 2,226 "' : year === 2022 && code === 'NC' ? '"43,361"' : 4;
      lines.push(
        `${year},${id},"100,000",${violent},0,,${code === 'AK' ? '' : 5},6,7,8,9,10,11,${nd ? '"Limited data, see appendix."' : ''}`,
      );
    }
  }
  return `\ufeff${lines.join('\r\n')}`;
}

function text(result: Awaited<ReturnType<typeof runToolContract>>) {
  return result.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n');
}

it.each([
  ['scope_param_missing', { scope: 'state' as const, state_abbr: ' ' }],
  ['scope_param_incompatible', { state_abbr: 'CA' }],
  ['year_out_of_range', { to_year: 2027 }],
  ['invalid_date_range', { to_year: 2014 }],
] as const)('rejects %s before signing', async (reason, input) => {
  const result = await runToolContract(annual, { ...national, ...input });
  expect(result.structuredContent).toMatchObject({
    error: { data: { reason, recovery: { hint: expect.any(String) } } },
  });
  expect(fetchMock).not.toHaveBeenCalled();
});

it('limits inputs to annual national and state scopes from 1979', () => {
  for (const override of [{ scope: 'agency' }, { from_year: 1978 }, { state_abbr: 'C1' }]) {
    expect(annual.input.safeParse({ ...national, ...override }).success).toBe(false);
  }
});

it.each([
  { other: location },
  { [key]: '' },
  { [key]: 'broken' },
  { [key]: 'http://cde-prd-data.s3.us-gov-east-1.amazonaws.com/data' },
  { [key]: 'https://outside.example.test/data' },
])('rejects an invalid signing result without fallback', async (payload) => {
  fetchMock.mockResolvedValueOnce(Response.json(payload));
  const result = await runToolContract(annual, national);
  expect(result.structuredContent).toMatchObject({
    error: { code: JsonRpcErrorCode.SerializationError },
  });
  expect(JSON.stringify(result)).not.toContain('PRIVATE');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('stops at the oldest supported edition when none are available', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({}));
  const result = await runToolContract(annual, national);
  expect(result.structuredContent).toMatchObject({
    error: { code: JsonRpcErrorCode.ServiceUnavailable },
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it.each([302, 403])('keeps download HTTP %i separate from the key gateway', async (status) => {
  fetchMock
    .mockResolvedValueOnce(sign())
    .mockResolvedValueOnce(
      new Response(location, { status, statusText: 'PRIVATE', headers: { Location: location } }),
    );
  const result = await runToolContract(annual, national);
  expect(result.structuredContent).toMatchObject({ error: { data: { status } } });
  expect(JSON.stringify(result)).not.toMatch(/PRIVATE|FBI_API_KEY/);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('retains key guidance when signing fails', async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));
  const result = await runToolContract(annual, national);
  expect(text(result)).toContain('FBI_API_KEY');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('retries download failures under the source budget without leaking the signature', async () => {
  fetchMock
    .mockResolvedValueOnce(sign())
    .mockRejectedValueOnce(new TypeError(location))
    .mockResolvedValueOnce(new Response('<!DOCTYPE html><html>Unavailable</html>'))
    .mockImplementation(async () => new Response(location, { status: 503 }));
  const pending = runToolContract(annual, national);
  await vi.advanceTimersByTimeAsync(60000);
  const result = await pending;
  expect(result.structuredContent).toMatchObject({
    error: {
      data: {
        status: 503,
        retryable: true,
        retryAttempts: 4,
        recovery: { hint: expect.any(String) },
      },
    },
  });
  expect(text(result)).toContain('FBI Crime Data Explorer');
  expect(JSON.stringify(result)).not.toMatch(/PRIVATE|FBI_API_KEY/);
  expect(fetchMock).toHaveBeenCalledTimes(5);
});

it('cancels an in-flight download without retrying', async () => {
  const controller = new AbortController();
  const started = Promise.withResolvers<void>();
  fetchMock.mockResolvedValueOnce(sign()).mockImplementationOnce(
    (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
        started.resolve();
      }),
  );
  const pending = runToolContract(annual, national, { context: { signal: controller.signal } });
  await started.promise;
  controller.abort();
  const result = await pending;
  expect(text(result)).toMatch(/abort|cancel/i);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('decodes sparse XLSX cells and keeps unavailable counts distinct from zero', async () => {
  const body = await writeXlsx({
    sheets: [
      {
        name: 'Data',
        rows: [
          header.split(','),
          ...['', ...states].map((code) => [
            1979,
            code,
            null,
            100000,
            22,
            0,
            4,
            null,
            8,
            10,
            14,
            5,
            6,
            3,
            'Full note',
          ]),
        ],
      },
    ],
  });
  const parsed = await parseAnnualEstimates(body, 1979);
  expect(parsed.get(1979)?.get('DC')).toMatchObject({
    counts: { homicide: 0, rape_revised: null, robbery: 8 },
    caveats: 'Full note',
  });
});

it('rejects missing rows, duplicate state codes and malformed numbers', async () => {
  const valid = csvEdition();
  for (const bad of [
    valid.slice(0, valid.lastIndexOf('\r\n')),
    valid.replace('2022,NC,     North Dakota', '2022,NC,Other'),
    valid.replace('5,100,000', '51,00,000'),
  ]) {
    await expect(parseAnnualEstimates(new TextEncoder().encode(bad), 2025)).rejects.toMatchObject({
      code: JsonRpcErrorCode.SerializationError,
    });
  }
});

it('rechecks a malformed edition, steps back only on absence and caches a valid file across scopes', async () => {
  vi.setSystemTime(new Date('2028-01-01T00:00:00Z'));
  const modified = 'Fri, 14 Aug 2026 19:28:23 GMT';
  for (const body of ['bad header', csvEdition()]) {
    fetchMock
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(sign())
      .mockResolvedValueOnce(new Response(body, { headers: { 'Last-Modified': modified } }));
  }
  const failed = await runToolContract(annual, national);
  expect(failed.structuredContent).toMatchObject({
    error: { code: JsonRpcErrorCode.SerializationError },
  });
  const result = await runToolContract(annual, { ...national, state_abbr: '  ' });
  expect(result.structuredContent).toMatchObject({
    edition: '2025',
    file_last_modified: modified,
    notice: expect.stringMatching(/2025.*2016/),
    years: expect.arrayContaining([
      expect.objectContaining({
        year: 2015,
        source: 'published',
        violent_crime: { count: 203, rate_per_100k: 3.980392156862745 },
      }),
      expect.objectContaining({
        year: 2017,
        source: 'sum_of_states',
        population: 5100000,
        violent_crime: { count: 204, rate_per_100k: 4 },
        rape_revised: null,
      }),
    ]),
  });
  expect(text(result)).toContain('| 2017 | 5100000 | sum_of_states | 204 / 4 | 0 / 0 | — | — |');
  expect(text(result)).toContain('203 / 3.980392156862745');
  expect(text(result)).toContain('ends in 2025');
  expect(text(result)).toContain(modified);
  const state = { scope: 'state' as const, from_year: 2022, to_year: 2022 };
  const nd = await runToolContract(annual, { ...state, state_abbr: 'nd' });
  expect(nd.structuredContent).toMatchObject({
    state_abbr: 'ND',
    years: [{ violent_crime: { count: 2226 }, caveats: 'Limited data, see appendix.' }],
  });
  expect(text(nd)).toContain('Limited data, see appendix.');
  const nc = await runToolContract(annual, { ...state, state_abbr: 'NC' });
  expect(nc.structuredContent).toMatchObject({ years: [{ violent_crime: { count: 43361 } }] });
  expect(nc.structuredContent).not.toHaveProperty('notice');
  const dc = await runToolContract(annual, {
    ...state,
    state_abbr: 'DC',
    from_year: 2012,
    to_year: 2013,
  });
  expect(text(dc)).toContain('definition in 2013');
  for (const query of [
    { ...state, state_abbr: 'GU' },
    { ...national, from_year: 2026 },
  ]) {
    const empty = await runToolContract(annual, query);
    expect(empty.structuredContent).toMatchObject({
      error: { data: { reason: 'no_data', recovery: { hint: expect.any(String) } } },
    });
  }
  expect(fetchMock).toHaveBeenCalledTimes(8);
  expect(fetchMock.mock.calls[3]?.[1]).toMatchObject({ redirect: 'manual' });
  expect(String(fetchMock.mock.calls[3]?.[0])).toBe(location);
});
