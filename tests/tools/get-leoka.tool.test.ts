/**
 * @fileoverview Tests for fbi_get_leoka tool.
 * @module tests/tools/get-leoka.tool.test
 */

import { z } from '@cyanheads/mcp-ts-core';
import { createMockContext, runToolContract } from '@cyanheads/mcp-ts-core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fbiGetLeoka } from '@/mcp-server/tools/definitions/get-leoka.tool.js';

const mockGetLeokaMonthly = vi.fn();
const mockGetLeokaYtd = vi.fn();

vi.mock('@/services/fbi-api/fbi-api-service.js', () => ({
  getFbiApiService: () => ({
    getLeokaMonthly: mockGetLeokaMonthly,
    getLeokaYtd: mockGetLeokaYtd,
  }),
}));

/** Minimal FbiLeokaChartData with totals present (handler requires incidents_victim_officer_totals_ytd). */
const mockChartData = {
  incidents_victim_officer_totals_ytd: {
    total_officers: 58,
    total_incidents: 56,
    total_officers_dod: 37,
    total_officers_doi: 21,
    total_incidents_dod: 35,
    total_incidents_doi: 21,
  },
  weapons: { Handguns: 25, Rifles: 8 },
  officer_activity: { 'Patrolling (Alone)': 20, 'Ambush (No Warning)': 5 },
  officer_death_by_year: {
    Felonious: { '2022': 61, '2021': 73 },
    Accidental: { '2022': 57, '2021': 53 },
  },
  officer_death_by_geographic_region: {
    Felonious: { South: 31, West: 12, Midwest: 11, Northeast: 6 },
    Accidental: { South: 30, West: 11, Midwest: 6, Northeast: 6 },
  },
  lighting_conditions: { Daylight: 30, Dark: 20 },
};

