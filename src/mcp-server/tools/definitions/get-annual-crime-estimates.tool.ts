/**
 * @fileoverview FBI annual estimates by state or nationwide, including counts and population-based rates.
 * @module mcp-server/tools/definitions/get-annual-crime-estimates.tool
 */
import { tool, z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { escapeMarkdownInline } from '@cyanheads/mcp-ts-core/utils';
import { resolveScopedYears, scopeFields } from '@/mcp-server/tools/cde-scoped-range.js';
import { getAnnualEdition } from '@/services/fbi-api/annual-edition.js';
import { type AnnualEstimate, FIRST_YEAR, OFFENSES } from '@/services/fbi-api/annual-estimates.js';

const scope = z.enum(['national', 'state']).describe('National or state (including DC).');
const offense = z
  .object({
    count: z.number().describe('Estimated offenses for the year.'),
    rate_per_100k: z
      .number()
      .describe('Count per 100,000 residents of this geography in this year.'),
  })
  .nullable();

const yearSchema = z.object({
  year: z.number().describe('Calendar year.'),
  population: z.number().describe('Resident population used for all rates in this row.'),
  source: z
    .enum(['published', 'sum_of_states'])
    .describe('FBI row or national sum across all states and DC.'),
  violent_crime: offense.describe('violent crime estimates, null if unavailable.'),
  homicide: offense.describe('homicide estimates, null if unavailable.'),
  rape_legacy: offense.describe('rape legacy estimates, null if unavailable.'),
  rape_revised: offense.describe('rape revised estimates, null if unavailable.'),
  robbery: offense.describe('robbery estimates, null if unavailable.'),
  aggravated_assault: offense.describe('aggravated assault estimates, null if unavailable.'),
  property_crime: offense.describe('property crime estimates, null if unavailable.'),
  burglary: offense.describe('burglary estimates, null if unavailable.'),
  larceny: offense.describe('larceny estimates, null if unavailable.'),
  motor_vehicle_theft: offense.describe('motor vehicle theft estimates, null if unavailable.'),
  caveats: z.string().optional().describe('Full FBI caveat for this row, when supplied.'),
});

function annualRow(
  year: number,
  { population, source, counts, caveats }: AnnualEstimate,
): z.infer<typeof yearSchema> {
  const measure = (count: number | null) =>
    count === null ? null : { count, rate_per_100k: (count * 100_000) / population };
  return {
    year,
    population,
    source,
    violent_crime: measure(counts.violent_crime),
    homicide: measure(counts.homicide),
    rape_legacy: measure(counts.rape_legacy),
    rape_revised: measure(counts.rape_revised),
    robbery: measure(counts.robbery),
    aggravated_assault: measure(counts.aggravated_assault),
    property_crime: measure(counts.property_crime),
    burglary: measure(counts.burglary),
    larceny: measure(counts.larceny),
    motor_vehicle_theft: measure(counts.motor_vehicle_theft),
    ...(caveats && { caveats }),
  };
}

/** Read annual estimates without substituting reported monthly counts for unpublished years. */
export const fbiGetAnnualCrimeEstimates = tool('fbi_get_annual_crime_estimates', {
  title: 'FBI Get Annual Crime Estimates',
  description: `Annual FBI violent and property crime estimates and component offenses for the nation, a US state or DC, from ${FIRST_YEAR}. Estimates account for incomplete reporting. Rates use each year's resident population. National rows missing in 2017–2020 use the sum of all states and DC. Omit state_abbr for national scope. For monthly reported counts or agency data use fbi_get_crime_estimates.`,
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  errors: [
    {
      reason: 'scope_param_missing',
      code: JsonRpcErrorCode.ValidationError,
      when: 'State scope needs a state code.',
      recovery: 'Provide the two-letter state_abbr for state scope.',
      thrownBy: 'service',
    },
    {
      reason: 'scope_param_incompatible',
      code: JsonRpcErrorCode.ValidationError,
      when: 'National scope received a state code.',
      recovery: 'Omit state_abbr for a national estimate.',
      thrownBy: 'service',
    },
    {
      reason: 'year_out_of_range',
      code: JsonRpcErrorCode.ValidationError,
      when: 'A requested year exceeds the current UTC year.',
      recovery: 'Request years through the current year only.',
      thrownBy: 'service',
    },
    {
      reason: 'invalid_date_range',
      code: JsonRpcErrorCode.ValidationError,
      when: 'The first year is later than the last year.',
      recovery: 'Use from_year less than or equal to to_year.',
      thrownBy: 'service',
    },
    {
      reason: 'no_data',
      code: JsonRpcErrorCode.NotFound,
      when: 'The edition has no estimates for this geography or year range.',
      recovery: 'Choose national scope, a US state or DC and request years covered by the edition.',
    },
  ],
  input: z.object({
    scope,
    state_abbr: scopeFields().state_abbr.describe(
      'Two-letter US state code or DC, case-insensitive. Required only for state scope.',
    ),
    from_year: z.number().int().min(FIRST_YEAR).describe('First year, inclusive.'),
    to_year: z
      .number()
      .int()
      .min(FIRST_YEAR)
      .describe('Last year, inclusive, through the current UTC year.'),
  }),
  output: z.object({
    scope,
    state_abbr: z.string().optional().describe('Uppercase code for state scope.'),
    edition: z.string().describe('Last year covered by the FBI file.'),
    file_last_modified: z.string().optional().describe('Last-Modified date sent with the edition.'),
    years: z
      .array(yearSchema.describe('Annual estimates for one geography.'))
      .describe('Available years in chronological order. Missing offense values are null.'),
  }),
  enrichment: {
    notice: z
      .string()
      .optional()
      .describe(
        'Edition cutoff and changes to the definition of rape affecting violent crime comparisons.',
      ),
  },
  async handler(input, ctx) {
    const range = resolveScopedYears(input, FIRST_YEAR, ctx);
    const state = range.scope === 'state' ? range.stateAbbr : '';
    const edition = await getAnnualEdition(ctx);
    const years = [];
    for (let year = range.fromYear; year <= range.toYear; year++) {
      const row = edition.years.get(year)?.get(state);
      if (row) years.push(annualRow(year, row));
    }
    if (!years.length)
      throw ctx.fail(
        'no_data',
        `No FBI annual estimates for ${state || 'the nation'} in ${range.fromYear}–${range.toYear}. The edition covers US states and DC from ${FIRST_YEAR} through ${edition.year}.`,
      );
    const notices = [];
    if (range.toYear > edition.year)
      notices.push(`This FBI edition ends in ${edition.year}. Later years are unavailable.`);
    const transition = state ? 2013 : 2016;
    if (range.fromYear < transition && range.toYear >= transition)
      notices.push(
        `Violent crime comparisons cross the change to the revised rape definition in ${transition}.`,
      );
    if (notices.length) ctx.enrich.notice(notices.join(' '));
    return {
      scope: input.scope,
      ...(state && { state_abbr: state }),
      edition: String(edition.year),
      ...(edition.modified && { file_last_modified: edition.modified }),
      years,
    };
  },
  format(result) {
    const lines = [
      `## FBI annual crime estimates — ${result.scope}${result.state_abbr ? ` (${result.state_abbr})` : ''}`,
      `Edition: ${result.edition}`,
    ];
    if (result.file_last_modified)
      lines.push(`Last modified: ${escapeMarkdownInline(result.file_last_modified)}`);
    lines.push(
      '',
      'Each offense shows count / rate per 100,000 residents. — means unavailable.',
      `| Year | Population | Source | ${OFFENSES.map((name) => name.replaceAll('_', ' ')).join(' | ')} |`,
      `|---:|---:|---|${'---:|'.repeat(OFFENSES.length)}`,
    );
    for (const row of result.years) {
      const cells = OFFENSES.map((key) => {
        const value = row[key];
        return value === null ? '—' : `${value.count} / ${value.rate_per_100k}`;
      });
      lines.push(`| ${row.year} | ${row.population} | ${row.source} | ${cells.join(' | ')} |`);
    }
    for (const row of result.years)
      if (row.caveats)
        lines.push('', `**${row.year} caveat:** ${escapeMarkdownInline(row.caveats)}`);
    return [{ type: 'text', text: lines.join('\n') }];
  },
});
