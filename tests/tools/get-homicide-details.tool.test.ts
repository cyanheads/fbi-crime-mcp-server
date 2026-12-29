/**
 * @fileoverview SHR captures through both CDE requests and the tool's two result surfaces.
 * @module tests/tools/get-homicide-details.tool.test
 */

import { readFileSync } from 'node:fs';
import { z } from '@cyanheads/mcp-ts-core';
import { parseConfig } from '@cyanheads/mcp-ts-core/config';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import {
  createFetchMock,
  createInMemoryStorage,
  runToolContract,
} from '@cyanheads/mcp-ts-core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fbiGetHomicideDetails as tool } from '@/mcp-server/tools/definitions/get-homicide-details.tool.js';
import { initFbiApiService } from '@/services/fbi-api/fbi-api-service.js';
import { FbiHomicideTotalsSchema } from '@/services/fbi-api/types.js';

const national = { scope: 'national', from_year: 2023, to_year: 2023 } as const;
const monthly = { ...national, include_monthly: true };
const origin = 'https://cde.example.test';
type Result = Awaited<ReturnType<typeof runToolContract>>;

let http: ReturnType<typeof createFetchMock>;
beforeEach(() => {
  http = createFetchMock();
  http.install();
  initFbiApiService(parseConfig(), createInMemoryStorage(), {
    apiKey: 'TEST_KEY',
    baseUrlCde: origin,
    requestTimeoutMs: 15000,
  });
});
afterEach(() => {
  http.restore();
  vi.useRealTimers();
});

function capture(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`../fixtures/cde/${name}.json`, import.meta.url), 'utf8'));
}

function serve(view: 'counts' | 'totals', payload: unknown) {
  http.route({
    match: (request) => new URL(request.url).searchParams.get('type') === view,
    respond: payload instanceof Response ? payload : Response.json(payload),
  });
}

function serveBoth(name: string) {
  serve('totals', capture(`shr-${name}`));
  serve('counts', capture(`counts-shr-${name}`));
}

function text(result: Result) {
  return result.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n');
}

function success(result: Result) {
  expect(result.isError).not.toBe(true);
  const output = tool.output.extend({ notice: z.string() }).parse(result.structuredContent);
  expect(output.notice).toContain('SHR supplies no reporting coverage');
  expect(output.notice).toContain('zeros cannot distinguish no homicides from missing reports');
  expect(text(result)).toContain(output.notice);
  return output;
}

const totals = FbiHomicideTotalsSchema.parse(capture('shr-national-2023'));