describe('fbiGetLeoka', () => {
  beforeEach(() => {
    mockGetLeokaMonthly.mockReset();
    mockGetLeokaYtd.mockReset();
  });

  it('returns ytd LEOKA data', async () => {
    mockGetLeokaYtd.mockResolvedValue(mockChartData);
    const ctx = createMockContext({ errors: fbiGetLeoka.errors });
    const input = fbiGetLeoka.input.parse({ period: 'ytd', year: 2022 });
    const result = await fbiGetLeoka.handler(input, ctx);
    expect(result.period).toBe('ytd');
    expect(result.year).toBe(2022);
    expect(result.totals.total_officers).toBe(58);
    expect(result.totals.total_officers_dod).toBe(37);
    expect(result.totals.total_officers_doi).toBe(21);
    expect(result.totals.total_incidents_dod).toBe(35);
    expect(result.totals.total_incidents_doi).toBe(21);
    expect(result.weapons).toEqual({ Handguns: 25, Rifles: 8 });
    expect(result.deaths_by_year).toBeDefined();
    expect(result.deaths_by_region).toBeDefined();
    expect(result.lighting_conditions).toBeDefined();
  });

  it('returns monthly LEOKA data', async () => {
    mockGetLeokaMonthly.mockResolvedValue(mockChartData);
    const ctx = createMockContext({ errors: fbiGetLeoka.errors });
    const input = fbiGetLeoka.input.parse({ period: 'monthly', year: 2022, month: 6 });
    const result = await fbiGetLeoka.handler(input, ctx);
    expect(result.period).toBe('monthly');
    expect(result.year).toBe(2022);
    expect(result.month).toBe(6);
  });

  it.each(['ytd', 'monthly'] as const)(
    'preserves the %s breakdown counts and explains the chart groups',
    async (period) => {
      const mock = period === 'ytd' ? mockGetLeokaYtd : mockGetLeokaMonthly;
      mock.mockResolvedValue({
        ...mockChartData,
        weapons: { Handguns: 64, Vehicle: 2 },
        offender_demographic: { offender_sex: { Male: 64, Female: 2 }, offender_status: null },
        officer_demographic: { officer_sex: { Male: 60, Female: 0 } },
      });
      const result = await runToolContract(fbiGetLeoka, {
        year: 2023,
        period,
        ...(period === 'monthly' && { month: 6 }),
      });
      expect(result.structuredContent).toMatchObject({
        weapons: { Handguns: 64, Vehicle: 2 },
        offender_demographic: { offender_sex: { Male: 64, Female: 2 }, offender_status: null },
        officer_demographic: { officer_sex: { Male: 60, Female: 0 } },
      });
      const body = result.content
        .map((block) => (block.type === 'text' ? block.text : ''))
        .join('\n');
      expect(body).toContain('| offender_sex | Male | 64 |');
      expect(body).toContain('| offender_status | — | Unavailable |');
      expect(body).toContain('| officer_sex | Female | 0 |');
      expect(body).toContain('Weapons used by offenders in felonious killings');
      expect(body).toContain(
        'Activity, incident type, assignment, lighting, and weather describe accidental deaths.',
      );
      const fields = fbiGetLeoka.output.shape;
      expect(fields.weapons.description).toContain(
        'Weapons used by offenders in felonious killings',
      );
      expect(fields.officer_activity.description).toContain('accidental deaths');
      expect(fields.offender_demographic.description).toContain('offenders in felonious killings');
      expect(fields.officer_demographic.description).toContain('feloniously killed officers');
    },
  );

  it('throws month_required when period is monthly but month is missing', async () => {
    const ctx = createMockContext({ errors: fbiGetLeoka.errors });
    const input = fbiGetLeoka.input.parse({ period: 'monthly', year: 2022 });
    await expect(fbiGetLeoka.handler(input, ctx)).rejects.toMatchObject({
      data: { reason: 'month_required' },
    });
  });

  it('throws no_data when ytd returns chart data without totals', async () => {
    mockGetLeokaYtd.mockResolvedValue({});
    const ctx = createMockContext({ errors: fbiGetLeoka.errors });
    const input = fbiGetLeoka.input.parse({ period: 'ytd', year: 2024 });
    await expect(fbiGetLeoka.handler(input, ctx)).rejects.toMatchObject({
      data: { reason: 'no_data' },
    });
  });

  it('throws no_data when monthly returns chart data without totals', async () => {
    mockGetLeokaMonthly.mockResolvedValue({ weapons: { Handguns: 3 } });
    const ctx = createMockContext({ errors: fbiGetLeoka.errors });
    const input = fbiGetLeoka.input.parse({ period: 'monthly', year: 2022, month: 1 });
    await expect(fbiGetLeoka.handler(input, ctx)).rejects.toMatchObject({
      data: { reason: 'no_data' },
    });
  });

  it('formats ytd output with period, year, and fatality table', () => {
    const output = fbiGetLeoka.output.parse({
      period: 'ytd',
      year: 2022,
      totals: {
        total_officers: 58,
        total_officers_dod: 37,
        total_officers_doi: 21,
        total_incidents: 56,
        total_incidents_dod: 35,
        total_incidents_doi: 21,
      },
    });
    const blocks = fbiGetLeoka.format!(output);
    const text = (blocks[0] as { text: string }).text;
    expect(text).toContain('Year-to-Date');
    expect(text).toContain('ytd');
    expect(text).toContain('2022');
    expect(text).toContain('58');
    expect(text).toContain('37');
    expect(text).toContain('35');
  });

  it('formats monthly output with weapons table', () => {
    const output = fbiGetLeoka.output.parse({
      period: 'monthly',
      year: 2022,
      month: 6,
      totals: { total_officers: 5 },
      weapons: { Handguns: 3, Rifles: 1 },
    });
    const blocks = fbiGetLeoka.format!(output);
    const text = (blocks[0] as { text: string }).text;
    expect(text).toContain('Monthly');
    expect(text).toContain('2022-06');
    expect(text).toContain('Handguns');
    expect(text).toContain('3');
  });

  it('names the period once in the heading', () => {
    const ytd = fbiGetLeoka.output.parse({ period: 'ytd', year: 2024, totals: {} });
    const monthly = fbiGetLeoka.output.parse({
      period: 'monthly',
      year: 2025,
      month: 6,
      totals: {},
    });
    const heading = (output: typeof ytd) =>
      (fbiGetLeoka.format!(output)[0] as { text: string }).text.split('\n')[0];
    expect(heading(ytd)).toBe('## FBI LEOKA — Year-to-Date (2024)');
    expect(heading(monthly)).toBe('## FBI LEOKA — Monthly (2025-06)');
  });

  it('describes which officer_death_by_month and deaths_by_year entries are present', () => {
    const shape = fbiGetLeoka.output.shape;
    expect(shape.officer_death_by_month.description).toMatch(/requested month/);
    expect(shape.officer_death_by_month.description).not.toMatch(/without filtering/);
    expect(shape.deaths_by_year.description).toMatch(/year-to-date/);
    expect(shape.deaths_by_year.description).toMatch(/after the requested/);
  });

  it('advertises the 2020 floor without a fixed ceiling', () => {
    const year = z.toJSONSchema(fbiGetLeoka.input).properties?.year as {
      minimum?: number;
      maximum?: number;
    };
    expect(year.minimum).toBe(2020);
    // Only the integer type's own bound remains; the ceiling is checked per call.
    expect(year.maximum ?? Number.POSITIVE_INFINITY).toBeGreaterThan(9999);
  });

  it('checks the ceiling against the current UTC year on every call', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      mockGetLeokaYtd.mockResolvedValue(mockChartData);
      const ctx = createMockContext({ errors: fbiGetLeoka.errors });
      const input = fbiGetLeoka.input.parse({ period: 'ytd', year: 2031 });
      vi.setSystemTime(new Date('2030-06-01T00:00:00Z'));
      await expect(fbiGetLeoka.handler(input, ctx)).rejects.toMatchObject({
        data: { reason: 'year_out_of_range' },
      });
      expect(mockGetLeokaYtd).not.toHaveBeenCalled();
      vi.setSystemTime(new Date('2031-01-01T00:00:00Z'));
      await expect(fbiGetLeoka.handler(input, ctx)).resolves.toMatchObject({ year: 2031 });
    } finally {
      vi.useRealTimers();
    }
  });

  it('formats lighting conditions when present', () => {
    const output = fbiGetLeoka.output.parse({
      period: 'ytd',
      year: 2022,
      totals: { total_officers: 10 },
      lighting_conditions: { Daylight: 6, Dark: 4 },
    });
    const blocks = fbiGetLeoka.format!(output);
    const text = (blocks[0] as { text: string }).text;
    expect(text).toContain('Lighting');
    expect(text).toContain('Daylight');
  });

  it('parses and renders nested deaths_by_region from the live API shape', async () => {
    // Regression: the live /cde/leoka/ytd API returns officer_death_by_geographic_region
    // nested by killing type ({ Felonious: { South: 31, ... }, Accidental: { ... } }), not
    // a flat { South: 25, ... }. A flat output schema rejected it with SerializationError on
    // every call, and a flat renderer would emit [object Object] / NaN. Drive the full path:
    // handler → output.parse() (the framework's validation gate) → format().
    mockGetLeokaYtd.mockResolvedValue(mockChartData);
    const ctx = createMockContext({ errors: fbiGetLeoka.errors });
    const input = fbiGetLeoka.input.parse({ period: 'ytd', year: 2022 });
    const result = await fbiGetLeoka.handler(input, ctx);

    // The output schema must accept the nested region shape (this is what crashed in prod).
    const parsed = fbiGetLeoka.output.parse(result);
    expect(parsed.deaths_by_region).toEqual({
      Felonious: { South: 31, West: 12, Midwest: 11, Northeast: 6 },
      Accidental: { South: 30, West: 11, Midwest: 6, Northeast: 6 },
    });

    // The renderer must surface real per-region counts, never [object Object] or NaN.
    const text = (fbiGetLeoka.format!(parsed)[0] as { text: string }).text;
    expect(text).toContain('Deaths by Geographic Region');
    expect(text).toContain('| South | 31 | 30 |');
    expect(text).toContain('| West | 12 | 11 |');
    const regionRows = text.split('### Deaths by Geographic Region')[1]?.split('\n### ')[0];
    expect(regionRows?.match(/^\| (South|West|Midwest|Northeast) \|/gm)).toEqual([
      '| South |',
      '| West |',
      '| Midwest |',
      '| Northeast |',
    ]);
    expect(text).not.toContain('[object Object]');
    expect(text).not.toContain('NaN');
  });

  it('formats sparse output without crashing', () => {
    const output = fbiGetLeoka.output.parse({
      period: 'ytd',
      year: 2021,
      totals: {},
    });
    const blocks = fbiGetLeoka.format!(output);
    const text = (blocks[0] as { text: string }).text;
    expect(text).toContain('2021');
    expect(text).toContain('Year-to-Date');
  });

  it('orders existing category tables by descending count', () => {
    const output = fbiGetLeoka.output.parse({
      period: 'ytd',
      year: 2023,
      totals: {},
      weapons: { Low: 1, High: 4 },
      officer_activity: { Low: 1, High: 4 },
      lighting_conditions: { Low: 1, High: 4 },
    });
    const text = (fbiGetLeoka.format!(output)[0] as { text: string }).text;
    for (const heading of [
      'Weapons Used',
      'Officer Activity at Time of Incident',
      'Lighting Conditions',
    ]) {
      const section = text.split(`### ${heading}`)[1]?.split('\n### ')[0];
      expect(section?.match(/^\| (Low|High) \|/gm)).toEqual(['| High |', '| Low |']);
    }
  });
});
