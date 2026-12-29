# Changelog

All notable changes to this project. Each entry links to its full per-version file in [changelog/](changelog/).

## [0.7.0](changelog/0.7.x/0.7.0.md) — 2026-12-28

Query FBI annual crime estimates from 1979 and Supplementary Homicide Reports from 1985. BJS queries now check label spelling after an empty page.

## [0.6.1](changelog/0.6.x/0.6.1.md) — 2026-12-26

Find the exact labels and years available under a set of BJS filters. Blank optional form fields now behave like omitted fields.

## [0.6.0](changelog/0.6.x/0.6.0.md) — 2026-12-10

Adds weighted national NIBRS estimates from six BJS datasets, exact agency ORI lookup, and fixes for FBI CDE monthly coverage, missing rates, and officer-fatality breakdowns.

## [0.5.0](changelog/0.5.x/0.5.0.md) — 2026-11-16 · ⚠️ Breaking

Adds fbi_get_police_employees for annual law enforcement staffing and include_monthly month-by-month counts on the arrest, hate-crime, and NIBRS tools. fbi_get_crime_estimates returns its whole window in one call, dropping next_from and oversize_notice.

## [0.4.1](changelog/0.4.x/0.4.1.md) — 2026-10-31

Monthly crime estimates return bounded pages with date-based continuation.

## [0.4.0](changelog/0.4.x/0.4.0.md) — 2026-10-22

Agency search and the hate-crime, arrest, and NIBRS tools are callable again on live CDE endpoints. Crime estimates gain opt-in state and national comparison rates, year bounds follow CDE coverage, and LEOKA monthly series drop CDE fill months.

## [0.3.0](changelog/0.3.x/0.3.0.md) — 2026-10-13 · ⚠️ Breaking

Scoped crime data and a smaller callable surface

## [0.2.0](changelog/0.2.x/0.2.0.md) — 2026-09-30 · ⚠️ Breaking

LEOKA preserves raw upstream totals and all thirteen circumstance breakdowns; absent CDE data returns actionable no_data errors.

## [0.1.8](changelog/0.1.x/0.1.8.md) — 2026-09-21

Agency-scope queries report the agency's own rates, HTTP session mode defaults to stateless however the server is launched, and decommissioned tools return their declared recovery hints. Adopts @cyanheads/mcp-ts-core ^0.13.6.

## [0.1.7](changelog/0.1.x/0.1.7.md) — 2026-08-21

Adopts @cyanheads/mcp-ts-core ^0.10.8 → ^0.12.3 — MCP SDK v2 lineage, strict tool inputs, fetchWithTimeout with Timeout classification and Retry-After retries — plus a bun supply-chain guard, TypeScript 7, plugin manifests, and community health files

## [0.1.6](changelog/0.1.x/0.1.6.md) — 2026-06-19

Adopt @cyanheads/mcp-ts-core ^0.10.8 (canvas SQL invalid_sql classification, DuckdbProvider.describe() filter fix, ctx.content collector, fresh-scaffold devcheck guards, biome 2.5); re-sync devcheck scripts and skills; @types/node ^26

## [0.1.5](changelog/0.1.x/0.1.5.md) — 2026-06-19

Fix fbi_get_leoka SerializationError on every call (nested deaths_by_region); point server instructions at active tools only and mark decommissioned resources UNAVAILABLE

## [0.1.4](changelog/0.1.x/0.1.4.md) — 2026-06-12

Adopt mcp-ts-core ^0.10.6 — explicit server identity, ValidationError codes; wire FBI_API_KEY into bundle/registry metadata; Docker version label + healthcheck

## [0.1.3](changelog/0.1.x/0.1.3.md) — 2026-05-26

Package metadata alignment, scripts migrated to bun run, Docker image published to GHCR

## [0.1.2](changelog/0.1.x/0.1.2.md) — 2026-05-25

Add mcpName field and publish-mcp script for MCP Registry registration.

## [0.1.1](changelog/0.1.x/0.1.1.md) — 2026-05-25

UCR backend decommissioned — 8 tools return ServiceUnavailable; 4 CDE tools (crime estimates, agency offenses, LEOKA, arson redirect) remain active.

## [0.1.0](changelog/0.1.x/0.1.0.md) — 2026-05-25

Initial design — 12 tools, 2 resources covering UCR crime estimates, NIBRS breakdowns, hate crimes, arrests, LEOKA, human trafficking, arson, and agency participation.
