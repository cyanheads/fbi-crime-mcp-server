/**
 * @fileoverview Queries the Bureau of Justice Statistics' current NIBRS National Estimates tables.
 * @module services/bjs/bjs-service
 */

import { type Context, z } from '@cyanheads/mcp-ts-core';
import { serializationError, serviceUnavailable } from '@cyanheads/mcp-ts-core/errors';
import { fetchWithTimeout, withRetry } from '@cyanheads/mcp-ts-core/utils';

const resources = {
  violent_incidents: 'r32q-bdaw',
  property_incidents: 'iv7i-eah6',
  violent_offenses: 'x3sz-eb6y',
  property_offenses: 'kj7p-vx4s',
  victimization_counts: 'ms42-n765',
  victimization_rates: 'uy37-xgmh',
} as const;

/** Current BJS tables, including the counts-and-percentages victimization table. */
export const bjsDataset = z.enum(Object.keys(resources) as (keyof typeof resources)[]);

/** Estimate types are independent of the table name. */
export const bjsEstimateType = z.enum(['count', 'percentage', 'rate']);

const numericCell = z.union([
  z.number(),
  z
    .string()
    .regex(/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i)
    .transform(Number)
    .pipe(z.number()),
]);

const rowSchema = z.object({
  indicator_name: z.string(),
  time_series_start_year: numericCell.pipe(z.int()),
  estimates_version: z.string().nullish(),
  estimate_type: bjsEstimateType,
  estimate_geographic_location: z.string(),
  estimate_domain_1: z.string(),
  estimate_domain_2: z.string().nullish(),
  estimate: numericCell.nullish(),
  estimate_unweighted: numericCell.nullish(),
  estimate_standard_error: numericCell.nullish(),
  estimate_lower_bound: numericCell.nullish(),
  estimate_upper_bound: numericCell.nullish(),
  suppression_flag_indicator: z
    .union([z.literal('0'), z.literal('1'), z.literal(0), z.literal(1)])
    .nullish(),
  estimate_type_detail_rate: z.string().nullish(),
  estimate_type_detail_percentage: z.string().nullish(),
  population_estimate: numericCell.nullish(),
  pop_cov: numericCell.nullish(),
});

const responseSchema = z.array(rowSchema);
const select = Object.keys(rowSchema.shape).join(',');

type EstimateQuery = {
  dataset: z.infer<typeof bjsDataset>;
  indicator?: string | undefined;
  year?: number | undefined;
  estimate_type?: z.infer<typeof bjsEstimateType> | undefined;
  domain?: string | undefined;
  domain_value?: string | undefined;
  stratum?: string | undefined;
  limit: number;
  offset: number;
};

function unavailableCell(value: number | null | undefined): number | null {
  return value === -9 ? null : (value ?? null);
}

function normalizeRow(row: z.infer<typeof rowSchema>) {
  const flag = row.suppression_flag_indicator;
  return {
    indicator: row.indicator_name,
    year: row.time_series_start_year,
    revision: row.estimates_version ?? null,
    estimate_type: row.estimate_type,
    stratum: row.estimate_geographic_location,
    domain: row.estimate_domain_1,
    domain_value: row.estimate_domain_2 ?? null,
    estimate: unavailableCell(row.estimate),
    unweighted_estimate: unavailableCell(row.estimate_unweighted),
    standard_error: row.estimate_standard_error ?? null,
    lower_bound: row.estimate_lower_bound ?? null,
    upper_bound: row.estimate_upper_bound ?? null,
    suppressed: flag == null ? null : Number(flag) === 1,
    rate_basis: row.estimate_type_detail_rate ?? null,
    percentage_basis: row.estimate_type_detail_percentage ?? null,
    population_estimate: unavailableCell(row.population_estimate),
    population_coverage_ratio: row.pop_cov ?? null,
  };
}

function parseRows(body: string) {
  if (/^\s*<(?:!doctype\s+html|html[\s>])/i.test(body)) {
    throw serviceUnavailable('BJS returned an HTML page in place of NIBRS estimates.', {
      reason: 'bjs_html_response',
    });
  }

  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch (cause) {
    throw serializationError(
      'BJS returned invalid JSON for NIBRS estimates.',
      {
        reason: 'bjs_invalid_response',
      },
      { cause },
    );
  }

  const rows = responseSchema.safeParse(value);
  if (!rows.success) {
    throw serializationError(
      'BJS returned an unexpected NIBRS estimate response.',
      {
        reason: 'bjs_invalid_response',
      },
      { cause: rows.error },
    );
  }
  return rows.data;
}

/** Fetch one page with a lookahead row. Offsets refer to the current upstream table snapshot. */
export async function queryBjsEstimates(query: EstimateQuery, ctx: Context) {
  const url = new URL(`https://api.ojp.gov/bjsdataset/v1/${resources[query.dataset]}.json`);
  const filters = {
    indicator_name: query.indicator,
    time_series_start_year: query.year,
    estimate_type: query.estimate_type,
    estimate_domain_1: query.domain,
    estimate_domain_2: query.domain_value,
    estimate_geographic_location: query.stratum,
  };
  for (const [field, value] of Object.entries(filters)) {
    if (value !== undefined) url.searchParams.set(field, String(value));
  }
  url.searchParams.set('$select', select);
  url.searchParams.set('$order', ':id');
  url.searchParams.set('$offset', String(query.offset));
  url.searchParams.set('$limit', String(query.limit + 1));

  const rows = await withRetry(
    async ({ signal, remainingMs }) => {
      const response = await fetchWithTimeout(url, Math.min(15_000, remainingMs), ctx, { signal });
      return parseRows(await response.text());
    },
    {
      operation: 'queryBjsEstimates',
      context: ctx,
      baseDelayMs: 1500,
      signal: ctx.signal,
      deadlineMs: 50_000,
    },
  );

  return {
    estimates: rows.slice(0, query.limit).map(normalizeRow),
    ...(rows.length > query.limit && { next_offset: query.offset + query.limit }),
  };
}
