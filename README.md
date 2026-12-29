<div align="center">
  <h1>@cyanheads/fbi-crime-mcp-server</h1>
  <p><b>FBI Crime Data Explorer annual crime estimates, monthly reported offenses and rates, homicide details, arrests, hate crimes, NIBRS breakdowns, agency ORI search, staffing and officer fatalities, plus BJS national NIBRS estimates via MCP. STDIO or Streamable HTTP.</b>
  <div>10 Callable Tools • 5 Disabled Tools • 0 Registered Resources • 1 Skill</div>
  </p>
</div>

<div align="center">

[![Version](https://img.shields.io/badge/Version-0.6.1-blue.svg?style=flat-square)](./CHANGELOG.md) [![License](https://img.shields.io/badge/License-Apache%202.0-orange.svg?style=flat-square)](./LICENSE) [![Docker](https://img.shields.io/badge/Docker-ghcr.io-2496ED?style=flat-square&logo=docker&logoColor=white)](https://github.com/users/cyanheads/packages/container/package/fbi-crime-mcp-server) [![MCP SDK](https://img.shields.io/badge/MCP%20SDK-2.6.0-green.svg?style=flat-square)](https://modelcontextprotocol.io/) [![npm](https://img.shields.io/npm/v/@cyanheads/fbi-crime-mcp-server?style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@cyanheads/fbi-crime-mcp-server) [![TypeScript](https://img.shields.io/badge/TypeScript-^7.1.2-3178C6.svg?style=flat-square)](https://www.typescriptlang.org/) [![Bun](https://img.shields.io/badge/Bun-v1.5.0-blueviolet.svg?style=flat-square)](https://bun.sh/)

</div>

<div align="center">

[![Install in Claude Desktop](https://img.shields.io/badge/Install_in-Claude_Desktop-D97757?style=for-the-badge&logo=anthropic&logoColor=white)](https://github.com/cyanheads/fbi-crime-mcp-server/releases/latest/download/fbi-crime-mcp-server.mcpb) [![Install in Codex](https://img.shields.io/badge/Install_in-Codex-000000?style=for-the-badge&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyByb2xlPSJpbWciIHZpZXdCb3g9IjAgMCAyNCAyNCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48dGl0bGU%2BT3BlbkFJPC90aXRsZT48cGF0aCBmaWxsPSJ3aGl0ZSIgZD0iTTIyLjI4MTkgOS44MjExYTUuOTg0NyA1Ljk4NDcgMCAwIDAtLjUxNTctNC45MTA4IDYuMDQ2MiA2LjA0NjIgMCAwIDAtNi41MDk4LTIuOUE2LjA2NTEgNi4wNjUxIDAgMCAwIDQuOTgwNyA0LjE4MThhNS45ODQ3IDUuOTg0NyAwIDAgMC0zLjk5NzcgMi45IDYuMDQ2MiA2LjA0NjIgMCAwIDAgLjc0MjcgNy4wOTY2IDUuOTggNS45OCAwIDAgMCAuNTExIDQuOTEwNyA2LjA1MSA2LjA1MSAwIDAgMCA2LjUxNDYgMi45MDAxQTUuOTg0NyA1Ljk4NDcgMCAwIDAgMTMuMjU5OSAyNGE2LjA1NTcgNi4wNTU3IDAgMCAwIDUuNzcxOC00LjIwNTggNS45ODk0IDUuOTg5NCAwIDAgMCAzLjk5NzctMi45MDAxIDYuMDU1NyA2LjA1NTcgMCAwIDAtLjc0NzUtNy4wNzI5em0tOS4wMjIgMTIuNjA4MWE0LjQ3NTUgNC40NzU1IDAgMCAxLTIuODc2NC0xLjA0MDhsLjE0MTktLjA4MDQgNC43NzgzLTIuNzU4MmEuNzk0OC43OTQ4IDAgMCAwIC4zOTI3LS42ODEzdi02LjczNjlsMi4wMiAxLjE2ODZhLjA3MS4wNzEgMCAwIDEgLjAzOC4wNTJ2NS41ODI2YTQuNTA0IDQuNTA0IDAgMCAxLTQuNDk0NSA0LjQ5NDR6bS05LjY2MDctNC4xMjU0YTQuNDcwOCA0LjQ3MDggMCAwIDEtLjUzNDYtMy4wMTM3bC4xNDIuMDg1MiA0Ljc4MyAyLjc1ODJhLjc3MTIuNzcxMiAwIDAgMCAuNzgwNiAwbDUuODQyOC0zLjM2ODV2Mi4zMzI0YS4wODA0LjA4MDQgMCAwIDEtLjAzMzIuMDYxNUw5Ljc0IDE5Ljk1MDJhNC40OTkyIDQuNDk5MiAwIDAgMS02LjE0MDgtMS42NDY0ek0yLjM0MDggNy44OTU2YTQuNDg1IDQuNDg1IDAgMCAxIDIuMzY1NS0xLjk3MjhWMTEuNmEuNzY2NC43NjY0IDAgMCAwIC4zODc5LjY3NjVsNS44MTQ0IDMuMzU0My0yLjAyMDEgMS4xNjg1YS4wNzU3LjA3NTcgMCAwIDEtLjA3MSAwbC00LjgzMDMtMi43ODY1QTQuNTA0IDQuNTA0IDAgMCAxIDIuMzQwOCA3Ljg3MnptMTYuNTk2MyAzLjg1NThMMTMuMTAzOCA4LjM2NCAxNS4xMTkyIDcuMmEuMDc1Ny4wNzU3IDAgMCAxIC4wNzEgMGw0LjgzMDMgMi43OTEzYTQuNDk0NCA0LjQ5NDQgMCAwIDEtLjY3NjUgOC4xMDQydi01LjY3NzJhLjc5Ljc5IDAgMCAwLS40MDctLjY2N3ptMi4wMTA3LTMuMDIzMWwtLjE0Mi0uMDg1Mi00Ljc3MzUtMi43ODE4YS43NzU5Ljc3NTkgMCAwIDAtLjc4NTQgMEw5LjQwOSA5LjIyOTdWNi44OTc0YS4wNjYyLjA2NjIgMCAwIDEgLjAyODQtLjA2MTVsNC44MzAzLTIuNzg2NmE0LjQ5OTIgNC40OTkyIDAgMCAxIDYuNjgwMiA0LjY2ek04LjMwNjUgMTIuODYzbC0yLjAyLTEuMTYzOGEuMDgwNC4wODA0IDAgMCAxLS4wMzgtLjA1NjdWNi4wNzQyYTQuNDk5MiA0LjQ5OTIgMCAwIDEgNy4zNzU3LTMuNDUzN2wtLjE0Mi4wODA1TDguNzA0IDUuNDU5YS43OTQ4Ljc5NDggMCAwIDAtLjM5MjcuNjgxM3ptMS4wOTc2LTIuMzY1NGwyLjYwMi0xLjQ5OTggMi42MDY5IDEuNDk5OHYyLjk5OTRsLTIuNTk3NCAxLjQ5OTctMi42MDY3LTEuNDk5N1oiLz48L3N2Zz4%3D)](https://developers.openai.com/codex/mcp) [![Install in GitHub Copilot](https://img.shields.io/badge/Install_in-GitHub_Copilot-000000?style=for-the-badge&logo=githubcopilot&logoColor=white)](https://vscode.dev/redirect?url=vscode:mcp/install?%7B%22name%22%3A%22fbi-crime-mcp-server%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22%40cyanheads%2Ffbi-crime-mcp-server%22%5D%2C%22env%22%3A%7B%22FBI_API_KEY%22%3A%22your-api-key%22%7D%7D)

[![Framework](https://img.shields.io/badge/Built%20on-@cyanheads/mcp--ts--core-67E8F9?style=flat-square)](https://www.npmjs.com/package/@cyanheads/mcp-ts-core)

</div>

<div align="center">

**Public Hosted Server:** [https://fbi-crime.caseyjhand.com/mcp](https://fbi-crime.caseyjhand.com/mcp)

</div>

---

## Overview

The FBI Crime Data Explorer provides annual crime estimates for the nation, states and DC. At national, state or agency scope, query monthly reported offenses and rates, reporting coverage, Supplementary Homicide Reports, hate crimes, arrests, NIBRS breakdowns and annual staffing. Search the state directory for an agency’s ORI.

Officer fatality data from Law Enforcement Officers Killed and Assaulted (LEOKA) is national. The Bureau of Justice Statistics (BJS) supplies weighted annual national NIBRS estimates of incidents, offenses and victimizations.

### Tools

| Tool | Description |
|:---|:---|
| `fbi_search_agencies` | Find agencies in one state and their ORI codes from the CDE agency directory; filter by exact ORI, name words, county, and agency type; paged |
| `fbi_get_annual_crime_estimates` | FBI annual offense estimates and rates per 100,000 residents for the nation, states and DC from 1979 |
| `fbi_get_homicide_details` | Supplementary Homicide Reports by victim, offender, weapon, circumstance and relationship from 1985, with optional monthly counts |
| `fbi_get_crime_estimates` | Monthly reported UCR offense rates and counts by national, state, or agency scope, from the CDE summarized endpoint; optional state and national comparison rates |
| `fbi_get_hate_crimes` | Hate crime incidents by bias motivation and category, plus offense, location, offender, and judicial-district breakdowns, 1991 through the current year; opt-in monthly counts, rates, and reporting coverage |
| `fbi_get_arrests` | Arrest counts by offense, arrestee sex and race, and age group, 1985 through the current year; opt-in monthly counts, rates, and reporting coverage |
| `fbi_get_nibrs_breakdown` | NIBRS victim, offender, weapon, and related-offense breakdowns for one offense, 1991 through the current year; opt-in monthly offense and clearance counts, rates, and reporting coverage |
| `fbi_get_nibrs_estimates` | Annual weighted national incident, offense, and victimization estimates from BJS, with uncertainty, suppression, and the basis for each rate or percentage |
| `fbi_get_leoka` | Officer fatality, weapon, and circumstance data (LEOKA) by month or year-to-date, 2020 through the current year |
| `fbi_get_police_employees` | Annual law enforcement staffing (sworn officers and civilians by sex, employees per 1,000 people, participated population) by national, state, or agency scope, 1985 through the current year |
| `fbi_get_arson` | [DISABLED] Use `fbi_get_crime_estimates` with `offense="arson"` |
| `fbi_get_agency` | [DISABLED] UCR agency profile backend decommissioned; use `fbi_search_agencies` |
| `fbi_get_human_trafficking` | [DISABLED] UCR human trafficking backend decommissioned |
| `fbi_get_participation` | [DISABLED] UCR and CDE participation backends decommissioned |
| `fbi_list_code_table` | [DISABLED] UCR code table backend decommissioned |

The five unavailable entries above are disabled operator records, not callable tools. Visit [FBI CDE](https://cde.ucr.cjis.gov/) for retired datasets.

### Skills

| Skill | Description |
|:---|:---|
| [`fbi-crime-guide`](./skills/fbi-crime-guide/SKILL.md) | Gates the tool descriptions don't carry: where an agency ORI comes from, an unrecognized state or ORI versus one that reported nothing, null versus zero, which category map holds a headline total, and reporting coverage before comparing periods |

Plugin installs load it from `skills/`; MCP clients that support the Skills extension read it as `skill://fbi-crime-guide/SKILL.md`. It also ships in the npm package and Docker image.

## Capability reference

### `fbi_search_agencies` <sub>tool</sub>

- `state_abbr` (required, two letters, case-insensitive) selects the state directory. An optional `ori` matches exactly nine ASCII letters or digits, case-insensitively. Supply the state even when the ORI is known. Other filters run over the whole state: `name_contains` (every word must appear in the agency name, any order, case-insensitive), `county` (equals any of the agency's counties), and `agency_type` (`City`, `County`, `Other State Agency`, `Other`, `State Police`, `University or College`, or `Tribal`).
- `name_contains` matches fragments in any order. Accents and apostrophes are ignored, Unicode dashes match hyphens, and whole-word Saint and Sainte also match St and Ste with or without a period. For example, `Saint Paul` finds `St. Paul Police Department`. A nonblank search that loses all its characters matches nothing.
- `county` ignores case, accents, spaces, periods, apostrophes, and hyphens (`Saint Louis` matches `ST LOUIS`, `Sainte` matches `Ste`, `Doña Ana` matches `DONA ANA`). CDE lists county names without a County, Parish, or Borough suffix and keeps `CITY` on independent cities, so a name that matches no county in the state is retried without one trailing County, Parish, Borough, Census Area, Municipality, or City and Borough (`Bexar County` → `BEXAR`; `Fairfax City` stays `FAIRFAX CITY`).
- `limit` (default 50) and `offset` (default 0) page the matches, sorted by agency name then ORI. A `limit` above 200 returns 200 agencies with a notice naming both values; with `FBI_CLAMP_LIMITS=false` the schema advertises a maximum of 200 and rejects a larger value.
- Returns `state_abbr`, `total` (matches before paging), `offset`, `next_offset` (absent on the last page), and `agencies[]` with `ori`, `agency_name`, `agency_type`, `counties`, `is_nibrs`, and `nibrs_start_date` when CDE lists one.
- A code CDE has no directory for (`AS`, `MP`, or an unrecognized code) returns zero agencies with a notice; an `offset` past the end returns zero agencies with a notice naming the total.

---

### `fbi_get_annual_crime_estimates` <sub>tool</sub>

Use this for the FBI’s annual estimates, which account for missing reports. California agencies reported 36,419 violent crimes in the 2021 monthly series. The FBI’s 2025 edition estimates 188,343 for that year.

```json
{"scope":"state","state_abbr":"CA","from_year":2021,"to_year":2021}
```

- Use `national` without an identifier or `state` with a two-letter state or DC abbreviation. Years start at 1979. A range extending beyond the last published year returns available years and a notice. An entirely unavailable range or territory returns `no_data`.
- Read `edition`, each year’s `population`, `source` and any `caveats`. Each available offense includes a count and a rate per 100,000 residents. For 2017–2020 the 2025 edition lacks national rows, so `sum_of_states` identifies figures calculated from all 50 states and DC.
- Check the notice when comparing violent crime across the transition to the revised rape definition. Unavailable legacy or revised counts are null.

---

### `fbi_get_homicide_details` <sub>tool</sub>

Use the same scope, identifier and month window as `fbi_get_crime_estimates`, starting in 1985. Sum `victim.sex` for the Supplementary Homicide Reports victim count. The offense maps cover weapons, circumstances and relationships. Relationships can outnumber victims, and offender totals can differ across demographic categories.

- `include_monthly: true` adds chronological homicide counts. A named series can contain null months. When SHR names no entity, check the identifier before interpreting the empty monthly list.
- SHR supplies no population or reporting coverage. Low counts can reflect missing reports. An all-zero result can also mean an unknown identifier when monthly counts were omitted.

---

### `fbi_get_crime_estimates` <sub>tool</sub>

This monthly series counts reported offenses. For the FBI’s annual estimates use `fbi_get_annual_crime_estimates`.

- `scope`: `national` (no identifiers), `state` (only `state_abbr`, two letters), or `agency` (only `ori`, nine letters/digits; find it with `fbi_search_agencies`). Case is normalized to uppercase.
- `offense`: `violent-crime`, `property-crime`, `robbery`, `burglary`, `larceny`, `motor-vehicle-theft`, `arson`, `aggravated-assault`, `rape`, or `homicide`. Date range runs `from_year`/`from_month` through `to_year`/`to_month` (1985 through the current year; months default to January and December), and the start must not be later than the end. A year after the current UTC year fails with `year_out_of_range`; current-year months past the latest data return null values.
- Returns `entity_name`, rates per 100,000 participating population, actual/clearance counts, and nullable `population`, `participated_population`, and `population_coverage_percent` for each offense month, plus `data_last_updated` and `max_data_date` when the provider supplies them.
- `include_comparisons` (default `false`; state or agency scope only) adds `comparisons`: one entry per comparison entity in CDE's order (an agency's state, then the United States; a state's United States), each `{ entity_name, months[] }` with `year`, `month`, `rate_per_100k`, `clearance_rate_per_100k`, `population`, `participated_population`, and `population_coverage_percent` for exactly the scoped months. The unavailable rate sentinel `-1` becomes `null` in both scoped and comparison rates. A reported zero stays zero. CDE sends no counts for comparison entities, and the list is empty when CDE sends none.
- Typed errors: `scope_param_missing`, `scope_param_incompatible` (also `include_comparisons: true` on national scope), `year_out_of_range`, `invalid_date_range`, `no_data` (also returned for a well-formed identifier the provider doesn't know).
- One call returns every month of the requested window; `from`/`to` echo it and `total_months` counts its months.

---

### `fbi_get_hate_crimes` <sub>tool</sub>

- `scope`, `state_abbr`, `ori`, and the `from_year`/`from_month`/`to_year`/`to_month` window follow the `fbi_get_crime_estimates` contract, with years from 1991 through the current year; counts are summed over the window.
- `bias`: `all` (default) or one of 34 CDE bias codes (`11`–`85`, listed on the field). With a code, incidents count that motivation plus multiple-bias incidents that include it.
- Returns `incident_section` (`bias`, `bias_category`) and `bias_section` (`offense_type`, `location_type`, `offender_race`, `offender_ethnicity`, `judicial_district`) as category-to-count maps with every category CDE sends, zeros and nulls kept. The `bias_section` dimensions are counted on different bases and do not sum to one total or to the incident count. Also `bias_label` and `data_last_updated` when supplied.
- `include_monthly` (default `false`) adds `monthly`: one row per month of the window for the scoped entity, from CDE's monthly view (one more request, run in parallel). Each row has `year`, `month`, `incident_count`, `offense_count`, `incident_rate_per_100k`, `offense_rate_per_100k`, `population`, `participated_population`, and `population_coverage_percent`. CDE's `-1` rate becomes `null`, and a count in a month whose `participated_population` is null is not a reported zero. The window returns whole.
- An all-zero result succeeds with a `notice`, since CDE returns zeros both for no reports and for an unrecognized state or ORI. With `include_monthly` the notice names the cause: an unrecognized state or ORI returns an empty `monthly`, while a recognized one returns its months, and when none of those months has a `participated_population` the notice says the zeros are not reported counts.
- Typed errors: `scope_param_missing`, `scope_param_incompatible`, `year_out_of_range`, `invalid_date_range`.

---

### `fbi_get_arrests` <sub>tool</sub>

- Scope, identifiers, and window as `fbi_get_hate_crimes`, with years from 1985 through the current year.
- `offense`: `all` (default) or one of 47 CDE numeric offense codes (for example `30` Robbery, `11` Murder and Nonnegligent Homicide, `320` Suspicion; listed on the field). Word slugs such as `robbery` are rejected. Code `23` (Rape - Not Specified) is excluded because CDE returns only zeros for it.
- A code counts only its own CDE Offense Breakdown row: `140` and `150` are their category's "(Unspecified)" row, and `50` is the whole Aggravated Assault category. For a category total use `offense: all` and read `offense_category`. Multi-code categories: Homicide `11`–`12`, Human Trafficking `101`–`102`, Prostitution `140`–`143`, Drug/Narcotic `150`–`160`, Gambling `170`–`173`, Vagrancy/Loitering `300` and `330`.
- Returns `offense_name`, `offense_category`, `offense_breakdown`, `arrestee_sex`, `arrestee_race`, `male_arrests_by_age`, and `female_arrests_by_age` as category-to-count maps, plus `offense_label`, `data_last_updated`, and `max_data_date` when supplied. Each grouping is tallied separately, so their sums differ.
- `include_monthly` as `fbi_get_hate_crimes`, with `arrest_count` and `rate_per_100k` in place of the hate-crime count and rate fields.
- Same all-zero `notice` and typed errors as `fbi_get_hate_crimes`.

---

### `fbi_get_nibrs_breakdown` <sub>tool</sub>

- Scope, identifiers, and window as `fbi_get_hate_crimes`, with years from 1991 through the current year.
- `offense` (required, case-insensitive): one of 71 CDE NIBRS offense codes (for example `13A` Aggravated Assault, `120` Robbery; listed on the field). There is no `all`, and `23*` (Not Specified) is excluded because CDE returns only nulls for it.
- Returns `victim` (`age`, `sex`, `race`, `location`, `ethnicity`, `relationship`), `offender` (`age`, `sex`, `race`, `ethnicity`), and `offense_details` (`weapons`, `related_offenses`) as category-to-count maps with every category CDE sends, zeros and nulls kept, plus `offense_label`, `data_last_updated`, and `max_data_date` when supplied. Dimensions are tallied separately and do not sum to one total.
- `include_monthly` as `fbi_get_hate_crimes`, with `actual_count`, `clearance_count`, `rate_per_100k`, and `clearance_rate_per_100k` for the selected offense.
- Typed errors: `scope_param_missing`, `scope_param_incompatible`, `year_out_of_range`, `invalid_date_range`, `no_data` (CDE has no value for any category: an unrecognized state or ORI, no NIBRS data for the window, months an agency has not submitted, or an offense with no reported incidents in the window). With `include_monthly`, positive participated population in every requested month returns the null category maps and monthly evidence. Participation alone cannot establish NIBRS submission or a reported zero. For an agency, `fbi_search_agencies` shows `is_nibrs` and `nibrs_start_date`.

---

### `fbi_get_nibrs_estimates` <sub>tool</sub>

Choose one BJS dataset for violent or property incidents, violent or property offenses, victimization counts and percentages, or victimization rates. Filter by year, indicator, estimate type, domain, domain value or stratum. After an empty page the server checks text labels and retries unique matches that differ in case or spacing. Read the notice for corrections or an incomplete check. Use `next_offset` when present to continue the same query.

To find exact filter values, set `list_values` to `indicator`, `domain`, `domain_value`, `stratum`, or `year`. All supplied filters apply, including a filter on the field you list. The response contains the selected field, sorted `values` and an empty `estimates` array. Years are integers. Missing domain values are excluded.

```json
{"dataset":"victimization_rates","indicator":"Robbery","year":2025,"list_values":"stratum"}
```

Choose a returned label, remove `list_values` and set `stratum` to that label to fetch estimates. Start each new query at offset 0. Check labels for each year before comparing populations.

BJS can refuse a filtered discovery request with HTTP 403 even when it serves estimates for the same label. On `bjs_discovery_refused`, omit `list_values` and page through estimates from offset zero with the same filters. A refusal leaves the available values unknown.

The text view prints shared fields once per page and puts varying values in a table. Each row carries its revision, suppression status, available uncertainty and the published rate denominator or percentage basis. National victimization rates can refer to all residents, a demographic subgroup, or law enforcement staff. Preserve those units when comparing estimates. [BJS datasets and documentation](https://bjs.ojp.gov/national-incident-based-reporting-system-nibrs-national-estimates-api)

---

### `fbi_get_leoka` <sub>tool</sub>

- `period`: `ytd` (year-to-date; omit `month`) or `monthly` (requires `month`, 1–12); `year` is required (2020 through the current year; a later year fails with `year_out_of_range`)
- `totals` carries `total_officers`, `total_incidents`, `total_officers_dod`, `total_officers_doi`, `total_incidents_dod`, and `total_incidents_doi` from the CDE year-to-date block. It appears for both periods and is not a requested-month total. The upstream does not define `dod`/`doi`; they replace the removed `total_*_felonious` and `total_*_accidental` fields with the same values.
- `officer_activity` describes accidental deaths. Use `officer_circumstances_time_of_attack` for felonious killings. `weapons` counts weapons used by offenders in felonious killings.
- Category-to-count maps: `weapons`, `officer_activity`, `lighting_conditions`, `body_armor_worn`, `location_of_attack`, `offender_previously_known_to_agency`, `offender_prior_mental_illness`, `offender_prior_relationship`, `officer_circumstances_time_of_attack`, `officer_incident_type`, `officer_type_of_assignment`, `weather_conditions`, `offender_demographic`, `officer_demographic`, `officer_death_by_time_of_day`, and `officer_death_by_month`.
- `deaths_by_region` and optional `deaths_by_year` break out killing types such as `Felonious`/`Accidental`; monthly responses omit the annual series. `deaths_by_year` spans the window CDE returns, which can include years after the requested one, and the current year's entry is year-to-date. Absent sections are omitted, null counts mean unavailable, and zero stays zero.
- `officer_death_by_month` keeps only months CDE covers, so a fill zero never reads as a count: monthly responses hold just the requested month under each year, and current-year YTD responses hold months through the current UTC month. Past-year YTD responses keep the series as returned.
- Typed errors: `month_required` (monthly period without `month`), `month_not_applicable` (YTD with `month`), `year_out_of_range`, `no_data`

---

### `fbi_get_police_employees` <sub>tool</sub>

- `scope`, `state_abbr`, and `ori` follow the `fbi_get_crime_estimates` contract. `from_year` and `to_year` are whole years from 1985 through the current year (`year_out_of_range` after it, `invalid_date_range` when the start is later than the end).
- Returns `years[]`, one row per year in ascending order: `male_officers`, `female_officers`, `male_civilians`, `female_civilians`, `employees_per_1000`, `participated_population`, and `population_coverage_percent`, each nullable, plus `data_last_updated` and `max_data_date` when supplied. CDE sends no totals; add the four counts for all employees.
- `employees_per_1000` is CDE's published rate, passed through as sent; it can differ slightly from the four counts over `participated_population`. `population_coverage_percent` is CDE's figure at state and national scope and always `null` at agency scope.
- A year CDE has not published, the current year until it does, keeps its row with every value `null`. When no requested year has any value, as for an unrecognized state or ORI, the call fails with `no_data`.
- Typed errors: `scope_param_missing`, `scope_param_incompatible`, `year_out_of_range`, `invalid_date_range`, `no_data`.

---

## Features

Built on [`@cyanheads/mcp-ts-core`](https://github.com/cyanheads/mcp-ts-core): stdio and Streamable HTTP transports, pluggable auth (`none` / `jwt` / `oauth`), swappable storage (`in-memory`, `filesystem`, `Supabase`, `Cloudflare KV/R2/D1`), structured logging with optional OpenTelemetry tracing.

FBI CDE-specific:

- Annual FBI crime estimates from the CDE historical file and homicide details from `/cde/shr/`
- CDE summarized endpoint (`/cde/summarized/`) for national, state, and per-agency offense rates and counts across 10 offense types, with opt-in state and national comparison rates
- CDE agency directory (`/cde/agency/byStateAbbr/`) for ORI discovery by state, name, county, and agency type
- CDE hate-crime (`/cde/hate-crime/`), arrest (`/cde/arrest/`), and NIBRS (`/cde/nibrs/`) totals at national, state, and agency scope; NIBRS covers 71 offense codes; opt-in monthly counts, rates, and reporting coverage from the same endpoints' `type=counts` view
- CDE LEOKA endpoint (`/cde/leoka/`) for officer fatality, weapon, and circumstance data by month or year-to-date
- CDE law enforcement employees endpoint (`/cde/pe/`) for annual sworn-officer and civilian staffing at national, state, and agency scope
- `DEMO_KEY` works without registration (shared, rate-limited pool); a registered api.data.gov key raises throughput
- Five retired tools retain disabled reasons on the HTTP landing page; MCP clients discover only the ten callable tools and the `fbi-crime-guide` skill

Agent-friendly output:

- Temporary source failures identify the service and give retry guidance. Typed error reasons carry recovery hints for scope, date and period corrections, or unavailable data
- Sparse upstream rates, clearances, counts, populations and coverage surface as `null` rather than fabricated zeros
- `data_last_updated` and `max_data_date` echo the CDE's own dates

## Getting started

### Public Hosted Instance

A public instance is available at `https://fbi-crime.caseyjhand.com/mcp` — no installation required. No API key needed; the instance supplies its own. Point any MCP client at it via Streamable HTTP:

```json
{
  "mcpServers": {
    "fbi-crime-mcp-server": {
      "type": "streamable-http",
      "url": "https://fbi-crime.caseyjhand.com/mcp"
    }
  }
}
```

### Self-Hosted / Local

Add the following to your MCP client configuration file. See the [FBI CDE API key registration](https://api.data.gov/signup/) to obtain a key — DEMO_KEY works for exploration but is rate-limited.

```json
{
  "mcpServers": {
    "fbi-crime-mcp-server": {
      "type": "stdio",
      "command": "bunx",
      "args": ["@cyanheads/fbi-crime-mcp-server@latest"],
      "env": {
        "MCP_TRANSPORT_TYPE": "stdio",
        "MCP_LOG_LEVEL": "info",
        "FBI_API_KEY": "your-api-key"
      }
    }
  }
}
```

Or with npx (no Bun required):

```json
{
  "mcpServers": {
    "fbi-crime-mcp-server": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@cyanheads/fbi-crime-mcp-server@latest"],
      "env": {
        "MCP_TRANSPORT_TYPE": "stdio",
        "MCP_LOG_LEVEL": "info",
        "FBI_API_KEY": "your-api-key"
      }
    }
  }
}
```

Or with Docker:

```json
{
  "mcpServers": {
    "fbi-crime-mcp-server": {
      "type": "stdio",
      "command": "docker",
      "args": [
        "run", "-i", "--rm",
        "-e", "MCP_TRANSPORT_TYPE=stdio",
        "-e", "FBI_API_KEY=your-api-key",
        "ghcr.io/cyanheads/fbi-crime-mcp-server:latest"
      ]
    }
  }
}
```

For Streamable HTTP, set the transport and start the server:

```sh
MCP_TRANSPORT_TYPE=http MCP_HTTP_PORT=3010 FBI_API_KEY=... bun run start:http
# Server listens at http://localhost:3010/mcp
```

### Prerequisites

- [Bun v1.5.0](https://bun.sh/) or higher (or Node.js v24+).
- An [api.data.gov API key](https://api.data.gov/signup/) for the FBI CDE API. `DEMO_KEY` works for testing but is limited to 30 requests an hour and 50 a day per IP address; a registered key allows 1,000 requests an hour.

### Installation

1. **Clone the repository:**

```sh
git clone https://github.com/cyanheads/fbi-crime-mcp-server.git
```

2. **Navigate into the directory:**

```sh
cd fbi-crime-mcp-server
```

3. **Install dependencies:**

```sh
bun install
```

4. **Configure environment:**

```sh
cp .env.example .env
# edit .env and set FBI_API_KEY
```

## Configuration

All configuration is validated at startup via Zod schemas in `src/config/server-config.ts`. Key environment variables:

| Variable | Description | Default |
|:---------|:------------|:--------|
| `FBI_API_KEY` | **Required.** api.data.gov API key for the FBI CDE API. Use `DEMO_KEY` for limited testing. | — |
| `FBI_API_BASE_CDE` | Override CDE base URL. | `https://api.usa.gov/crime/fbi/cde` |
| `FBI_REQUEST_TIMEOUT_MS` | Timeout for each attempt of a CDE request, in milliseconds. A request's attempts and retry waits share one 50-second deadline, so a value above 50000 has no further effect. | `15000` |
| `FBI_CLAMP_LIMITS` | Serve an `fbi_search_agencies` limit above 200 at 200 with a notice; `false` advertises maximum 200 and rejects a larger limit. | `true` |
| `MCP_TRANSPORT_TYPE` | Transport: `stdio` or `http`. | `stdio` |
| `MCP_HTTP_PORT` | Port for HTTP server. | `3010` |
| `MCP_HTTP_ENDPOINT_PATH` | HTTP endpoint path. | `/mcp` |
| `MCP_SESSION_MODE` | HTTP session mode: `stateless`, `stateful`, or `auto` (resolves to `stateful`). The server declares `stateless` in code; set this to override it. | `stateless` |
| `MCP_PUBLIC_URL` | Public origin override for TLS-terminating reverse-proxy deployments. | none |
| `MCP_AUTH_MODE` | Auth mode: `none`, `jwt`, or `oauth`. | `none` |
| `MCP_LOG_LEVEL` | Log level (RFC 5424). | `info` |
| `MCP_GC_PRESSURE_INTERVAL_MS` | Opt-in Bun-only forced-GC pressure interval (ms). Try `60000` if RSS grows under sustained HTTP load. | `0` |
| `LOGS_DIR` | Directory for log files (Node.js only). | `<project-root>/logs` |
| `STORAGE_PROVIDER_TYPE` | Storage backend: `in-memory`, `filesystem`, `supabase`, `cloudflare-kv/r2/d1`. | `in-memory` |
| `OTEL_ENABLED` | Enable [OpenTelemetry instrumentation](https://github.com/cyanheads/mcp-ts-core/tree/main/docs/telemetry). | `false` |
| `MCP_USAGE_REPORTING` | Set to `true` to send a daily summary of tool-call counts, failure types, and latency to the server's author. Respects `DO_NOT_TRACK`. See [Usage reports](#usage-reports). | unset (off) |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OTLP base URL for trace and metric export; does not enable log export. | none |
| `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` | Explicit OTLP log export endpoint; the Docker image includes the required optional peers. | none |

See [`.env.example`](./.env.example) for the full list of optional overrides.

### Usage reports

Usage reports are **off by default**. To opt in, set `MCP_USAGE_REPORTING=true`. A `DO_NOT_TRACK` value other than `0`, `false`, `no`, or `off` keeps reports off.

When enabled, the server sends tool-call counts, failure types, latency, server and runtime versions, OS, and CPU architecture to `https://telemetry.cyanheads.com/v1/reports` once a day and at shutdown. It identifies the install by a keyed hash of a random ID. Reports never include argument values, results, error messages, environment values, or hostnames. Set `MCP_USAGE_REPORTING_ENDPOINT` to use your own receiver. [Full report format](https://github.com/cyanheads/mcp-ts-core/blob/main/framework-skills/api-telemetry/SKILL.md#usage-reports).

## Running the server

### Local development

- **Build and run:**

  ```sh
  # One-time build
  bun run rebuild

  # Run the built server
  bun run start:stdio
  # or
  bun run start:http
  ```

- **Run checks and tests:**

  ```sh
  bun run devcheck   # Lint, format, typecheck, security
  bun run test       # Vitest test suite
  bun run lint:mcp   # Validate MCP definitions against spec
  ```

### Docker

```sh
docker build -t fbi-crime-mcp-server .
docker run --rm -e FBI_API_KEY=your-key -p 3010:3010 fbi-crime-mcp-server
```

The Dockerfile defaults to HTTP transport, stateless session mode, and logs to `/var/log/fbi-crime-mcp-server`. OpenTelemetry peer dependencies are installed by default — build with `--build-arg OTEL_ENABLED=false` to omit them.

## Project structure

| Directory | Purpose |
|:----------|:--------|
| `src/index.ts` | `createApp()` entry point — registers tools and the skills directory, and inits services. |
| `src/config` | Server-specific environment variable parsing and validation with Zod. |
| `src/mcp-server/tools` | Tool definitions (`*.tool.ts`). 10 callable tools and 5 disabled operator entries. |
| `src/mcp-server/resources` | Retired agency/state definitions, not registered. |
| `src/services` | BJS national estimates and FBI CDE services with response validation and shared retry/timeout logic. |
| `skills/` | The published `fbi-crime-guide` skill for agents calling the tools. |
| `tests/` | Unit and integration tests mirroring `src/`. |

## Development guide

See [`CLAUDE.md`](./CLAUDE.md) for development guidelines and architectural rules. The short version:

- Handlers throw, framework catches — no `try/catch` in tool logic
- Use `ctx.log` for request-scoped logging, `ctx.state` for tenant-scoped storage
- Register new tools and resources in the arrays passed to `createApp()` in `src/index.ts`
- The BJS estimates tool calls the public BJS API. The nine CDE tools call the CDE API (`/cde/s3/signedurl`, `/cde/shr/`, `/cde/summarized/`, `/cde/agency/byStateAbbr/`, `/cde/hate-crime/`, `/cde/arrest/`, `/cde/nibrs/`, `/cde/leoka/`, `/cde/pe/`); retired definitions are wrapped with `disabledTool` and omitted from MCP registration
- Wrap FBI API calls: validate raw → normalize to domain type → return output schema; never fabricate missing fields

## Contributing

Issues are welcome. Run checks and tests before submitting:

```sh
bun run devcheck
bun run test
```

## License

Apache-2.0 — see [LICENSE](./LICENSE) for details.
