/**
 * @fileoverview BJS weighted annual NIBRS estimates for incidents, offenses, and victimizations.
 * @module mcp-server/tools/definitions/get-nibrs-estimates.tool
 */

import { tool, z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { blankAsUnset } from '@/mcp-server/tools/blank-as-unset.js';
import {
  bjsDataset,
  bjsEstimateType,
  bjsValueField,
  bjsYear,
  BJS_MAX_LIMIT as MAX_LIMIT,
  queryBjsEstimates,
} from '@/services/bjs/bjs-service.js';

const SOURCE = 'BJS NIBRS National Estimates';
const optionalLabel = blankAsUnset(z.string().trim().min(1).optional());

const estimate = z.object({
  indicator: z.string().describe('BJS indicator, which may name a combined offense category.'),
  year: z.number().int().describe('Year of the estimated crime measure.'),
  revision: z
    .string()
    .nullable()
    .describe('BJS revision, e.g. initial or final; null if unavailable.'),
  estimate_type: bjsEstimateType.describe('Measure of the estimate and its uncertainty.'),
  stratum: z.string().describe('National or a named national demographic stratum.'),
  domain: z.string().describe('BJS breakdown dimension, including overall counts or rates.'),
  domain_value: z
    .string()
    .nullable()
    .describe('BJS breakdown value within the domain, if supplied.'),
  estimate: z
    .number()
    .nullable()
    .describe('Weighted estimate, potentially fractional for counts; null if unavailable.'),
  unweighted_estimate: z
    .number()
    .nullable()
    .describe('Unweighted estimate in the same type of measure, if published.'),
  standard_error: z
    .number()
    .nullable()
    .describe('Standard error in the units of the estimate, if published.'),
  lower_bound: z
    .number()
    .nullable()
    .describe('Published lower confidence bound, in the units of the estimate.'),
  upper_bound: z
    .number()
    .nullable()
    .describe('Published upper confidence bound, in the units of the estimate.'),
  suppressed: z.boolean().nullable().describe('BJS suppression flag; null means unavailable.'),
  rate_basis: z
    .string()
    .nullable()
    .describe(
      'BJS rate unit and denominator, e.g. per 100,000 people in a subgroup or law enforcement staff.',
    ),
  percentage_basis: z
    .string()
    .nullable()
    .describe('BJS population or subset used as the percentage denominator.'),
  population_estimate: z
    .number()
    .nullable()
    .describe('Estimated denominator population for a rate, if published.'),
  population_coverage_ratio: z
    .number()
    .nullable()
    .describe(
      'Population coverage for this national or demographic stratum, expressed as a fraction.',
    ),
});

/** Discover and query BJS estimates independently from FBI CDE reported counts. */
export const fbiGetNibrsEstimates = tool('fbi_get_nibrs_estimates', {
  title: 'BJS NIBRS National Estimates',
  description:
    'Query current BJS tables for weighted annual national NIBRS estimates of crime reported to law enforcement. Choose a violent or property incident or offense table, or a victimization table. Estimate type filters independently of table name. Returns published standard errors, confidence bounds, suppression flags, and percentage or rate denominators when available. These estimates account for missing reports and differ from FBI CDE counts returned by fbi_get_nibrs_breakdown. Use list_values to discover exact labels for the selected year and filters. Labels match exactly first. On an empty page, retry unique matches that differ only in case or repeated spaces and report corrections. See the BJS codebook at https://bjs.ojp.gov/document/nibrs-codebook-supplementary-documentation.pdf for definitions.',
  annotations: { readOnlyHint: true, openWorldHint: true },
  errors: [
    {
      reason: 'bjs_discovery_refused',
      code: JsonRpcErrorCode.Forbidden,
      when: 'BJS refuses a list_values query with HTTP 403.',
      recovery:
        'Available values are unknown. To inspect labels on estimates, omit list_values and page from offset 0 with the same filters.',
      retryable: false,
      thrownBy: 'service',
    },
    {
      reason: 'bjs_html_response',
      code: JsonRpcErrorCode.ServiceUnavailable,
      when: 'BJS returns a successful HTTP response containing an HTML page.',
      recovery: 'BJS returned no data payload. Retry after the upstream service recovers.',
      retryable: true,
      thrownBy: 'service',
    },
    {
      reason: 'bjs_invalid_response',
      code: JsonRpcErrorCode.SerializationError,
      when: 'BJS returns malformed JSON or a payload that does not match the requested estimates or filter values.',
      recovery:
        'Check the selected table at the BJS National Estimates API and report persistent response errors.',
      retryable: false,
      thrownBy: 'service',
    },
  ],
  input: z.object({
    dataset: bjsDataset.describe(
      'Current BJS table. victimization_counts is the Counts and Percentages table. Either victimization table can contain multiple estimate types.',
    ),
    list_values: blankAsUnset(bjsValueField.optional()).describe(
      'List distinct values in ascending order under all filters, including a filter on this field. A BJS 403 leaves the values unknown. Omit list_values and page estimates from offset 0 with the same filters to inspect their labels.',
    ),
    indicator: optionalLabel.describe('BJS indicator label, such as Robbery or Burglary/B&E.'),
    year: bjsYear
      .optional()
      .describe('Four-digit estimate year. Omit for all published years in the current table.'),
    estimate_type: blankAsUnset(bjsEstimateType.optional()).describe(
      'Exact estimate type within the selected table. Omit for all types it publishes.',
    ),
    domain: optionalLabel.describe(
      'BJS top-level breakdown, such as Weapon involved or Race-specific victimization rate.',
    ),
    domain_value: optionalLabel.describe('Value within a breakdown, such as Firearms or Black.'),
    stratum: optionalLabel.describe(
      'Geographic or demographic label, such as National. Labels can change by year. Omit to include every stratum.',
    ),
    limit: z
      .int()
      .min(1)
      .default(25)
      .describe(`Page size. Defaults to 25. Values above ${MAX_LIMIT} are served at ${MAX_LIMIT}.`),
    offset: z
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER - MAX_LIMIT)
      .default(0)
      .describe(
        'Zero-based position among matching estimates or distinct values. Start at 0 or use next_offset with the same filters and list_values selection.',
      ),
  }),
  output: z.object({
    source: z.literal(SOURCE).describe('Source of the weighted estimates.'),
    dataset: bjsDataset.describe('Current BJS table queried.'),
    limit: z.number().int().describe('Applied page size.'),
    offset: z
      .number()
      .int()
      .describe('Zero-based offset among matching estimates or distinct values.'),
    next_offset: z
      .number()
      .int()
      .optional()
      .describe('Offset of the next page, present only if more estimates or values match.'),
    list_values: bjsValueField
      .optional()
      .describe('Field selected for discovery, present only when listing values.'),
    values: z
      .array(
        z
          .union([z.string().describe('Exact BJS label.'), z.int().describe('Estimate year.')])
          .describe('One published filter value.'),
      )
      .optional()
      .describe(
        'Distinct filter values in discovery mode. Years are integers and labels are exact strings. Missing domain values are excluded.',
      ),
    estimates: z
      .array(estimate.describe('One estimate for a year, indicator, stratum, and breakdown.'))
      .describe(
        'Matching published estimate rows, including suppressed rows. Empty when listing values.',
      ),
  }),
  enrichment: {
    notice: z
      .string()
      .optional()
      .describe(
        'Reports label corrections, incomplete checks, empty pages or a clamped page size.',
      ),
  },
  async handler(input, ctx) {
    const limit = Math.min(input.limit, MAX_LIMIT);
    const { page, notice } = await queryBjsEstimates({ ...input, limit }, ctx);
    const notices = [];
    if (input.limit > limit)
      notices.push(`Requested limit ${input.limit} was reduced to ${limit}.`);
    if (notice) notices.push(notice);
    if ('values' in page ? !page.values.length : !page.estimates.length) {
      const target = input.list_values ? `${input.list_values} values` : 'estimates';
      if (input.offset) {
        notices.push(`BJS returned no ${target} at this offset. Restart at offset 0.`);
      } else if (
        input.estimate_type ||
        bjsValueField.options.some((field) => input[field] !== undefined)
      ) {
        notices.push(`BJS returned no ${target} for these filters. Try dropping a filter.`);
      } else {
        notices.push(`BJS returned no ${target} on the first page.`);
      }
    }
    if (notices.length) ctx.enrich.notice(notices.join(' '));
    return {
      source: SOURCE,
      dataset: input.dataset,
      limit,
      offset: input.offset,
      ...page,
    } as const;
  },
  format: ({ estimates, values, ...metadata }) => {
    // JSON cells in a fenced, tab-separated table preserve line breaks, Markdown and types.
    const lines = ['```text'];
    for (const [key, value] of Object.entries(metadata)) {
      lines.push(`${key}: ${JSON.stringify(value)}`);
    }
    lines.push(`estimates: ${estimates.length}`);
    if (values) {
      lines.push(`values: ${values.length}`);
      for (const value of values) lines.push(`- ${JSON.stringify(value)}`);
    }
    const first = estimates[0];
    if (first) {
      const varying: (keyof typeof first)[] = [];
      for (const key of estimate.keyof().options) {
        if (estimates.every((row) => row[key] === first[key]))
          lines.push(`${key}: ${JSON.stringify(first[key])}`);
        else varying.push(key);
      }
      if (varying.length) {
        lines.push('', varying.join('\t'));
        for (const row of estimates)
          lines.push(varying.map((key) => JSON.stringify(row[key])).join('\t'));
      }
    }
    lines.push('```');
    return [{ type: 'text', text: lines.join('\n') }];
  },
});
