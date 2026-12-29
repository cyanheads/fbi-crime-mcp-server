/**
 * @fileoverview Validated FBI CDE response shapes, including sparse count records.
 * @module services/fbi-api/types
 */

import { z } from '@cyanheads/mcp-ts-core';

/** Category or month key to count; null means unavailable, never zero. */
export const CountMapSchema = z.record(z.string(), z.number().nullable());
/** Dimension or killing type to category counts; null subgroups stay explicit. */
export const NestedCountMapSchema = z.record(z.string(), CountMapSchema.nullable());
/** Killing type to year to month counts, including comparison years. */
export const MonthlyCountMapSchema = z.record(z.string(), NestedCountMapSchema.nullable());

/** Raw incidents_victim_officer_totals_ytd block, returned by both LEOKA periods. */
export const FbiLeokaTotalsSchema = z.object({
  total_officers: z
    .number()
    .nullable()
    .optional()
    .describe(
      'CDE YTD total officers from incidents_victim_officer_totals_ytd; not a combined fatality or requested-month count.',
    ),
  total_incidents: z
    .number()
    .nullable()
    .optional()
    .describe(
      'CDE YTD total incidents from incidents_victim_officer_totals_ytd; not a combined fatality or requested-month count.',
    ),
  total_officers_dod: z
    .number()
    .nullable()
    .optional()
    .describe('Raw total_officers_dod from the CDE YTD block; dod interpretation is unspecified.'),
  total_officers_doi: z
    .number()
    .nullable()
    .optional()
    .describe('Raw total_officers_doi from the CDE YTD block; doi interpretation is unspecified.'),
  total_incidents_dod: z
    .number()
    .nullable()
    .optional()
    .describe('Raw total_incidents_dod from the CDE YTD block; dod interpretation is unspecified.'),
  total_incidents_doi: z
    .number()
    .nullable()
    .optional()
    .describe('Raw total_incidents_doi from the CDE YTD block; doi interpretation is unspecified.'),
});

/** LEOKA chart_data shared by the YTD and monthly envelopes. */
export const FbiLeokaChartSchema = z.object({
  incidents_victim_officer_totals_ytd: FbiLeokaTotalsSchema.nullish(),
  body_armor_worn: CountMapSchema.nullish(),
  lighting_conditions: CountMapSchema.nullish(),
  location_of_attack: CountMapSchema.nullish(),
  offender_demographic: NestedCountMapSchema.nullish(),
  offender_previously_known_to_agency: CountMapSchema.nullish(),
  offender_prior_mental_illness: CountMapSchema.nullish(),
  offender_prior_relationship: CountMapSchema.nullish(),
  officer_activity: CountMapSchema.nullish(),
  officer_circumstances_time_of_attack: CountMapSchema.nullish(),
  officer_death_by_geographic_region: NestedCountMapSchema.nullish(),
  officer_death_by_month: MonthlyCountMapSchema.nullish(),
  officer_death_by_time_of_day: NestedCountMapSchema.nullish(),
  officer_death_by_year: NestedCountMapSchema.nullish(),
  officer_demographic: NestedCountMapSchema.nullish(),
  officer_incident_type: CountMapSchema.nullish(),
  officer_type_of_assignment: CountMapSchema.nullish(),
  weapons: CountMapSchema.nullish(),
  weather_conditions: CountMapSchema.nullish(),
});

/** Validated LEOKA chart, before omitted/null sections are removed from tool output. */
export type FbiLeokaChartData = z.infer<typeof FbiLeokaChartSchema>;

/**
 * Summarized rates and actuals use entity labels then MM-YYYY month keys.
 * Actuals identify the scoped entity. Rates, populations, and the coverage tooltip also carry
 * comparison entities ahead of it (an agency's state and the United States, a state's United
 * States), with rates per 100,000 participating population and no comparison actuals.
 */
export const FbiSummarizedResponseSchema = z.object({
  populations: z
    .object({
      population: NestedCountMapSchema.nullish(),
      participated_population: NestedCountMapSchema.nullish(),
    })
    .nullish(),
  tooltips: z
    .object({
      'Percent of Population Coverage': NestedCountMapSchema.nullish(),
    })
    .nullish(),
  cde_properties: z
    .object({
      max_data_date: z.record(z.string(), z.string()).optional(),
      last_refresh_date: z.record(z.string(), z.string()).optional(),
    })
    .nullish(),
  offenses: z
    .object({
      rates: NestedCountMapSchema.nullish(),
      actuals: NestedCountMapSchema.nullish(),
    })
    .nullish(),
});