describe('SHR totals and monthly counts', () => {
  it.each([undefined, false])(
    'makes one totals call with include_monthly=%s and renders every category',
    async (include_monthly) => {
      serve('totals', capture('shr-national-2023'));
      const result = await runToolContract(tool, {
        ...national,
        ...(include_monthly === false && { include_monthly }),
      });
      expect(http.calls).toHaveLength(1);
      expect(new URL(http.calls[0]!.request.url).pathname).toBe('/shr/national');
      const data = success(result);
      expect(result.structuredContent).not.toHaveProperty('monthly');
      expect(data).toMatchObject({
        scope: 'national',
        from: '01-2023',
        to: '12-2023',
        data_last_updated: '12/15/2026',
        max_data_date: '12/2026',
      });
      expect(data.notice).toContain('Sum victim.sex');
      expect(data.notice).toContain('fbi_get_crime_estimates');
      const body = text(result);
      expect(body).toContain('01-2023 → 12-2023');
      expect(body).toContain('12/15/2026');
      expect(body).toContain('12/2026');
      expect(body).toContain('UCR refresh date');
      expect(body).toContain('Latest UCR month');
      expect(body).not.toContain('### Monthly');
      const tables = body.split('### ').slice(1);
      expect(tables).toHaveLength(11);
      for (const group of ['victim', 'offense', 'offender'] as const) {
        expect(data[group]).toEqual(totals[group]);
        for (const map of Object.values(totals[group])) {
          const table = tables.shift();
          for (const [label, value] of Object.entries(map)) {
            expect(table).toContain(`| ${label} | ${value?.toLocaleString('en-US')} |`);
          }
        }
      }
      expect(body).toContain('| Stepdaugther | 9 |');
      expect(
        [data.victim.sex, data.offense.relationship, data.offender.age, data.offender.sex].map(
          (map) => Object.values(map).reduce<number>((sum, n) => sum + Number(n), 0),
        ),
      ).toEqual([18827, 25529, 20745, 23555]);
    },
  );

  it('preserves the national SHR series without rates or population', async () => {
    serveBoth('national-2023');
    const result = await runToolContract(tool, monthly);
    expect(success(result).monthly?.map((row) => row.homicides)).toEqual([
      1641, 1342, 1526, 1540, 1659, 1689, 1826, 1611, 1563, 1580, 1410, 1440,
    ]);
    expect(text(result)).toContain('| 2023 | 07 | 1,826 |');
    expect(JSON.stringify(result)).not.toMatch(/rate_per|population|Rate\/100k|Population/);
  });

  it('keeps all 504 months of the captured 1985–2026 window on both surfaces', async () => {
    serveBoth('national-1985-2026');
    const result = await runToolContract(tool, { ...monthly, from_year: 1985, to_year: 2026 });
    const data = success(result);
    expect(data.monthly).toHaveLength(504);
    expect(data.monthly?.[0]).toEqual({ year: 1985, month: 1, homicides: 1449 });
    expect(data.monthly?.at(-1)).toEqual({ year: 2026, month: 12, homicides: 16 });
    expect(text(result).match(/^\| \d{4} \| \d{2} \|/gm)).toHaveLength(504);
    expect(text(result)).toContain('| 1985 | 01 | 1,449 |');
    expect(text(result)).toContain('| 2026 | 12 | 16 |');
  });

  it('normalizes agency identifiers and orders both years of a partial window', async () => {
    serveBoth('agency-txspd0000-2020-2021');
    const result = await runToolContract(tool, {
      scope: 'agency',
      ori: 'txspd0000',
      state_abbr: '',
      from_year: 2020,
      from_month: 11,
      to_year: 2021,
      to_month: 2,
      include_monthly: true,
    });
    expect(http.calls).toHaveLength(2);
    for (const { request } of http.calls) {
      const url = new URL(request.url);
      expect(url.pathname).toBe('/shr/agency/TXSPD0000');
      expect(url.searchParams.get('from')).toBe('11-2020');
      expect(url.searchParams.get('to')).toBe('02-2021');
    }
    expect(success(result).ori).toBe('TXSPD0000');
    expect(result.structuredContent).toHaveProperty('monthly', [
      { year: 2020, month: 11, homicides: 15 },
      { year: 2020, month: 12, homicides: 9 },
      { year: 2021, month: 1, homicides: 14 },
      { year: 2021, month: 2, homicides: 10 },
    ]);
    expect(text(result)).toContain('TXSPD0000');
    expect(text(result)).toContain(
      '| 2020 | 11 | 15 |\n| 2020 | 12 | 9 |\n| 2021 | 01 | 14 |\n| 2021 | 02 | 10 |',
    );
  });

  it('normalizes a state and preserves low and zero counts', async () => {
    serveBoth('state-fl-2019');
    const result = await runToolContract(tool, {
      scope: 'state',
      state_abbr: 'fl',
      from_year: 2019,
      to_year: 2019,
      include_monthly: true,
    });
    expect(http.calls.map((c) => new URL(c.request.url).pathname)).toEqual([
      '/shr/state/FL',
      '/shr/state/FL',
    ]);
    const data = success(result);
    expect(data.state_abbr).toBe('FL');
    expect(data.monthly?.map((row) => row.homicides)).toEqual([0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(text(result)).toContain('| 2019 | 02 | 0 |\n| 2019 | 03 | 1 |');
    expect(data.notice).not.toContain('unknown');
  });

  it('keeps a named series of nulls and draws no participation conclusion', async () => {
    serveBoth('agency-tx0950000-2023');
    const result = await runToolContract(tool, { ...monthly, scope: 'agency', ori: 'TX0950000' });
    const data = success(result);
    expect(data.notice).toContain('SHR identifies the entity');
    expect(data.notice).not.toMatch(/unknown|participat|did not report/);
    expect(data.monthly).toHaveLength(12);
    for (let month = 1; month <= 12; month++) {
      expect(data.monthly?.[month - 1]).toEqual({ year: 2023, month, homicides: null });
      expect(text(result)).toContain(`| 2023 | ${String(month).padStart(2, '0')} | — |`);
    }
  });

  for (const [scope, identifier, hint] of [
    ['state', { state_abbr: 'qx' }, 'state_abbr'],
    ['agency', { ori: 'zx9999999' }, 'fbi_search_agencies'],
  ] as const) {
    it.each([true, false])(
      `${scope} distinguishes an absent series from unchecked zero totals with include_monthly=%s`,
      async (include_monthly) => {
        serveBoth('agency-zx9999999-2019');
        const result = await runToolContract(tool, {
          scope,
          ...identifier,
          from_year: 2019,
          to_year: 2019,
          include_monthly,
        });
        const data = success(result);
        expect(data.notice).toContain(hint);
        expect(data.notice).toContain(
          include_monthly ? 'names no entity' : 'identifier may be unknown',
        );
        expect(data.monthly).toEqual(include_monthly ? [] : undefined);
        expect(text(result).includes('no monthly rows')).toBe(include_monthly);
        expect(http.calls).toHaveLength(include_monthly ? 2 : 1);
      },
    );
  }

  it.each([null, {}])(
    'a named but empty series (%s) still identifies the entity',
    async (series) => {
      serve('totals', capture('shr-agency-tx0950000-2023'));
      serve('counts', { actuals: { 'Agency Offenses': series } });
      const result = await runToolContract(tool, { ...monthly, scope: 'agency', ori: 'TX0950000' });
      const data = success(result);
      expect(data.monthly).toEqual([]);
      expect(data.notice).toContain('identifies the entity but supplies no months');
    },
  );

  it('allows 1985, preserving null and sparse groups without dates or identifier claims', async () => {
    serve('totals', {
      victim: { ...totals.victim, sex: { Unknown: null } },
      offense: { ...totals.offense, weapons: {} },
      offender: totals.offender,
    });
    serve('counts', { actuals: null });
    const result = await runToolContract(tool, { ...monthly, from_year: 1985, to_year: 1985 });
    const data = success(result);
    expect(data.victim.sex).toEqual({ Unknown: null });
    expect(data.offense.weapons).toEqual({});
    expect(data.notice).not.toMatch(/state_abbr|ORI/);
    expect(result.structuredContent).not.toHaveProperty('data_last_updated');
    expect(result.structuredContent).not.toHaveProperty('max_data_date');
    expect(text(result)).not.toMatch(/UCR refresh date|Latest UCR month/);
    expect(text(result)).toContain('| Unknown | — |');
    expect(text(result)).toContain('CDE returned no categories.');
  });
});

describe('SHR validation and request failures', () => {
  for (const [fields, reason, hint] of [
    [{ scope: 'agency' }, 'scope_param_missing', 'Provide state_abbr'],
    [{ scope: 'state' }, 'scope_param_missing', 'ori for agency'],
    [{ ori: 'TX0950000' }, 'scope_param_incompatible', 'Omit identifiers'],
    [
      { scope: 'agency', ori: 'TX0950000', state_abbr: 'TX' },
      'scope_param_incompatible',
      'only ori',
    ],
    [{ to_year: 9999 }, 'year_out_of_range', 'Use years from 1985'],
    [{ from_month: 12, to_month: 11 }, 'invalid_date_range', 'Set from_year'],
    [{ from_year: 2024 }, 'invalid_date_range', 'Set from_year'],
  ] as const) {
    it(`reports ${reason} on both surfaces for ${JSON.stringify(fields)}`, async () => {
      const result = await runToolContract(tool, { ...monthly, ...fields });
      expect(result.structuredContent).toMatchObject({
        error: {
          code: JsonRpcErrorCode.ValidationError,
          data: { reason, recovery: { hint: expect.stringContaining(hint) } },
        },
      });
      expect(text(result)).toContain(hint);
      expect(text(result)).toContain(reason);
      expect(http.calls).toHaveLength(0);
    });
  }
  for (const fields of [
    { from_year: 1984 },
    { to_year: 1984 },
    { from_month: 0 },
    { to_month: 13 },
    { scope: 'agency', ori: 'bad' },
    { scope: 'state', state_abbr: 'abc' },
  ] as const) {
    it(`rejects ${JSON.stringify(fields)} before either request`, async () => {
      const result = await runToolContract(tool, { ...monthly, ...fields });
      expect(result.structuredContent).toMatchObject({
        error: { code: JsonRpcErrorCode.InvalidParams },
      });
      expect(http.calls).toHaveLength(0);
    });
  }

  for (const [label, body] of [
    ['no actuals', {}],
    ['wrong series', { actuals: { 'City Arrests': { '01-2023': 1 } } }],
    ['ambiguous entity', { actuals: { 'A Offenses': {}, 'B Offenses': {} } }],
    ['invalid month', { actuals: { 'City Offenses': { '13-2023': 1 } } }],
    ['invalid value', { actuals: { 'City Offenses': { '01-2023': '1' } } }],
  ] as const) {
    it(`rejects malformed monthly data with ${label}`, async () => {
      serve('totals', totals);
      serve('counts', body);
      const result = await runToolContract(tool, monthly);
      expect(result.structuredContent).toMatchObject({
        error: { code: JsonRpcErrorCode.SerializationError },
      });
      expect(text(result)).toContain('Malformed FBI');
      expect(http.calls).toHaveLength(2);
    });
  }

  it('rejects missing or invalid category groups', async () => {
    serve('totals', { ...totals, offense: { ...totals.offense, circumstance: null } });
    const result = await runToolContract(tool, national);
    expect(result.structuredContent).toMatchObject({
      error: { code: JsonRpcErrorCode.SerializationError },
    });
    expect(text(result)).toContain('Malformed FBI');
    expect(http.calls).toHaveLength(1);
  });

  for (const [failed, other] of [
    ['counts', 'totals'],
    ['totals', 'counts'],
  ] as const) {
    it(`a refused ${failed} request cancels ${other} before retry without hiding recovery`, async () => {
      vi.useFakeTimers();
      serve(failed, new Response('upstream', { status: 400 }));
      serve(other, new Response('upstream', { status: 503 }));
      const pending = runToolContract(tool, monthly);
      await vi.advanceTimersByTimeAsync(60000);
      const result = await pending;
      expect(result.structuredContent).toMatchObject({
        error: {
          code: JsonRpcErrorCode.ServiceUnavailable,
          data: { status: 400, reason: 'upstream_request_rejected', retryable: false },
        },
      });
      expect(text(result)).toContain('Keep the validated arguments');
      expect(text(result)).not.toMatch(/abort|cancel/i);
      expect(http.calls).toHaveLength(2);
    });
    it(`exhausted ${failed} retries keep the source guidance`, async () => {
      vi.useFakeTimers();
      serve(failed, new Response('upstream', { status: 503 }));
      serve(other, capture(other === 'counts' ? 'counts-shr-national-2023' : 'shr-national-2023'));
      const pending = runToolContract(tool, monthly);
      await vi.advanceTimersByTimeAsync(60000);
      const result = await pending;
      expect(result.structuredContent).toMatchObject({
        error: {
          code: JsonRpcErrorCode.ServiceUnavailable,
          data: {
            status: 503,
            retryAttempts: 4,
            recovery: { hint: expect.stringContaining('repeat the same call') },
          },
        },
      });
      expect(text(result)).toContain('repeat the same call');
      expect(text(result)).toContain('FBI Crime Data Explorer');
      expect(http.calls).toHaveLength(5);
    });
  }

  it('caller cancellation reaches both pending requests', async () => {
    const controller = new AbortController();
    const signals: AbortSignal[] = [];
    const ready = Promise.withResolvers<void>();
    http.route({
      match: (request) => new URL(request.url).origin === origin,
      respond: (request) =>
        new Promise<Response>((_resolve, reject) => {
          request.signal.addEventListener('abort', () => reject(request.signal.reason), {
            once: true,
          });
          if (signals.push(request.signal) === 2) ready.resolve();
        }),
    });
    const pending = runToolContract(tool, monthly, { context: { signal: controller.signal } });
    await ready.promise;
    controller.abort(new DOMException('Caller cancelled', 'AbortError'));
    const result = await pending;
    expect(signals.map((signal) => signal.aborted)).toEqual([true, true]);
    expect(result.structuredContent).toMatchObject({
      error: { code: JsonRpcErrorCode.RequestCancelled },
    });
    expect(text(result)).toContain('was aborted');
    expect(http.calls).toHaveLength(2);
  });
});
