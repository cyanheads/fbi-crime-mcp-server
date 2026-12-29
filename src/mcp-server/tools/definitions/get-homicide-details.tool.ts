/**
 * @fileoverview Supplementary Homicide Reports by category, with optional monthly counts.
 * @module mcp-server/tools/definitions/get-homicide-details.tool
 */

import { tool, z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { chronologicalMonths, totalsWithCounts } from '@/mcp-server/tools/cde-monthly.js';
import { resolveScopedRange, scopedRangeFields } from '@/mcp-server/tools/cde-scoped-range.js';
import {
  allCountsZero,
  countMap,
  countTable,
  formatNumber,
  latestUcrMonth,
  scopeEcho,
  scopeEchoFields,
  scopeHeading,
  scopeLine,
  ucrRefreshDate,
} from '@/mcp-server/tools/cde-totals.js';
import { getFbiApiService } from '@/services/fbi-api/fbi-api-service.js';

const FLOOR_YEAR = 1985;

const guidance =
  'Sum victim.sex for the SHR victim count. Relationships can outnumber victims and offender totals can differ by category. SHR supplies no reporting coverage. Low counts may reflect missing reports, and zeros cannot distinguish no homicides from missing reports. For monthly reported homicide counts, use fbi_get_crime_estimates with offense "homicide".';

/** SHR has no participation series to distinguish a reported zero from a placeholder. */
export const fbiGetHomicideDetails = tool('fbi_get_homicide_details', {
  title: 'FBI Get Homicide Details',
  description: `Get FBI Supplementary Homicide Reports (SHR) for the nation, a state or an agency over a month range from January ${FLOOR_YEAR} through the current year. Returns victim and offender demographics, weapons, circumstances and relationships. Set include_monthly for monthly SHR counts. ${guidance}`,
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  errors: [
    {
      reason: 'scope_param_missing',
      code: JsonRpcErrorCode.ValidationError,
      when: 'The selected scope requires a missing identifier.',
      recovery: 'Provide state_abbr for state scope or ori for agency scope.',
      thrownBy: 'service',
    },
    {
      reason: 'scope_param_incompatible',
      code: JsonRpcErrorCode.ValidationError,
      when: 'The selected scope does not use a supplied identifier.',
      recovery:
        'Omit identifiers for national scope. Supply only state_abbr for state or only ori for agency.',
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
      when: 'The starting month is later than the ending month.',
      recovery: 'Set from_year and from_month no later than to_year and to_month.',
      thrownBy: 'service',
    },
  ],
  input: z.object({
    ...scopedRangeFields(FLOOR_YEAR),
    include_monthly: z
      .boolean()
      .default(false)
      .describe(
        'Also fetch monthly SHR homicide counts for the same scope and window (one extra request).',
      ),
  }),
  output: z.object({
    ...scopeEchoFields,
    victim: z
      .object({
        age: countMap('Victims by age group.'),
        sex: countMap('Victims by sex. Sum these categories for the SHR victim count.'),
        race: countMap('Victims by race.'),
        ethnicity: countMap('Victims by ethnicity.'),
      })
      .describe('SHR victim demographics.'),
    offense: z
      .object({
        weapons: countMap('Homicides by weapon.'),
        circumstance: countMap('Homicides by circumstance.'),
        relationship: countMap(
          'Victim-offender relationships. Their total can exceed the victim count.',
        ),
      })
      .describe('SHR offense details.'),
    offender: z
      .object({
        age: countMap('Offenders by age group.'),
        sex: countMap('Offenders by sex.'),
        race: countMap('Offenders by race.'),
        ethnicity: countMap('Offenders by ethnicity.'),
      })
      .describe('SHR offender demographics. Totals can differ across groups.'),
    data_last_updated: ucrRefreshDate,
    max_data_date: latestUcrMonth,
    monthly: z
      .array(
        z
          .object({
            year: z.number().int().describe('Year.'),
            month: z.number().int().min(1).max(12).describe('Month (1–12).'),
            homicides: z
              .number()
              .nullable()
              .describe(
                'Monthly SHR offense count. Null means unavailable. Zero can reflect missing reports.',
              ),
          })
          .describe('One month of SHR counts.'),
      )
      .optional()
      .describe(
        'Present with include_monthly. Every month SHR supplied in chronological order, empty if none.',
      ),
  }),
  enrichment: {
    notice: z
      .string()
      .optional()
      .describe('How to interpret SHR counts, reporting gaps and identifier evidence.'),
  },
  async handler(input, ctx) {
    const range = resolveScopedRange(input, FLOOR_YEAR, ctx);
    const service = getFbiApiService();
    const [{ victim, offense, offender, cde_properties }, counts] = await totalsWithCounts(
      ctx,
      input.include_monthly,
      (shared) => service.getHomicideTotals(range, shared),
      (shared) => service.getHomicideCounts(range, shared),
    );
    const [series] = Object.values(counts?.actuals ?? {});
    const monthly = series
      ? chronologicalMonths(Object.keys(series)).map(({ key, year, month }) => ({
          year,
          month,
          homicides: series[key] ?? null,
        }))
      : [];
    const groups = { victim, offense, offender };
    const check =
      range.scope === 'agency'
        ? ' Confirm the ORI with fbi_search_agencies.'
        : range.scope === 'state'
          ? ' Check state_abbr against US state and territory abbreviations.'
          : '';
    let notice = guidance;
    if (counts && series === undefined) {
      notice = `SHR names no entity in its monthly data.${check} ${guidance}`;
    } else if (counts && !monthly.length) {
      notice = `SHR identifies the entity but supplies no months. ${guidance}`;
    } else if (
      range.scope !== 'national' &&
      allCountsZero(Object.values(groups).flatMap((group) => Object.values(group)))
    ) {
      notice = counts
        ? `Every category count is zero. SHR identifies the entity in its monthly data. ${guidance}`
        : `Every category count is zero. The identifier may be unknown.${check} Set include_monthly to check whether SHR names an entity. ${guidance}`;
    }
    ctx.enrich.notice(notice);
    const lastUpdated = cde_properties?.last_refresh_date?.UCR;
    const maxDataDate = cde_properties?.max_data_date?.UCR;
    return {
      ...scopeEcho(range),
      ...groups,
      ...(lastUpdated && { data_last_updated: lastUpdated }),
      ...(maxDataDate && { max_data_date: maxDataDate }),
      ...(counts && { monthly }),
    };
  },
  format: (result) => {
    const lines = [
      `## FBI Supplementary Homicide Reports — ${scopeHeading(result)}`,
      scopeLine(result),
      `**Range:** ${result.from} → ${result.to}`,
    ];
    if (result.data_last_updated) lines.push(`**UCR refresh date:** ${result.data_last_updated}`);
    if (result.max_data_date) lines.push(`**Latest UCR month:** ${result.max_data_date}`);
    lines.push(
      '',
      'Counts cover the full window. — means unavailable.',
      ...countTable('Victims by age', result.victim.age),
      ...countTable('Victims by sex', result.victim.sex),
      ...countTable('Victims by race', result.victim.race),
      ...countTable('Victims by ethnicity', result.victim.ethnicity),
      ...countTable('Weapons', result.offense.weapons),
      ...countTable('Circumstances', result.offense.circumstance),
      ...countTable('Victim-offender relationships', result.offense.relationship),
      ...countTable('Offenders by age', result.offender.age),
      ...countTable('Offenders by sex', result.offender.sex),
      ...countTable('Offenders by race', result.offender.race),
      ...countTable('Offenders by ethnicity', result.offender.ethnicity),
    );
    if (result.monthly) {
      lines.push('', '### Monthly SHR counts');
      if (!result.monthly.length) lines.push('SHR supplied no monthly rows.');
      else
        lines.push(
          '| Year | Month | Homicides |',
          '|:-----|:-----:|----------:|',
          ...result.monthly.map(
            (row) =>
              `| ${row.year} | ${String(row.month).padStart(2, '0')} | ${formatNumber(row.homicides)} |`,
          ),
        );
    }
    return [{ type: 'text', text: lines.join('\n') }];
  },
});
