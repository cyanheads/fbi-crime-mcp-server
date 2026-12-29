/**
 * @fileoverview Exercises fbi_get_nibrs_estimates through its BJS HTTP and MCP boundaries.
 * @module tests/tools/get-nibrs-estimates.tool.test
 */

import { z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { createFetchMock, runToolContract } from '@cyanheads/mcp-ts-core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fbiGetNibrsEstimates } from '@/mcp-server/tools/definitions/get-nibrs-estimates.tool.js';

const origin = 'https://api.ojp.gov';
const input = { dataset: 'victimization_rates' } as const;
const weightedRate = {
  indicator_name: 'Robbery',
  time_series_start_year: '2025',
  estimates_version: 'initial',
  estimate_type: 'rate',
  estimate_geographic_location: 'National',
  estimate_domain_1: 'Race-specific victimization rate',
  estimate_domain_2: 'Black',
  estimate: '109.020614755791',
  estimate_unweighted: '108.520613769752',
  estimate_standard_error: '2.01455282976485',
  estimate_lower_bound: '104.347016789722',
  estimate_upper_bound: '113.694212721859',
  suppression_flag_indicator: '0',
  estimate_type_detail_rate: 'Victim rate per 100,000 persons among persons Black',
  population_estimate: '56294405.2142426',
  pop_cov: '0.892223803619725',
};

type Result = Awaited<ReturnType<typeof runToolContract>>;

function expectParity(result: Result) {
  expect(result.isError).not.toBe(true);
  const [payload, ...trailers] = result.content;
  if (payload?.type !== 'text') throw new Error('Missing estimates text');
  const { notice, ...structured } = z
    .looseObject({ notice: z.string().optional() })
    .parse(result.structuredContent);
  const lines = payload.text.split('\n');
  expect(lines.shift()).toBe('```text');
  expect(lines.pop()).toBe('```');
  const page = fbiGetNibrsEstimates.output.parse(structured);
  expect(page).toEqual(structured);
  const { estimates, values, ...metadata } = page;
  for (const [key, value] of Object.entries(metadata)) {
    expect(lines.shift()).toBe(`${key}: ${JSON.stringify(value)}`);
  }
  expect(lines.shift()).toBe(`estimates: ${estimates.length}`);
  if (values) {
    expect(lines.shift()).toBe(`values: ${values.length}`);
    expect(lines.splice(0, values.length)).toEqual(values.map((v) => `- ${JSON.stringify(v)}`));
  }
  const shared = new Map<string, unknown>();
  while (lines[0]) {
    const line = lines.shift();
    if (!line) throw new Error('Missing shared field');
    const split = line.indexOf(': ');
    shared.set(line.slice(0, split), JSON.parse(line.slice(split + 2)));
  }
  if (lines.length) {
    expect(lines.shift()).toBe('');
    const keys = lines.shift()?.split('\t') ?? [];
    for (const key of keys) expect(shared.has(key)).toBe(false);
    expect(
      lines.map((line) => {
        const cells = line.split('\t');
        expect(cells).toHaveLength(keys.length);
        return {
          ...Object.fromEntries(shared),
          ...Object.fromEntries(cells.map((v, i) => [keys[i], JSON.parse(v)])),
        };
      }),
    ).toEqual(estimates);
  } else {
    for (const row of estimates) expect(Object.fromEntries(shared)).toEqual(row);
  }
  expect(trailers).toHaveLength(notice === undefined ? 0 : 1);
  if (notice !== undefined) {
    expect(trailers).toContainEqual(
      expect.objectContaining({ text: expect.stringContaining(notice) }),
    );
  }
  return page;
}

let http: ReturnType<typeof createFetchMock>;
beforeEach(() => {
  http = createFetchMock();
  http.install();
});
afterEach(() => {
  http.restore();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

function reply(body: unknown): void {
  http.route({ match: (r) => new URL(r.url).origin === origin, respond: Response.json(body) });
}

function requestUrl() {
  const [call] = http.calls;
  if (!call) throw new Error('Expected one BJS request');
  return new URL(call.request.url);
}

describe('fbi_get_nibrs_estimates', () => {
  it('preserves duplicate rows and the exact label of a mixed-basis page in one request', async () => {
    const label = 'A | **B**\n```\nC';
    reply([weightedRate, weightedRate, { ...weightedRate, estimate_type_detail_rate: label }]);
    const result = await runToolContract(fbiGetNibrsEstimates, { ...input, indicator: 'Robbery' });
    const page = expectParity(result);
    expect(page.estimates.map((row) => row.rate_basis)).toEqual([
      'Victim rate per 100,000 persons among persons Black',
      'Victim rate per 100,000 persons among persons Black',
      label,
    ]);
    expect(http.calls).toHaveLength(1);
    expect(result.content[0]).toMatchObject({
      text: expect.stringContaining('indicator: "Robbery"'),
    });
    expect(result.content[0]).toMatchObject({
      text: expect.stringContaining('\n\nrate_basis\n'),
    });
  });

  it('trims supplied labels and leaves ordinary estimate pages unchanged', async () => {
    reply([weightedRate]);
    const result = await runToolContract(fbiGetNibrsEstimates, {
      ...input,
      indicator: '  Robbery ',
      stratum: ' National ',
    });
    const page = expectParity(result);
    expect(Object.keys(page).sort()).toEqual(['dataset', 'estimates', 'limit', 'offset', 'source']);
    expect(page.estimates[0]).toMatchObject({ indicator: 'Robbery', stratum: 'National' });
    expect(Object.fromEntries(requestUrl().searchParams)).toMatchObject({
      indicator_name: 'Robbery',
      estimate_geographic_location: 'National',
      $order: ':id',
    });
  });

  it.each([
    ['violent_incidents', 'r32q-bdaw'],
    ['property_incidents', 'iv7i-eah6'],
    ['violent_offenses', 'x3sz-eb6y'],
    ['property_offenses', 'kj7p-vx4s'],
    ['victimization_counts', 'ms42-n765'],
    ['victimization_rates', 'uy37-xgmh'],
  ] as const)('queries %s at the unkeyed BJS route', async (dataset, id) => {
    vi.stubEnv('FBI_API_KEY', 'cde-only-credential');
    reply([]);
    const indicator = dataset === 'property_incidents' ? 'Burglary/B&E' : undefined;
    const result = await runToolContract(fbiGetNibrsEstimates, {
      dataset,
      ...(indicator && { indicator }),
    });
    expectParity(result);
    expect(result.structuredContent).toMatchObject({
      dataset,
      estimates: [],
      limit: 25,
      offset: 0,
    });
    const [call] = http.calls;
    if (!call) throw new Error('Expected one BJS request');
    const url = new URL(call.request.url);
    expect(url.pathname).toBe(`/bjsdataset/v1/${id}.json`);
    expect(url.searchParams.get('$limit')).toBe('26');
    expect(url.searchParams.get('$order')).toBe(':id');
    expect(url.searchParams.get('indicator_name')).toBe(indicator ?? null);
    expect(url.searchParams.has('api_key')).toBe(false);
    expect(call.request.headers.has('authorization')).toBe(false);
    expect(call.request.url).not.toContain('cde-only-credential');
  });

  it('sends exact named filters and preserves cross-listed rates and their units', async () => {
    reply([weightedRate]);
    const result = await runToolContract(fbiGetNibrsEstimates, {
      dataset: 'victimization_counts',
      indicator: 'Robbery',
      year: 2025,
      estimate_type: 'rate',
      domain: 'Race-specific victimization rate',
      domain_value: 'Black',
      stratum: 'National',
      limit: 2,
    });
    const page = expectParity(result);
    const params = requestUrl().searchParams;
    expect(Object.fromEntries(params)).toMatchObject({
      indicator_name: 'Robbery',
      time_series_start_year: '2025',
      estimate_type: 'rate',
      estimate_domain_1: 'Race-specific victimization rate',
      estimate_domain_2: 'Black',
      estimate_geographic_location: 'National',
      $limit: '3',
    });
    expect(params.has('$where')).toBe(false);
    expect(page.estimates).toEqual([
      {
        indicator: 'Robbery',
        year: 2025,
        revision: 'initial',
        estimate_type: 'rate',
        stratum: 'National',
        domain: 'Race-specific victimization rate',
        domain_value: 'Black',
        estimate: 109.020614755791,
        unweighted_estimate: 108.520613769752,
        standard_error: 2.01455282976485,
        lower_bound: 104.347016789722,
        upper_bound: 113.694212721859,
        suppressed: false,
        rate_basis: 'Victim rate per 100,000 persons among persons Black',
        percentage_basis: null,
        population_estimate: 56294405.2142426,
        population_coverage_ratio: 0.892223803619725,
      },
    ]);
  });

  it('keeps omitted values, suppressed values, a genuine zero, and published percentages distinct', async () => {
    const row = {
      indicator_name: 'Aggravated Assault',
      time_series_start_year: '2025',
      estimate_type: 'count',
      estimate_geographic_location: 'Race:Black National',
      estimate_domain_1: 'Victimization count',
    };
    reply([
      { ...row, suppression_flag_indicator: '1' },
      { ...row, estimate: '0', suppression_flag_indicator: '0', population_estimate: '-9' },
      { ...row, estimate: '-9' },
      {
        ...row,
        estimate_type: 'percentage',
        estimate: '101.25',
        estimate_lower_bound: '-9',
        estimate_type_detail_percentage: 'Victim Level subset to weapon involved yes',
      },
    ]);
    const result = await runToolContract(fbiGetNibrsEstimates, input);
    expectParity(result);
    expect(result.structuredContent).toMatchObject({
      estimates: [
        {
          suppressed: true,
          estimate: null,
          standard_error: null,
          lower_bound: null,
          upper_bound: null,
        },
        {
          suppressed: false,
          estimate: 0,
          standard_error: null,
          population_estimate: null,
          stratum: 'Race:Black National',
        },
        { suppressed: null, estimate: null, revision: null, domain_value: null },
        {
          estimate: 101.25,
          lower_bound: -9,
          percentage_basis: 'Victim Level subset to weapon involved yes',
          rate_basis: null,
        },
      ],
    });
  });

  it('hands off lookahead exactly once across pages and omits continuation at and past the end', async () => {
    const rows = Array.from({ length: 5 }, (_, i) => ({ ...weightedRate, estimate: i }));
    http.route({
      match: (r) => new URL(r.url).origin === origin,
      respond: (r) => {
        const query = new URL(r.url).searchParams;
        const offset = Number(query.get('$offset'));
        return Response.json(rows.slice(offset, offset + Number(query.get('$limit'))));
      },
    });
    for (const [offset, expected, next] of [
      [0, [0, 1], 2],
      [2, [2, 3], 4],
      [4, [4], undefined],
      [6, [], undefined],
    ] as const) {
      const result = await runToolContract(fbiGetNibrsEstimates, { ...input, limit: 2, offset });
      const page = expectParity(result);
      expect(page.estimates).toEqual(
        expected.map((estimate) => expect.objectContaining({ estimate })),
      );
      if (next === undefined) expect(result.structuredContent).not.toHaveProperty('next_offset');
      else expect(page.next_offset).toBe(next);
    }
    const exact = await runToolContract(fbiGetNibrsEstimates, { ...input, limit: 2, offset: 3 });
    expectParity(exact);
    expect(exact.structuredContent).not.toHaveProperty('next_offset');
  });

  it('clamps the limit and preserves both the applied limit and continuation', async () => {
    reply(Array.from({ length: 201 }, () => weightedRate));
    const result = await runToolContract(fbiGetNibrsEstimates, { ...input, limit: 300 });
    const page = expectParity(result);
    expect(result.structuredContent).toMatchObject({
      limit: 200,
      next_offset: 200,
      notice: 'Requested limit 300 was reduced to 200.',
    });
    expect(page.estimates).toHaveLength(200);
    expect(
      http.calls.map(({ request }) => new URL(request.url).searchParams.get('$limit')),
    ).toEqual(['201']);
  });

  it('rejects an unknown dataset selector', () => {
    expect(fbiGetNibrsEstimates.input.safeParse({ dataset: 'wrong' }).success).toBe(false);
  });

  it.each(['', '  ', '\t\n'])(
    'omits blank label and type filters %j before HTTP',
    async (blank) => {
      reply([weightedRate]);
      const result = await runToolContract(fbiGetNibrsEstimates, {
        ...input,
        indicator: blank,
        domain: blank,
        domain_value: blank,
        stratum: blank,
        estimate_type: blank,
        year: 2025,
      });
      expect(expectParity(result).estimates[0]).toMatchObject({ indicator: 'Robbery' });
      const params = requestUrl().searchParams;
      expect([...params.keys()].sort()).toEqual([
        '$limit',
        '$offset',
        '$order',
        '$select',
        'time_series_start_year',
      ]);
      expect(params.get('time_series_start_year')).toBe('2025');
    },
  );

  it('retains integer-to-string repair for numeric domain values', async () => {
    reply([]);
    expectParity(await runToolContract(fbiGetNibrsEstimates, { ...input, domain_value: 12 }));
    expect(requestUrl().searchParams.get('estimate_domain_2')).toBe('12');
  });

  it.each([{ limit: 0 }, { offset: -1 }, { year: 25 }, { domain: {} }, { estimate_type: 'other' }])(
    'rejects invalid input before HTTP (%j)',
    async (invalid) => {
      const result = await runToolContract(fbiGetNibrsEstimates, { ...input, ...invalid });
      expect(result.structuredContent).toMatchObject({
        error: { code: JsonRpcErrorCode.InvalidParams },
      });
      expect(result.isError).toBe(true);
      expect(http.calls).toHaveLength(0);
    },
  );
});

describe('BJS filter discovery', () => {
  it.each([
    ['violent_incidents', 'r32q-bdaw', 'indicator', 'indicator_name', 'Robbery', 'Robbery'],
    [
      'property_incidents',
      'iv7i-eah6',
      'indicator',
      'indicator_name',
      'Burglary/B&E',
      'Burglary/B&E',
    ],
    [
      'violent_offenses',
      'x3sz-eb6y',
      'domain',
      'estimate_domain_1',
      'Weapon involved',
      'Weapon involved',
    ],
    [
      'property_offenses',
      'kj7p-vx4s',
      'domain_value',
      'estimate_domain_2',
      '1 offender',
      '1 offender',
    ],
    [
      'victimization_counts',
      'ms42-n765',
      'stratum',
      'estimate_geographic_location',
      'National',
      'National',
    ],
    ['victimization_rates', 'uy37-xgmh', 'year', 'time_series_start_year', '2025', 2025],
  ] as const)(
    'queries %s (%s) for distinct %s in one ordered projection',
    async (dataset, id, field, column, cell, value) => {
      reply([{ [column]: cell }]);
      const result = await runToolContract(fbiGetNibrsEstimates, { dataset, list_values: field });
      expect(expectParity(result)).toEqual({
        source: 'BJS NIBRS National Estimates',
        dataset,
        limit: 25,
        offset: 0,
        estimates: [],
        list_values: field,
        values: [value],
      });
      expect(result.structuredContent).not.toHaveProperty('notice');
      expect(http.calls).toHaveLength(1);
      const url = requestUrl();
      expect(url.pathname).toBe(`/bjsdataset/v1/${id}.json`);
      expect(Object.fromEntries(url.searchParams)).toEqual({
        $select: `distinct ${column}`,
        $order: column,
        $limit: '26',
        $offset: '0',
        ...(field === 'domain_value' && { $where: 'estimate_domain_2 IS NOT NULL' }),
      });
    },
  );

  it('combines every exact filter, including the selected field, before paging', async () => {
    reply([{ estimate_domain_2: 'Black' }]);
    const result = await runToolContract(fbiGetNibrsEstimates, {
      ...input,
      list_values: 'domain_value',
      year: 2025,
      indicator: ' Robbery ',
      estimate_type: 'rate',
      domain: 'Race-specific victimization rate',
      domain_value: 'Black',
      stratum: 'National',
    });
    expect(expectParity(result).values).toEqual(['Black']);
    expect(Object.fromEntries(requestUrl().searchParams)).toMatchObject({
      time_series_start_year: '2025',
      indicator_name: 'Robbery',
      estimate_type: 'rate',
      estimate_domain_1: 'Race-specific victimization rate',
      estimate_domain_2: 'Black',
      estimate_geographic_location: 'National',
      $where: 'estimate_domain_2 IS NOT NULL',
    });
  });

  it('keeps different strata distinct and strips blank form fields in both modes', async () => {
    http.route({
      match: () => true,
      respond: (r) => {
        const params = new URL(r.url).searchParams;
        return Response.json(
          params.get('$select') === 'distinct estimate_geographic_location'
            ? [{ estimate_geographic_location: 'Race:Non-Hispanic Black National' }]
            : [weightedRate],
        );
      },
    });
    const filters = {
      ...input,
      year: 2025,
      indicator: 'Robbery',
      domain: ' ',
      domain_value: '',
      estimate_type: '',
      stratum: '\t',
    };
    const found = expectParity(
      await runToolContract(fbiGetNibrsEstimates, { ...filters, list_values: 'stratum' }),
    );
    expect(found.values).toEqual(['Race:Non-Hispanic Black National']);
    const ordinary = expectParity(
      await runToolContract(fbiGetNibrsEstimates, { ...filters, list_values: '  ' }),
    );
    expect(ordinary).not.toHaveProperty('values');
    expect(ordinary.estimates[0]?.indicator).toBe('Robbery');
    for (const { request } of http.calls) {
      const params = new URL(request.url).searchParams;
      expect([...params.keys()].sort()).toEqual([
        '$limit',
        '$offset',
        '$order',
        '$select',
        'indicator_name',
        'time_series_start_year',
      ]);
      expect(params.get('time_series_start_year')).toBe('2025');
    }
  });

  it.each([
    ['Race:Black National', ['2022'], [2022]],
    ['Race:Non-Hispanic Black National', ['2023', '2024', 2025], [2023, 2024, 2025]],
    ['Unknown', [], []],
  ] as const)('lists years for the exact stratum %s', async (stratum, years, expected) => {
    reply(years.map((time_series_start_year) => ({ time_series_start_year })));
    const result = await runToolContract(fbiGetNibrsEstimates, {
      ...input,
      list_values: 'year',
      stratum,
    });
    expect(expectParity(result).values).toEqual(expected);
    expect(requestUrl().searchParams.get('estimate_geographic_location')).toBe(stratum);
    if (!expected.length)
      expect(result.structuredContent).toMatchObject({ notice: expect.stringContaining('year') });
  });

  it('pages projected labels with lookahead, including an exact last page and past the end', async () => {
    const labels = Array.from({ length: 402 }, (_, n) => ({
      estimate_geographic_location: `Group ${n}`,
    }));
    http.route({
      match: () => true,
      respond: (r) => {
        const params = new URL(r.url).searchParams;
        const start = Number(params.get('$offset'));
        return Response.json(labels.slice(start, start + Number(params.get('$limit'))));
      },
    });
    for (const [offset, limit, length, next] of [
      [0, 300, 200, 200],
      [200, 200, 200, 400],
      [400, 2, 2, undefined],
      [402, 300, 0, undefined],
    ] as const) {
      const result = await runToolContract(fbiGetNibrsEstimates, {
        ...input,
        list_values: 'stratum',
        limit,
        offset,
      });
      const page = expectParity(result);
      expect(page.values).toHaveLength(length);
      if (length) expect(page.values?.[0]).toBe(`Group ${offset}`);
      expect(page.next_offset).toBe(next);
      if (limit > 200)
        expect(result.structuredContent).toMatchObject({
          limit: 200,
          notice: expect.stringContaining('reduced to 200'),
        });
      if (!length)
        expect(result.structuredContent).toMatchObject({
          notice: expect.stringContaining('stratum'),
        });
    }
  });

  it.each(['estimate_type', ':id', 'year,estimate', '__proto__', 'constructor'])(
    'rejects unknown list_values %j before HTTP',
    async (list_values) => {
      const result = await runToolContract(fbiGetNibrsEstimates, { ...input, list_values });
      expect(result.structuredContent).toMatchObject({
        error: { code: JsonRpcErrorCode.InvalidParams },
      });
      expect(http.calls).toHaveLength(0);
    },
  );

  it.each([
    ['year', {}],
    ['year', { time_series_start_year: '2' }],
    ['year', { time_series_start_year: 999 }],
    ['year', { time_series_start_year: 10000 }],
    ['year', { time_series_start_year: 'unknown' }],
    ['year', { time_series_start_year: 2022.5 }],
    ['indicator', { indicator_name: 42 }],
    ['indicator', { indicator_name: ' Robbery' }],
    ['domain', { estimate_domain_1: '  ' }],
    ['stratum', { estimate_geographic_location: 'National\t' }],
    ['domain_value', { estimate_domain_2: '' }],
    ['domain_value', { estimate_domain_2: null }],
    ['domain_value', {}],
    ['stratum', { indicator_name: 'Robbery' }],
  ] as const)(
    'reports a malformed %s response instead of an empty result (%j)',
    async (list_values, row) => {
      reply([row]);
      const result = await runToolContract(fbiGetNibrsEstimates, { ...input, list_values });
      expect(result.structuredContent).toMatchObject({
        error: {
          code: JsonRpcErrorCode.SerializationError,
          data: { reason: 'bjs_invalid_response', retryable: false },
        },
      });
      expect(result.content[0]).toMatchObject({
        text: expect.stringContaining('BJS National Estimates API'),
      });
      expect(http.calls).toHaveLength(1);
    },
  );
});

describe('BJS discovery boundaries', () => {
  it('preserves reusable years at both input bounds', async () => {
    reply([{ time_series_start_year: '1000' }, { time_series_start_year: 9999 }]);
    const result = await runToolContract(fbiGetNibrsEstimates, { ...input, list_values: 'year' });
    expect(expectParity(result).values).toEqual([1000, 9999]);
  });

  it.each([
    ['year', [{ time_series_start_year: '2025' }, { time_series_start_year: 2025 }]],
    ['domain', [{ estimate_domain_1: 'Weapons' }, { estimate_domain_1: 'Weapons' }]],
  ] as const)('rejects a duplicate %s in the lookahead row', async (list_values, rows) => {
    reply(rows);
    const result = await runToolContract(fbiGetNibrsEstimates, { ...input, list_values, limit: 1 });
    expect(result.structuredContent).toMatchObject({
      error: {
        code: JsonRpcErrorCode.SerializationError,
        data: { reason: 'bjs_invalid_response', retryable: false },
      },
    });
    expect(result.content[0]).toMatchObject({
      text: expect.stringContaining('BJS National Estimates API'),
    });
    expect(http.calls).toHaveLength(1);
  });

  it('preserves a refused discovery query without inventing an empty page', async () => {
    http.route({ match: () => true, respond: new Response('Forbidden', { status: 403 }) });
    const result = await runToolContract(fbiGetNibrsEstimates, {
      ...input,
      list_values: 'year',
      stratum: 'National',
    });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: {
        code: JsonRpcErrorCode.Forbidden,
        data: {
          status: 403,
          reason: 'bjs_discovery_refused',
          retryable: false,
          recovery: { hint: expect.stringContaining('omit list_values') },
        },
      },
    });
    expect(result.structuredContent).not.toHaveProperty('values');
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining('403') });
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining('omit list_values') });
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining('unknown') });
    expect(http.calls).toHaveLength(1);
  });
});

