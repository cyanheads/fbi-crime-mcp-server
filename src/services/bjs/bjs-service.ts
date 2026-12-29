/**
 * @fileoverview Queries the Bureau of Justice Statistics' current NIBRS National Estimates tables.
 * @module services/bjs/bjs-service
 */

import { type Context, z } from '@cyanheads/mcp-ts-core';
import {
  forbidden,
  JsonRpcErrorCode,
  McpError,
  serializationError,
  serviceUnavailable,
} from '@cyanheads/mcp-ts-core/errors';
import { fetchWithTimeout } from '@cyanheads/mcp-ts-core/utils';
import { SOURCE_BUDGET_MS, withSourceRetry } from '@/services/source-retry.js';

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

/** Maximum rows served per page, excluding the lookahead. */
export const BJS_MAX_LIMIT = 200;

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

async function fetchPage<T>(
  url: URL,
  query: EstimateQuery,
  schema: z.ZodType<T[]>,
  ctx: Context,
  expiresAt: number,
) {
  // Distinct projections over the victimization tables can exceed 15 seconds even for one page.
  const timeoutMs = query.list_values ? 30_000 : 15_000;
  const rows = await withSourceRetry(
    'BJS National Estimates API',
    ctx,
    async ({ signal, remainingMs }) => {
      const response = await fetchWithTimeout(url, Math.min(timeoutMs, remainingMs), ctx, {
        signal,
      }).catch((error: unknown) => {
        if (!query.list_values || !(error instanceof McpError) || error.data?.status !== 403)
          throw error;
        throw forbidden(
          'BJS refused the discovery query (HTTP 403). Available values remain unknown.',
          {
            status: 403,
            reason: 'bjs_discovery_refused',
          },
          { cause: error },
        );
      });
      return parseRows(await response.text(), schema);
    },
    Math.max(0, expiresAt - Date.now()),
  );

  return {
    rows: rows.slice(0, query.limit),
    ...(rows.length > query.limit && { next_offset: query.offset + query.limit }),
  };
}

function queryUrl(query: EstimateQuery) {
  const url = new URL(`https://api.ojp.gov/bjsdataset/v1/${resources[query.dataset]}.json`);
  const params = url.searchParams;
  for (const field of bjsValueField.options) {
    const value = query[field];
    if (value !== undefined) params.set(valueColumns[field], String(value));
  }
  if (query.estimate_type !== undefined) params.set('estimate_type', query.estimate_type);
  params.set('$offset', String(query.offset));
  params.set('$limit', String(query.limit + 1));
  return url;
}

async function discoveryPage(
  query: EstimateQuery & { list_values: z.infer<typeof bjsValueField> },
  ctx: Context,
  expiresAt: number,
) {
  const url = queryUrl(query);
  const params = url.searchParams;
  const field = query.list_values;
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
  const { rows, ...paging } = await fetchPage(url, query, distinct, ctx, expiresAt);
  return { list_values: field, values: rows, estimates: [], ...paging };
}

async function exactPage(query: EstimateQuery, ctx: Context, expiresAt: number) {
  if (query.list_values)
    return discoveryPage({ ...query, list_values: query.list_values }, ctx, expiresAt);
  const url = queryUrl(query);
  const params = url.searchParams;
  params.set('$select', select);
  params.set('$order', ':id');
  const { rows, ...paging } = await fetchPage(url, query, responseSchema, ctx, expiresAt);
  return { estimates: rows.map(normalizeRow), ...paging };
}

type LabelField = Exclude<z.infer<typeof bjsValueField>, 'year'>;

function foldLabel(label: string) {
  return label.toLowerCase().replace(/\s+/g, ' ');
}

/** A later dictionary page can supply an exact match or make a folded match ambiguous. */
async function resolveLabel(
  dataset: EstimateQuery['dataset'],
  field: LabelField,
  label: string,
  ctx: Context,
  expiresAt: number,
) {
  const folded = foldLabel(label);
  let match: string | undefined;
  let ambiguous = false;
  let offset = 0;
  for (;;) {
    ctx.signal.throwIfAborted();
    const page = await discoveryPage(
      { dataset, list_values: field, limit: BJS_MAX_LIMIT, offset },
      ctx,
      expiresAt,
    );
    for (const value of page.values) {
      if (value === label) return { field, value };
      if (typeof value !== 'string' || foldLabel(value) !== folded) continue;
      if (match !== undefined && value !== match) ambiguous = true;
      match = value;
    }
    if (page.next_offset === undefined) break;
    offset = page.next_offset;
  }
  if (match !== undefined && !ambiguous) return { field, value: match };
  return { field, problem: ambiguous ? 'ambiguous' : 'unknown' };
}

/** Retry a successful empty query only when every supplied label resolves uniquely. */
export async function queryBjsEstimates(query: EstimateQuery, ctx: Context) {
  const expiresAt = Date.now() + SOURCE_BUDGET_MS;
  const page = await exactPage(query, ctx, expiresAt);
  if (page.estimates.length || ('values' in page && page.values.length)) return { page };

  const lookups = bjsValueField.options.flatMap((field) => {
    if (field === 'year' || query[field] === undefined) return [];
    return [resolveLabel(query.dataset, field, query[field], ctx, expiresAt)];
  });
  if (!lookups.length) return { page };

  const results = await Promise.allSettled(lookups);
  ctx.signal.throwIfAborted();
  const corrected = { ...query };
  const changes: string[] = [];
  const problems = new Set<string>();
  for (const result of results) {
    if (result.status === 'rejected') {
      const error: unknown = result.reason;
      if (!(error instanceof McpError) || error.code === JsonRpcErrorCode.RequestCancelled)
        throw error;
      problems.add('BJS label verification was incomplete.');
      continue;
    }
    const { field, value, problem } = result.value;
    if (problem) {
      problems.add(
        `The ${field} label is ${problem}. Try list_values="${field}" without the ${field} filter.`,
      );
    } else if (value !== undefined && value !== query[field]) {
      corrected[field] = value;
      changes.push(`${field}=${JSON.stringify(value)}`);
    }
  }
  if (problems.size) return { page, notice: [...problems].join(' ') };
  if (!changes.length) return { page };
  return {
    page: await exactPage(corrected, ctx, expiresAt),
    notice: `Used BJS labels: ${changes.join(', ')}.`,
  };
}
