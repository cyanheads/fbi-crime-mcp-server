/**
 * @fileoverview FBI CDE NIBRS breakdown tool: victim, offender, and offense category counts for one
 * NIBRS offense, summed over a month window at national, state, or agency scope.
 * @module mcp-server/tools/definitions/get-nibrs-breakdown.tool
 */

import { tool, z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import {
  includeMonthlyField,
  monthlySeries,
  totalsWithCounts,
} from '@/mcp-server/tools/cde-monthly.js';
import {
  type ResolvedScopedRange,
  resolveScopedRange,
  scopedRangeFields,
} from '@/mcp-server/tools/cde-scoped-range.js';
import {
  allCountsNull,
  codeListing,
  countMap,
  countTable,
  escapeMarkdown,
  scopeEcho,
  scopeEchoFields,
  scopeHeading,
  scopeLabel,
  scopeLine,
} from '@/mcp-server/tools/cde-totals.js';
import { getFbiApiService } from '@/services/fbi-api/fbi-api-service.js';

/** First year /nibrs/ serves data; 1990 answers with every count null. */
const FLOOR_YEAR = 1991;

/**
 * CDE NIBRS offense codes, each probed live nationally (2015–2025) to return data. CDE's spec
 * also lists `23*` (Not Specified), which returns every count null, the same payload as an
 * unlisted code or an unknown ORI, so it is left out and the enum is enforced locally.
 */
const OFFENSE_LABELS = {
  '100': 'Kidnapping/Abduction',
  '101': 'Treason',
  '103': 'Espionage',
  '120': 'Robbery',
  '200': 'Arson',
  '210': 'Extortion/Blackmail',
  '220': 'Burglary/Breaking & Entering',
  '240': 'Motor Vehicle Theft',
  '250': 'Counterfeiting/Forgery',
  '270': 'Embezzlement',
  '280': 'Stolen Property Offenses',
  '290': 'Destruction/Damage/Vandalism of Property',
  '360': 'Failure to Register as a Sex Offender',
  '370': 'Pornography/Obscene Material',
  '510': 'Bribery',
  '520': 'Weapon Law Violations',
  '521': 'Violation of National Firearm Act of 1934',
  '522': 'Weapons of Mass Destruction',
  '526': 'Explosives Violation',
  '620': 'Wildlife Trafficking',
  '720': 'Animal Cruelty',
  '09A': 'Murder and Nonnegligent Manslaughter',
  '09B': 'Negligent Manslaughter',
  '09C': 'Justifiable Homicide',
  '11A': 'Rape',
  '11B': 'Sodomy',
  '11C': 'Sexual Assault With An Object',
  '11D': 'Criminal Sexual Contact',
  '13A': 'Aggravated Assault',
  '13B': 'Simple Assault',
  '13C': 'Intimidation',
  '23A': 'Pocket-picking',
  '23B': 'Purse-snatching',
  '23C': 'Shoplifting',
  '23D': 'Theft From Building',
  '23E': 'Theft From Coin-Operated Machine or Device',
  '23F': 'Theft From Motor Vehicle',
  '23G': 'Theft of Motor Vehicle Parts or Accessories',
  '23H': 'All Other Larceny',
  '26A': 'False Pretenses/Swindle/Confidence Game',
  '26B': 'Credit Card/Automated Teller Machine Fraud',
  '26C': 'Impersonation',
  '26D': 'Welfare Fraud',
  '26E': 'Wire Fraud',
  '26F': 'Identity Theft',
  '26G': 'Hacking/Computer Invasion',
  '26H': 'Money Laundering',
  '30A': 'Illegal Entry into the United States',
  '30B': 'False Citizenship',
  '30C': 'Smuggling Aliens',
  '30D': 'Re-entry after Deportation',
  '35A': 'Drug/Narcotic Violations',
  '35B': 'Drug Equipment Violations',
  '36A': 'Incest',
  '36B': 'Statutory Rape',
  '39A': 'Betting/Wagering',
  '39B': 'Operating/Promoting/Assisting Gambling',
  '39C': 'Gambling Equipment Violation',
  '39D': 'Sports Tampering',
  '40A': 'Prostitution',
  '40B': 'Assisting or Promoting Prostitution',
  '40C': 'Purchasing Prostitution',
  '49A': 'Harboring Escapee/Concealing from Arrest',
  '49B': 'Flight to Avoid Prosecution',
  '49C': 'Flight to Avoid Deportation',
  '58A': 'Import Violations',
  '58B': 'Export Violations',
  '61A': 'Federal Liquor Offenses',
  '61B': 'Federal Tobacco Offenses',
  '64A': 'Human Trafficking, Commercial Sex Acts',
  '64B': 'Human Trafficking, Involuntary Servitude',
} as const;

type OffenseCode = keyof typeof OFFENSE_LABELS;
const OFFENSE_VALUES = Object.keys(OFFENSE_LABELS) as [OffenseCode, ...OffenseCode[]];

const { scope: scopeField, ...rangeFields } = scopedRangeFields(FLOOR_YEAR);

const MONTHLY = monthlySeries({
  counts: {
    actual_count: {
      series: 'Offenses',
      header: 'Offenses',
      description: 'Offenses of the selected NIBRS offense in the month.',
    },
    clearance_count: {
      series: 'Clearances',
      header: 'Clearances',
      description: 'Offenses of the selected NIBRS offense cleared in the month.',
    },
  },
  rates: {
    rate_per_100k: {
      series: 'Offenses',
      header: 'Rate/100k',
      description: 'Offense rate for the month.',
    },
    clearance_rate_per_100k: {
      series: 'Clearances',
      header: 'Clearance rate/100k',
      description: 'Clearance rate for the month.',
    },
  },
});

/**
 * Recovery for an all-null payload. CDE sends all nulls for an unrecognized identifier, for an
 * offense with no reported incidents in the window, for a window after its latest data month, and
 * for months an agency has not submitted, so no hint reads the nulls as no incidents.
 */
function noDataHint(range: ResolvedScopedRange, monthlyRequested: boolean): string {
  if (range.scope === 'agency') {
    const confirm =
      'Confirm the ORI with fbi_search_agencies and check its NIBRS start date. Try a window after that date and through the latest CDE data month.';
    return monthlyRequested
      ? confirm
      : `${confirm} CDE also returns no values for months the agency has not submitted. Use include_monthly to inspect CDE's coverage. An unavailable breakdown does not establish that the agency recorded no incidents of this offense.`;
  }
  if (range.scope === 'state')
    return "Confirm state_abbr is a US state or territory abbreviation. A valid state also returns no values for a window with no reported incidents of this offense, or one after CDE's latest data month (named in the message when CDE reports it); try a wider window that ends by that month.";
  return 'CDE returns no values nationally for a window with no reported incidents of this offense, or one after its latest data month (named in the message when CDE reports it); try a wider window that ends by that month.';
}

export const fbiGetNibrsBreakdown = tool('fbi_get_nibrs_breakdown', {
  title: 'FBI Get NIBRS Breakdown',
  description: `NIBRS incident breakdowns reported to FBI CDE for one offense, for the nation, a state, or an agency, summed over a month window from January ${FLOOR_YEAR} through the current year. Returns victim counts by age, sex, race, location, ethnicity, and relationship to the offender; offender counts by age, sex, race, and ethnicity; and offense counts by weapon and related offense, with every category CDE reports, zeros included. Each dimension is tallied separately and their sums can differ, so no dimension stands in for another's total. offense is required (codes are listed on the field). National scope omits identifiers; state requires only state_abbr; agency requires only ori (look it up with fbi_search_agencies). Set include_monthly for offense and clearance counts and rates, population, and coverage by month. All-null category totals fail with no_data unless include_monthly is true and CDE shows positive participating population for every requested month. Monthly participation does not establish NIBRS submission or zero offenses.`,
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },

  errors: [
    {
      reason: 'scope_param_missing',
      code: JsonRpcErrorCode.ValidationError,
      when: 'scope is "state" but state_abbr is missing, or scope is "agency" but ori is missing.',
      recovery:
        'Provide state_abbr for state scope, or ori (9-character ORI code) for agency scope.',
      thrownBy: 'service',
    },
    {
      reason: 'scope_param_incompatible',
      code: JsonRpcErrorCode.ValidationError,
      when: 'Identifiers are supplied for a scope that does not apply them.',
      recovery:
        'For national scope omit state_abbr and ori; for state provide only state_abbr; for agency provide only ori.',
      thrownBy: 'service',
    },
    {
      reason: 'year_out_of_range',
      code: JsonRpcErrorCode.ValidationError,
      when: 'from_year or to_year is after the current UTC year.',
      recovery: `Use from_year and to_year from ${FLOOR_YEAR} through the current year.`,
      thrownBy: 'service',
    },
    {
      reason: 'invalid_date_range',
      code: JsonRpcErrorCode.ValidationError,
      when: 'The complete starting year/month is later than the ending year/month.',
      recovery:
        'Correct from_year/from_month and to_year/to_month so the start is no later than the end.',
      thrownBy: 'service',
    },
    {
      reason: 'no_data',
      code: JsonRpcErrorCode.NotFound,
      when: 'CDE returned no value for any category and the requested months lack complete positive participation evidence or include_monthly was omitted.',
      recovery:
        "Confirm the identifier and choose a window within CDE's data dates. Use include_monthly to inspect participating population.",
    },
  ],

  input: z.object({
    scope: scopeField,
    offense: z
      .preprocess(
        (value) => (typeof value === 'string' ? value.toUpperCase() : value),
        z.enum(OFFENSE_VALUES),
      )
      .describe(
        `NIBRS offense code to break down (required; case-insensitive). Codes: ${codeListing(OFFENSE_LABELS)}.`,
      ),
    ...rangeFields,
    include_monthly: includeMonthlyField,
  }),

  output: z.object({
    ...scopeEchoFields,
    offense: z.enum(OFFENSE_VALUES).describe('NIBRS offense code applied.'),
    offense_label: z.string().describe('CDE label for the applied offense code.'),
    victim: z
      .object({
        age: countMap('Victims by age group.'),
        sex: countMap('Victims by sex.'),
        race: countMap('Victims by race.'),
        location: countMap('Victims by location type.'),
        ethnicity: countMap('Victims by ethnicity.'),
        relationship: countMap('Victims by relationship to the offender.'),
      })
      .describe('Victim counts summed over the window.'),
    offender: z
      .object({
        age: countMap('Offenders by age group.'),
        sex: countMap('Offenders by sex.'),
        race: countMap('Offenders by race.'),
        ethnicity: countMap('Offenders by ethnicity.'),
      })
      .describe('Offender counts summed over the window.'),
    offense_details: z
      .object({
        weapons: countMap('Counts by weapon type.'),
        related_offenses: countMap('Counts by related offense, as CDE labels them.'),
      })
      .describe("CDE's offense section (weapons and related offenses) summed over the window."),
    data_last_updated: z
      .string()
      .optional()
      .describe('Date CDE last refreshed NIBRS data; absent when CDE omits it.'),
    max_data_date: z
      .string()
      .optional()
      .describe('Latest data month CDE reports (MM/YYYY); absent when CDE omits it.'),
    monthly: MONTHLY.field,
  }),

  enrichment: {
    notice: z
      .string()
      .optional()
      .describe(
        'Present when CDE supplied monthly rows with positive participating population for the full window but no category counts.',
      ),
  },

  async handler(input, ctx) {
    ctx.log.info('fbi_get_nibrs_breakdown', {
      scope: input.scope,
      offense: input.offense,
      state_abbr: input.state_abbr,
      ori: input.ori,
      include_monthly: input.include_monthly,
    });
    const range = resolveScopedRange(input, FLOOR_YEAR, ctx);
    const service = getFbiApiService();
    const [data, counts] = await totalsWithCounts(
      ctx,
      input.include_monthly,
      (shared) => service.getNibrsTotals(range, input.offense, shared),
      (shared) => service.getCounts('nibrs', range, input.offense, shared),
    );
    const { victim, offender, offense } = data;
    const maxDataDate = data.cde_properties?.max_data_date?.UCR;
    const monthly = counts === undefined ? undefined : MONTHLY.rows(counts);

    if (
      allCountsNull([
        ...Object.values(victim),
        ...Object.values(offender),
        ...Object.values(offense),
      ])
    ) {
      const from = input.from_year * 12 + input.from_month;
      const to = input.to_year * 12 + input.to_month;
      const participating = monthly?.filter(({ year, month, participated_population }) => {
        const position = year * 12 + month;
        return (
          participated_population !== null &&
          participated_population > 0 &&
          position >= from &&
          position <= to
        );
      });
      if (participating?.length !== to - from + 1) {
        let coverage = '';
        if (monthly === null) coverage = ' CDE sent no scoped monthly series.';
        else if (participating?.length) {
          const months = participating.map(
            ({ year, month }) => `${String(month).padStart(2, '0')}-${year}`,
          );
          coverage = ` CDE shows positive participating population for ${months.join(', ')}.`;
        } else if (monthly !== undefined) {
          coverage = ' CDE shows no requested month with positive participating population.';
        }
        throw ctx.fail(
          'no_data',
          `CDE has no NIBRS category counts for offense ${input.offense} (${OFFENSE_LABELS[input.offense]}) for ${scopeLabel(range)}, ${range.from} to ${range.to}${maxDataDate ? `; its data runs through ${maxDataDate}` : ''}.${coverage}`,
          { recovery: { hint: noDataHint(range, input.include_monthly) } },
        );
      }
      ctx.enrich.notice(
        'CDE sent no category breakdown. Monthly participation does not establish NIBRS submission or zero offenses.',
      );
    }
    const lastUpdated = data.cde_properties?.last_refresh_date?.UCR;
    return {
      ...scopeEcho(range),
      offense: input.offense,
      offense_label: OFFENSE_LABELS[input.offense],
      victim,
      offender,
      offense_details: offense,
      ...(lastUpdated && { data_last_updated: lastUpdated }),
      ...(maxDataDate && { max_data_date: maxDataDate }),
      ...(monthly !== undefined && { monthly: monthly ?? [] }),
    };
  },

  format: (result) => {
    const { victim, offender, offense_details: details } = result;
    const lines = [
      `## FBI NIBRS Breakdown — ${scopeHeading(result)}`,
      scopeLine(result),
      `**Offense:** ${result.offense} (${escapeMarkdown(result.offense_label)}) | **Range:** ${result.from} → ${result.to}`,
    ];
    if (result.data_last_updated) lines.push(`**Data last updated:** ${result.data_last_updated}`);
    if (result.max_data_date) lines.push(`**Max data date:** ${result.max_data_date}`);
    lines.push(
      '',
      'Counts are summed over the window; — means CDE sent no value. Each dimension is tallied separately and their sums can differ; they do not sum to one total.',
      ...countTable('Victim age', victim.age),
      ...countTable('Victim sex', victim.sex),
      ...countTable('Victim race', victim.race),
      ...countTable('Victim location', victim.location),
      ...countTable('Victim ethnicity', victim.ethnicity),
      ...countTable('Victim relationship to offender', victim.relationship),
      ...countTable('Offender age', offender.age),
      ...countTable('Offender sex', offender.sex),
      ...countTable('Offender race', offender.race),
      ...countTable('Offender ethnicity', offender.ethnicity),
      ...countTable('Weapons', details.weapons),
      ...countTable('Related offenses', details.related_offenses),
    );
    if (result.monthly) lines.push(...MONTHLY.table(result.monthly));
    return [{ type: 'text', text: lines.join('\n') }];
  },
});