describe('BJS label matching', () => {
  it.each([
    [{}, 'on the first page'],
    [{ list_values: 'indicator', indicator: ' ' }, 'on the first page'],
    [{ estimate_type: 'rate' }, 'Try dropping a filter'],
    [{ indicator: 'Robbery' }, 'Try dropping a filter'],
    [{ domain: 'Unknown', list_values: 'year' }, 'Try dropping a filter'],
    [{ stratum: 'National' }, 'Try dropping a filter'],
    [{ domain_value: 'Black' }, 'Try dropping a filter'],
    [{ year: 1900 }, 'Try dropping a filter'],
    [{ offset: 50 }, 'Restart at offset 0'],
  ] as const)('only suggests dropping a supplied filter for %j', async (filters, hint) => {
    http.route({ match: () => true, respond: () => Response.json([]) });
    const result = await runToolContract(fbiGetNibrsEstimates, { ...input, ...filters });
    expectParity(result);
    const { notice } = z.object({ notice: z.string() }).parse(result.structuredContent);
    expect(notice).toContain(hint);
    if (!('year' in filters)) expect(notice).not.toContain('dropping the year');
    if (hint === 'on the first page') expect(notice).not.toMatch(/filters|dropping/);
  });

  it.each([
    ['robbery', ['Robbery', 'ROBBERY'], 'indicator label is ambiguous'],
    ['Theft', ['Robbery'], 'indicator label is unknown'],
    ['Robbery', ['ROBBERY', 'Robbery'], 'no estimates for these filters'],
  ] as const)(
    'does not broaden %s or replay a partial match',
    async (indicator, names, expected) => {
      http.route({
        match: () => true,
        respond: (request) => {
          const column = new URL(request.url).searchParams.get('$order');
          if (column === 'indicator_name')
            return Response.json(names.map((indicator_name) => ({ indicator_name })));
          if (column === 'estimate_geographic_location')
            return Response.json([{ estimate_geographic_location: 'National' }]);
          return Response.json([]);
        },
      });
      const result = await runToolContract(fbiGetNibrsEstimates, {
        ...input,
        indicator,
        stratum: indicator === 'Robbery' ? 'National' : 'national',
      });
      expect(expectParity(result).estimates).toEqual([]);
      expect(result.structuredContent).toMatchObject({ notice: expect.stringContaining(expected) });
      if (indicator !== 'Robbery')
        expect(result.structuredContent).toMatchObject({
          notice: expect.stringContaining('list_values="indicator"'),
        });
      expect(http.calls).toHaveLength(3);
    },
  );

  it.each([403, 200])(
    'keeps the initial empty page when a lookup fails with HTTP %i',
    async (status) => {
      vi.useFakeTimers();
      http.route({
        match: () => true,
        respond: (request) =>
          new URL(request.url).searchParams.has('indicator_name')
            ? Response.json([])
            : new Response('<html>Unavailable</html>', { status }),
      });
      const pending = runToolContract(fbiGetNibrsEstimates, {
        ...input,
        indicator: 'robbery',
        offset: 7,
      });
      await vi.advanceTimersByTimeAsync(60_000);
      const result = await pending;
      expect(expectParity(result).estimates).toEqual([]);
      expect(result.structuredContent).toMatchObject({
        notice: expect.stringMatching(/incomplete.*offset 0/),
      });
      expect(http.calls).toHaveLength(status === 403 ? 2 : 5);
    },
  );

  it('shares the original deadline with the lookup and replay', async () => {
    vi.useFakeTimers();
    const start = Date.now();
    http.route({
      match: () => true,
      respond: (request) => {
        if (new URL(request.url).searchParams.has('indicator_name')) {
          vi.setSystemTime(start + 12_000);
          return Response.json([]);
        }
        vi.setSystemTime(start + 50_000);
        return Response.json([{ indicator_name: 'Robbery' }]);
      },
    });
    const result = await runToolContract(fbiGetNibrsEstimates, { ...input, indicator: 'robbery' });
    expect(result.structuredContent).toMatchObject({
      error: { code: JsonRpcErrorCode.Timeout, data: { reason: 'retry_deadline_exceeded' } },
    });
    expect(http.calls).toHaveLength(2);
  });

  it('propagates cancellation during discovery without a replay', async () => {
    const controller = new AbortController();
    http.route({
      match: () => true,
      respond: (request) => {
        if (!new URL(request.url).searchParams.has('indicator_name')) controller.abort();
        return Response.json([]);
      },
    });
    const result = await runToolContract(
      fbiGetNibrsEstimates,
      { ...input, indicator: 'robbery' },
      { context: { signal: controller.signal } },
    );
    expect(result.structuredContent).toMatchObject({
      error: { code: JsonRpcErrorCode.RequestCancelled },
    });
    expect(result.content[0]).toMatchObject({
      text: expect.stringContaining('operation was aborted'),
    });
    expect(http.calls).toHaveLength(2);
  });

  it('retains a discovery refusal on the corrected request', async () => {
    http.route({
      match: () => true,
      respond: (request) => {
        const name = new URL(request.url).searchParams.get('indicator_name');
        if (!name) return Response.json([{ indicator_name: 'Robbery' }]);
        return name === 'Robbery' ? new Response('Forbidden', { status: 403 }) : Response.json([]);
      },
    });
    const result = await runToolContract(fbiGetNibrsEstimates, {
      ...input,
      indicator: 'robbery',
      list_values: 'year',
    });
    expect(result.structuredContent).toMatchObject({
      error: { data: { reason: 'bjs_discovery_refused' } },
    });
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining('omit list_values') });
    expect(http.calls).toHaveLength(3);
  });

  it('reports empty projections without inferring that no estimates exist', async () => {
    reply([]);
    const result = await runToolContract(fbiGetNibrsEstimates, {
      ...input,
      indicator: ' ',
      year: 2025,
      list_values: 'domain_value',
    });
    expect(expectParity(result).values).toEqual([]);
    expect(result.structuredContent).toMatchObject({
      notice: expect.stringContaining('no domain_value values for these filters'),
    });
    expect(http.calls).toHaveLength(1);
  });

  it('checks every named field independently and replays once at the same offset', async () => {
    http.route({
      match: () => true,
      respond: (request) => {
        const params = new URL(request.url).searchParams;
        if (params.get('$order') === ':id') {
          return Response.json(
            params.get('indicator_name') === 'Robbery' ? [weightedRate, weightedRate] : [],
          );
        }
        const column = params.get('$order');
        return Response.json(
          column
            ? [{ [column]: Object.entries(weightedRate).find(([key]) => key === column)?.[1] }]
            : [],
        );
      },
    });
    const result = await runToolContract(fbiGetNibrsEstimates, {
      ...input,
      indicator: 'robBerY',
      domain: 'race-specific    victimization rate',
      domain_value: 'BLACK',
      stratum: 'national',
      year: 2025,
      estimate_type: 'rate',
      offset: 1,
      limit: 1,
    });
    expect(expectParity(result)).toMatchObject({
      offset: 1,
      next_offset: 2,
      estimates: [{ indicator: 'Robbery' }],
    });
    expect(http.calls).toHaveLength(6);
    const requests = http.calls.map(({ request }) =>
      Object.fromEntries(new URL(request.url).searchParams),
    );
    for (const lookup of requests.slice(1, -1)) {
      expect(Object.keys(lookup).every((k) => k.startsWith('$'))).toBe(true);
      expect(lookup).toMatchObject({ $offset: '0', $limit: '201' });
    }
    expect(requests.at(-1)).toMatchObject({
      indicator_name: 'Robbery',
      estimate_domain_1: 'Race-specific victimization rate',
      estimate_domain_2: 'Black',
      estimate_geographic_location: 'National',
      time_series_start_year: '2025',
      estimate_type: 'rate',
      $offset: '1',
      $limit: '2',
    });
    expect(result.structuredContent).toMatchObject({ notice: expect.stringContaining('Robbery') });
  });

  it('walks past two pages to correct a filter on the projected column', async () => {
    const rows = Array.from({ length: 400 }, (_, n) => ({ indicator_name: `A${n}` }));
    rows.push({ indicator_name: 'Robbery' });
    http.route({
      match: () => true,
      respond: (request) => {
        const params = new URL(request.url).searchParams;
        const start = Number(params.get('$offset'));
        const name = params.get('indicator_name');
        return Response.json(
          name
            ? rows.filter((r) => r.indicator_name === name)
            : rows.slice(start, start + Number(params.get('$limit'))),
        );
      },
    });
    const result = await runToolContract(fbiGetNibrsEstimates, {
      ...input,
      indicator: 'robbery',
      list_values: 'indicator',
      limit: 201,
    });
    expect(expectParity(result).values).toEqual(['Robbery']);
    expect(result.structuredContent).toMatchObject({
      notice: expect.stringMatching(/reduced.*Robbery/),
    });
    expect(http.calls).toHaveLength(5);
  });
});