/** Summarized data with nullable scoped actuals and rates represented explicitly. */
export type FbiSummarizedResponse = z.infer<typeof FbiSummarizedResponseSchema>;

/** A CDE scope with its identifier, sent as given, so callers pass it uppercased. */
export type CdeScope =
  { scope: 'national' } | { scope: 'state'; stateAbbr: string } | { scope: 'agency'; ori: string };

/** Scope and MM-YYYY window for a CDE request with or without a selector. */
export type CdeScopedWindow = CdeScope & { from: string; to: string };

/** `last_refresh_date` / `max_data_date` maps CDE keys by source system (`UCR`). */
const CdeDateMapSchema = z.record(z.string(), z.string());

/** The `cde_properties` envelope arrest, NIBRS and SHR totals carry. */
const CdePropertiesSchema = z
  .object({
    max_data_date: CdeDateMapSchema.nullish(),
    last_refresh_date: CdeDateMapSchema.nullish(),
  })
  .nullish();

/**
 * `GET /hate-crime/{scope}/{bias}?type=totals`: category counts summed over the window. Every
 * captured payload carries the same dimensions at every scope, bias, and year (286 cells), so a
 * missing or null dimension is malformed. An unknown ORI or bias code returns the same shape with
 * every count zero.
 */
export const FbiHateCrimeTotalsSchema = z.object({
  incident_section: z.object({ bias: CountMapSchema, bias_category: CountMapSchema }),
  bias_section: z.object({
    offense_type: CountMapSchema,
    location_type: CountMapSchema,
    offender_race: CountMapSchema,
    offender_ethnicity: CountMapSchema,
    judicial_district: CountMapSchema,
  }),
  last_refresh_date: CdeDateMapSchema.nullish(),
});

export type FbiHateCrimeTotals = z.infer<typeof FbiHateCrimeTotalsSchema>;

/**
 * `GET /arrest/{scope}/{offense}?type=totals`: seven category groups summed over the window (175
 * cells in every captured payload). The demographic groups do not sum to the offense total. An
 * unknown ORI or offense code returns the same shape with every count zero.
 */
export const FbiArrestTotalsSchema = z.object({
  'Offense Name': CountMapSchema,
  'Offense Category': CountMapSchema,
  'Offense Breakdown': CountMapSchema,
  'Arrestee Sex': CountMapSchema,
  'Arrestee Race': CountMapSchema,
  'Male Arrests By Age': CountMapSchema,
  'Female Arrests By Age': CountMapSchema,
  cde_properties: CdePropertiesSchema,
});

export type FbiArrestTotals = z.infer<typeof FbiArrestTotalsSchema>;

/** Shared NIBRS and SHR demographics. Each group has its own category totals. */
const DemographicsSchema = z.object({
  age: CountMapSchema,
  sex: CountMapSchema,
  race: CountMapSchema,
  ethnicity: CountMapSchema,
});

/**
 * `GET /nibrs/{scope}/{offense}?type=totals`: victim, offender, and offense category counts summed
 * over the window (261 cells in every captured payload; dimensions do not sum to one total). An
 * unknown ORI or offense code, a window with no NIBRS data, or an offense with no reported
 * incidents in the window returns the same shape with every count null.
 */
export const FbiNibrsTotalsSchema = z.object({
  victim: z.object({
    age: CountMapSchema,
    sex: CountMapSchema,
    race: CountMapSchema,
    location: CountMapSchema,
    ethnicity: CountMapSchema,
    relationship: CountMapSchema,
  }),
  offender: DemographicsSchema,
  offense: z.object({ weapons: CountMapSchema, related_offenses: CountMapSchema }),
  cde_properties: CdePropertiesSchema,
});

export type FbiNibrsTotals = z.infer<typeof FbiNibrsTotalsSchema>;

/** `GET /shr/{scope}?type=totals` groups relationships with the offense. */
export const FbiHomicideTotalsSchema = z.object({
  victim: DemographicsSchema,
  offense: z.object({
    weapons: CountMapSchema,
    circumstance: CountMapSchema,
    relationship: CountMapSchema,
  }),
  offender: DemographicsSchema,
  cde_properties: CdePropertiesSchema,
});

/** SHR counts by category over the requested window. */
export type FbiHomicideTotals = z.infer<typeof FbiHomicideTotalsSchema>;

