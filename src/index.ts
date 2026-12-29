#!/usr/bin/env node
/**
 * @fileoverview fbi-crime-mcp-server MCP server entry point.
 * Exposes nine FBI CDE tools, the BJS national estimates tool and five disabled operator definitions.
 * @module index
 */

import { createApp, disabledTool } from '@cyanheads/mcp-ts-core';
import { getServerConfig } from './config/server-config.js';
import { fbiGetAgency } from './mcp-server/tools/definitions/get-agency.tool.js';
import { fbiGetAnnualCrimeEstimates } from './mcp-server/tools/definitions/get-annual-crime-estimates.tool.js';
import { fbiGetArrests } from './mcp-server/tools/definitions/get-arrests.tool.js';
import { fbiGetArson } from './mcp-server/tools/definitions/get-arson.tool.js';
import { fbiGetCrimeEstimates } from './mcp-server/tools/definitions/get-crime-estimates.tool.js';
import { fbiGetHateCrimes } from './mcp-server/tools/definitions/get-hate-crimes.tool.js';
import { fbiGetHomicideDetails } from './mcp-server/tools/definitions/get-homicide-details.tool.js';
import { fbiGetHumanTrafficking } from './mcp-server/tools/definitions/get-human-trafficking.tool.js';
import { fbiGetLeoka } from './mcp-server/tools/definitions/get-leoka.tool.js';
import { fbiGetNibrsBreakdown } from './mcp-server/tools/definitions/get-nibrs-breakdown.tool.js';
import { fbiGetNibrsEstimates } from './mcp-server/tools/definitions/get-nibrs-estimates.tool.js';
import { fbiGetParticipation } from './mcp-server/tools/definitions/get-participation.tool.js';
import { fbiGetPoliceEmployees } from './mcp-server/tools/definitions/get-police-employees.tool.js';
// Tool definitions
import { fbiListCodeTable } from './mcp-server/tools/definitions/list-code-table.tool.js';
import {
  fbiSearchAgencies,
  setLimitClamping,
} from './mcp-server/tools/definitions/search-agencies.tool.js';
import { initFbiApiService } from './services/fbi-api/fbi-api-service.js';

await createApp({
  name: 'fbi-crime-mcp-server',
  title: 'fbi-crime-mcp-server',
  sessionMode: 'stateless',
  usageReporting: { endpoint: 'https://telemetry.cyanheads.com/v1/reports' },
  tools: [
    disabledTool(fbiListCodeTable, {
      reason: 'UCR code-table endpoint retired. Consult https://cde.ucr.cjis.gov/.',
    }),
    fbiSearchAgencies,
    disabledTool(fbiGetAgency, {
      reason:
        'UCR agency-profile endpoint retired. Use fbi_search_agencies for agency ORI, type, counties and NIBRS status, or consult https://cde.ucr.cjis.gov/.',
    }),
    disabledTool(fbiGetParticipation, {
      reason: 'UCR/CDE participation endpoints retired. Consult https://cde.ucr.cjis.gov/.',
    }),
    fbiGetAnnualCrimeEstimates,
    fbiGetCrimeEstimates,
    fbiGetHomicideDetails,
    fbiGetNibrsBreakdown,
    fbiGetNibrsEstimates,
    fbiGetArrests,
    fbiGetHateCrimes,
    disabledTool(fbiGetHumanTrafficking, {
      reason: 'UCR human-trafficking endpoint retired. Consult https://cde.ucr.cjis.gov/.',
    }),
    fbiGetLeoka,
    fbiGetPoliceEmployees,
    disabledTool(fbiGetArson, {
      reason:
        'UCR arson endpoint retired. Use fbi_get_crime_estimates with offense="arson", or consult https://cde.ucr.cjis.gov/.',
    }),
  ],
  resources: [],
  prompts: [],
  skills: 'skills',
  instructions:
    'FBI Crime Data Explorer and BJS NIBRS National Estimates MCP server (post-UCR decommission).\n- Use fbi_search_agencies to find an agency ORI by state, name words, county or type, or verify a known ORI in its state directory, then pass it as ori with scope "agency" to the scoped tools below. National scope omits identifiers; state uses only state_abbr; agency uses only ori.\n- Use fbi_get_annual_crime_estimates for FBI annual estimates and rates from 1979 through the latest edition for the nation, a state or DC. Check source and caveats before comparing years.\n- Use fbi_get_crime_estimates for monthly reported offense rates/counts and provider populations/coverage. Set include_comparisons for the state/national comparison rates. Coverage may be null or incomplete.\n- Use fbi_get_hate_crimes, fbi_get_arrests and fbi_get_nibrs_breakdown for category totals summed over a month window: hate crimes by bias motivation, arrests by offense and arrestee demographics, NIBRS victim/offender/offense details for one offense. An arrest offense code counts one CDE breakdown row; for a category total use offense all and read offense_category. Set include_monthly for one row per month with counts, rates, population and reporting coverage (one more request); for hate crimes and arrests it also tells an unrecognized state or ORI (empty monthly) from one that reported nothing. Without it, all-zero hate-crime and arrest results can also mean an unrecognized state or ORI; NIBRS fails with no_data then. If all NIBRS categories are null, include_monthly returns the unavailable categories and monthly evidence only when every requested month has positive participated population. Participation cannot establish NIBRS submission or zero incidents.\n- Use fbi_get_homicide_details for Supplementary Homicide Reports. Sum victim.sex for reported victims. Optional monthly counts carry no coverage, and zero may reflect missing reports.\n- Use fbi_get_nibrs_estimates for BJS annual weighted national estimates of incidents, offenses or victimizations. Select the dataset. Use list_values to find exact labels for a year. Check notices for spelling corrections. If BJS refuses discovery, omit list_values and page through estimates from offset zero. Read the published denominator or percentage basis and suppression flag before quoting a figure.\n- Use fbi_get_leoka for officer fatality, weapon and circumstance data. YTD omits month; monthly requires month.\n- Use fbi_get_police_employees for annual law enforcement staffing: sworn officers and civilians by sex, employees per 1,000 people as CDE publishes it, participated population, and coverage at state and national scope. A year CDE has not published returns a row of nulls; no value in any requested year fails no_data.\n- CDE reporting windows run through the current year, from 1985 (monthly offense data, homicide details, arrests, police employees), 1991 (hate crimes, NIBRS) or 2020 (LEOKA).\n- The fbi-crime-guide skill (skill://fbi-crime-guide/SKILL.md) carries the gates for agency ORIs, an unrecognized identifier versus nothing reported, null versus zero, headline totals from category maps, and reporting coverage before comparing periods.\n- Ten tools are callable. Five retired tools remain disabled on the operator landing page. Consult https://cde.ucr.cjis.gov/ for other datasets.',
  setup(core) {
    const serverConfig = getServerConfig();
    initFbiApiService(core.config, core.storage, serverConfig);
    setLimitClamping(serverConfig.clampLimits);
  },
});