describe('BJS HTTP failures', () => {
  it.each([
    new Response('no JSON document'),
    Response.json([{ ...weightedRate, estimate: 'unknown numeric value' }]),
    Response.json({ unexpected: [] }),
  ])('returns the declared malformed-response recovery without a retry', async (response) => {
    http.route({ match: () => true, respond: response });
    const result = await runToolContract(fbiGetNibrsEstimates, input);
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: {
        code: JsonRpcErrorCode.SerializationError,
        data: {
          reason: 'bjs_invalid_response',
          retryable: false,
          recovery: { hint: expect.stringContaining('BJS National Estimates API') },
        },
      },
    });
    expect(result.content[0]).toEqual(
      expect.objectContaining({ text: expect.stringContaining('BJS National Estimates API') }),
    );
    expect(http.calls).toHaveLength(1);
  });

  it('reports a forbidden upstream request without returning a spurious empty page', async () => {
    http.route({ match: () => true, respond: new Response('Blocked', { status: 403 }) });
    const result = await runToolContract(fbiGetNibrsEstimates, input);
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: { code: JsonRpcErrorCode.Forbidden, data: { status: 403 } },
    });
    expect(http.calls).toHaveLength(1);
    expect(JSON.stringify(result)).not.toContain('omit list_values');
  });

  it('retries transient HTML and succeeds when a later response contains estimates', async () => {
    vi.useFakeTimers();
    let attempts = 0;
    http.route({
      match: () => true,
      respond: () =>
        ++attempts < 3
          ? new Response('<!doctype html><html>Temporarily unavailable</html>')
          : Response.json([weightedRate]),
    });
    const pending = runToolContract(fbiGetNibrsEstimates, input);
    await vi.advanceTimersByTimeAsync(60_000);
    const result = await pending;
    expect(expectParity(result).estimates).toHaveLength(1);
    expect(http.calls).toHaveLength(3);
  });

  it('surfaces the declared recovery on both surfaces after HTML exhausts retries', async () => {
    vi.useFakeTimers();
    http.route({
      match: () => true,
      respond: () => new Response('<html>Temporarily unavailable</html>'),
    });
    const pending = runToolContract(fbiGetNibrsEstimates, input);
    await vi.advanceTimersByTimeAsync(60_000);
    const result = await pending;
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: {
        code: JsonRpcErrorCode.ServiceUnavailable,
        data: {
          reason: 'bjs_html_response',
          retryable: true,
          recovery: { hint: expect.stringContaining('after the upstream service recovers') },
        },
      },
    });
    expect(result.content[0]).toEqual(
      expect.objectContaining({
        text: expect.stringContaining('after the upstream service recovers'),
      }),
    );
    expect(http.calls).toHaveLength(4);
  });
});