/** SHR names at most one entity, even when every month for that entity is null. */
export const FbiHomicideCountsSchema = z.object({
  actuals: z
    .record(
      z
        .string()
        .min(' Offenses'.length + 1)
        .endsWith(' Offenses'),
      CountMapSchema.nullable(),
    )
    .refine((series) => Object.keys(series).length <= 1)
    .nullable(),
});

/** `GET /shr/{scope}?type=counts` has no rates, population or reporting coverage. */
export type FbiHomicideCounts = z.infer<typeof FbiHomicideCountsSchema>;

/**
 * `GET /{hate-crime|arrest}/{scope}/{selector}?type=counts`: one month series per
 * `{Entity} {Series}` key (hate crime `Incidents` and `Offenses`, arrest `Arrests`), then MM-YYYY
 * keys in string order, beside the `/summarized` populations and coverage tooltip. `actuals` names
 * only the scoped entity and is null when CDE does not recognize the state or ORI; `rates`,
 * `populations`, and the tooltip also name comparison entities. A rate of -1 marks a month with no
 * participating population. NIBRS nests the same series under `offenses`, the `/summarized`
 * shape, and the service lifts them to this one.
 */
export const FbiMonthlyCountsSchema = FbiSummarizedResponseSchema.omit({ offenses: true }).extend({
  rates: NestedCountMapSchema.nullish(),
  actuals: NestedCountMapSchema.nullable(),
});

export type FbiMonthlyCounts = z.infer<typeof FbiMonthlyCountsSchema>;

/**
 * One agency in the CDE state directory. Every captured record carries these fields;
 * `nibrs_start_date` is null exactly when `is_nibrs` is false. Coordinates and the
 * per-state constants (`state_abbr`, `state_name`) are dropped.
 */
export const FbiDirectoryAgencySchema = z.object({
  ori: z.string(),
  agency_name: z.string(),
  agency_type_name: z.string(),
  /** Comma-separated county list, e.g. `BEXAR, MEDINA`; `NOT SPECIFIED` for statewide agencies. */
  counties: z.string(),
  is_nibrs: z.boolean(),
  nibrs_start_date: z.string().nullish(),
});

export type FbiDirectoryAgency = z.infer<typeof FbiDirectoryAgencySchema>;

/**
 * `GET /agency/byStateAbbr/{STATE}` answers HTTP 200 in two shapes: agencies grouped
 * under county-string keys (a multi-county agency appears once, under its combined key),
 * or, for a code CDE has no directory for (including any lowercase code), an envelope
 * whose `counties` is null.
 */
export const FbiAgencyDirectoryResponseSchema = z.union([
  z.object({ cde_agencies_query: z.object({ counties: z.null() }) }),
  z.record(z.string(), z.array(FbiDirectoryAgencySchema)),
]);

/** Scope and inclusive whole-year window for an annual CDE series such as `GET /pe`. */
export type CdeYearWindow = CdeScope & { fromYear: number; toYear: number };

/** Four-digit year to value; null means CDE sent no value, never zero. */
const YearSeriesSchema = z.record(z.string().regex(/^\d{4}$/), z.number().nullable());

/**
 * `GET /pe`, `/pe/{STATE}` and `/pe/agency/{ORI}` (Law Enforcement Employees): one year-keyed
 * series per measure, no totals. Coverage is keyed by the one entity a state or national response
 * names (`Washington`, `United States`); agency scope sends `tooltips: null`, and an unknown state
 * a null coverage entry. An unknown identifier or a year CDE has not published returns the same
 * shape with every value null; a reversed window nulls the sections.
 */
export const FbiPoliceEmployeesSchema = z.object({
  rates: z.object({ 'Law Enforcement Employees per 1,000 People': YearSeriesSchema }).nullable(),
  actuals: z
    .object({
      'Male Officers': YearSeriesSchema,
      'Female Officers': YearSeriesSchema,
      'Male Civilians': YearSeriesSchema,
      'Female Civilians': YearSeriesSchema,
    })
    .nullable(),
  tooltips: z
    .object({
      'Percent of Population Coverage': z
        .record(z.string(), YearSeriesSchema)
        .refine((entities) => Object.keys(entities).length <= 1)
        .nullable(),
    })
    .nullable(),
  populations: z.object({ 'Participated Population': YearSeriesSchema }).nullable(),
  cde_properties: CdePropertiesSchema,
});

export type FbiPoliceEmployees = z.infer<typeof FbiPoliceEmployeesSchema>;
