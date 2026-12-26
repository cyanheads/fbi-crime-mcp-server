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

/** A discovered year must also be a valid filter. */
export const bjsYear = z.int().min(1000).max(9999);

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

const valueColumns = {
  indicator: 'indicator_name',
  domain: 'estimate_domain_1',
  domain_value: 'estimate_domain_2',
  stratum: 'estimate_geographic_location',
  year: 'time_series_start_year',
} as const satisfies Record<string, keyof typeof rowSchema.shape>;

/** Only these exact filter fields can appear in a SoQL projection. */
export const bjsValueField = z.enum(Object.keys(valueColumns) as (keyof typeof valueColumns)[]);

type EstimateQuery = {
  dataset: z.infer<typeof bjsDataset>;
  list_values?: z.infer<typeof bjsValueField> | undefined;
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

function parseRows<T>(body: string, schema: z.ZodType<T>) {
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

  const rows = schema.safeParse(value);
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

async function fetchPage<T>(url: URL, query: EstimateQuery, schema: z.ZodType<T[]>, ctx: Context) {
  // Distinct projections over the victimization tables can exceed 15 seconds even for one page.
  const timeoutMs = query.list_values ? 30_000 : 15_000;
  const rows = await withRetry(
    async ({ signal, remainingMs }) => {
      const response = await fetchWithTimeout(url, Math.min(timeoutMs, remainingMs), ctx, {
        signal,
      });
      return parseRows(await response.text(), schema);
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
    rows: rows.slice(0, query.limit),
    ...(rows.length > query.limit && { next_offset: query.offset + query.limit }),
  };
}

/** Page the selected BJS table by row ID or by distinct filter value. */
export async function queryBjsEstimates(query: EstimateQuery, ctx: Context) {
  const url = new URL(`https://api.ojp.gov/bjsdataset/v1/${resources[query.dataset]}.json`);
  const params = url.searchParams;
  for (const field of bjsValueField.options) {
    const value = query[field];
    if (value !== undefined) params.set(valueColumns[field], String(value));
  }
  if (query.estimate_type !== undefined) params.set('estimate_type', query.estimate_type);
  params.set('$offset', String(query.offset));
  params.set('$limit', String(query.limit + 1));

  const field = query.list_values;
  if (field) {
    const column = valueColumns[field];
    params.set('$select', `distinct ${column}`);
    params.set('$order', column);
    // BJS encodes a missing domain value as {}. Exclude it before offset and lookahead.
    if (field === 'domain_value') params.set('$where', `${column} IS NOT NULL`);
    // Discovery must return values that survive a round trip through the exact filters.
    const cell =
      field === 'year'
        ? numericCell.pipe(bjsYear)
        : z
            .string()
            .min(1)
            .refine((label) => label.trim() === label);
    const projection = z.record(z.literal(column), cell).transform((row) => row[column]);
    const distinct = z.array(projection).refine((values) => new Set(values).size === values.length);
    const { rows, ...paging } = await fetchPage(url, query, distinct, ctx);
    return { list_values: field, values: rows, estimates: [], ...paging };
  }

  params.set('$select', select);
  params.set('$order', ':id');
  const { rows, ...paging } = await fetchPage(url, query, responseSchema, ctx);
  return { estimates: rows.map(normalizeRow), ...paging };
}
