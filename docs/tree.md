# fbi-crime-mcp-server - Directory Structure

Generated on: 2026-12-29 04:32:02

```text
fbi-crime-mcp-server/
├── .claude-plugin/
│   └── plugin.json
├── .codex-plugin/
│   ├── mcp.json
│   └── plugin.json
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.yml
│   │   ├── config.yml
│   │   └── feature_request.yml
│   ├── workflows/
│   │   └── codeql.yml
│   ├── CODE_OF_CONDUCT.md
│   ├── CONTRIBUTING.md
│   ├── FUNDING.yml
│   └── SECURITY.md
├── .vscode/
│   ├── extensions.json
│   └── settings.json
├── changelog/
│   ├── 0.1.x/
│   ├── 0.2.x/
│   ├── 0.3.x/
│   ├── 0.4.x/
│   ├── 0.5.x/
│   ├── 0.6.x/
│   ├── 0.7.x/
│   └── template.md
├── docs/
│   ├── design.md
│   └── idea.md
├── framework-skills/
│   ├── add-app-tool/
│   │   └── SKILL.md
│   ├── add-prompt/
│   │   └── SKILL.md
│   ├── add-resource/
│   │   └── SKILL.md
│   ├── add-service/
│   │   └── SKILL.md
│   ├── add-skill/
│   │   └── SKILL.md
│   ├── add-test/
│   │   └── SKILL.md
│   ├── add-tool/
│   │   └── SKILL.md
│   ├── api-auth/
│   │   └── SKILL.md
│   ├── api-canvas/
│   │   └── SKILL.md
│   ├── api-config/
│   │   └── SKILL.md
│   ├── api-context/
│   │   └── SKILL.md
│   ├── api-errors/
│   │   └── SKILL.md
│   ├── api-linter/
│   │   └── SKILL.md
│   ├── api-mirror/
│   │   └── SKILL.md
│   ├── api-services/
│   │   ├── references/
│   │   │   ├── graph.md
│   │   │   ├── llm.md
│   │   │   └── speech.md
│   │   └── SKILL.md
│   ├── api-telemetry/
│   │   └── SKILL.md
│   ├── api-testing/
│   │   └── SKILL.md
│   ├── api-utils/
│   │   ├── references/
│   │   │   ├── formatting.md
│   │   │   ├── parsing.md
│   │   │   └── security.md
│   │   └── SKILL.md
│   ├── api-workers/
│   │   └── SKILL.md
│   ├── code-simplifier/
│   │   └── SKILL.md
│   ├── design-mcp-server/
│   │   └── SKILL.md
│   ├── field-test/
│   │   └── SKILL.md
│   ├── git-wrapup/
│   │   └── SKILL.md
│   ├── maintenance/
│   │   └── SKILL.md
│   ├── orchestrations/
│   │   ├── workflows/
│   │   │   ├── field-test-fix.md
│   │   │   ├── fix-wrapup-release.md
│   │   │   ├── greenfield-build.md
│   │   │   └── maintenance-release.md
│   │   └── SKILL.md
│   ├── polish-docs-meta/
│   │   ├── references/
│   │   │   ├── agent-protocol.md
│   │   │   ├── package-meta.md
│   │   │   ├── readme.md
│   │   │   └── server-json.md
│   │   └── SKILL.md
│   ├── release-and-publish/
│   │   └── SKILL.md
│   ├── release-pr-review/
│   │   └── SKILL.md
│   ├── report-issue-framework/
│   │   └── SKILL.md
│   ├── report-issue-local/
│   │   └── SKILL.md
│   ├── security-pass/
│   │   └── SKILL.md
│   ├── setup/
│   │   └── SKILL.md
│   ├── techniques/
│   │   ├── references/
│   │   │   └── outline-on-overflow.md
│   │   └── SKILL.md
│   └── tool-defs-analysis/
│       └── SKILL.md
├── scripts/
│   ├── build-changelog.ts
│   ├── build.ts
│   ├── check-dependency-specifiers.ts
│   ├── check-docs-sync.ts
│   ├── check-framework-antipatterns.ts
│   ├── check-skill-versions.ts
│   ├── check-skills-sync.ts
│   ├── clean-mcpb.ts
│   ├── clean.ts
│   ├── devcheck.ts
│   ├── install-otel.ts
│   ├── lint-mcp.ts
│   ├── lint-packaging.ts
│   ├── list-skills.ts
│   ├── release-github.ts
│   └── tree.ts
├── skills/
│   └── fbi-crime-guide/
│       └── SKILL.md
├── src/
│   ├── config/
│   │   └── server-config.ts
│   ├── mcp-server/
│   │   ├── prompts/
│   │   │   └── definitions/
│   │   ├── resources/
│   │   │   └── definitions/
│   │   │       ├── agency.resource.ts
│   │   │       └── state.resource.ts
│   │   └── tools/
│   │       ├── definitions/
│   │       │   ├── get-agency.tool.ts
│   │       │   ├── get-annual-crime-estimates.tool.ts
│   │       │   ├── get-arrests.tool.ts
│   │       │   ├── get-arson.tool.ts
│   │       │   ├── get-crime-estimates.tool.ts
│   │       │   ├── get-hate-crimes.tool.ts
│   │       │   ├── get-homicide-details.tool.ts
│   │       │   ├── get-human-trafficking.tool.ts
│   │       │   ├── get-leoka.tool.ts
│   │       │   ├── get-nibrs-breakdown.tool.ts
│   │       │   ├── get-nibrs-estimates.tool.ts
│   │       │   ├── get-participation.tool.ts
│   │       │   ├── get-police-employees.tool.ts
│   │       │   ├── list-code-table.tool.ts
│   │       │   └── search-agencies.tool.ts
│   │       ├── blank-as-unset.ts
│   │       ├── cde-monthly.ts
│   │       ├── cde-scoped-range.ts
│   │       └── cde-totals.ts
│   ├── services/
│   │   ├── bjs/
│   │   │   └── bjs-service.ts
│   │   ├── fbi-api/
│   │   │   ├── annual-edition.ts
│   │   │   ├── annual-estimates.ts
│   │   │   ├── fbi-api-service.ts
│   │   │   └── types.ts
│   │   └── source-retry.ts
│   └── index.ts
├── tests/
│   ├── config/
│   │   └── server-config.test.ts
│   ├── fixtures/
│   │   └── cde/
│   │       ├── agency-ca0194200-property-1985-2026.json
│   │       ├── agency-directory-tx.json
│   │       ├── agency-txspd-homicide-202401.json
│   │       ├── agency-violent-2023-az0141000.json
│   │       ├── agency-violent-2023-txspd0000.json
│   │       ├── agency.json
│   │       ├── arrest-agency-txspd0000-2023.json
│   │       ├── arrest-agency-unknown-2023.json
│   │       ├── arrest-national-2023.json
│   │       ├── arrest-national-assault50-2023.json
│   │       ├── arrest-national-drug150-2023.json
│   │       ├── arrest-national-robbery30-2023.json
│   │       ├── arrest-national-suspicion320-2023.json
│   │       ├── arrest-state-tx-2023.json
│   │       ├── counts-arrest-agency-tx0950000-all-2023.json
│   │       ├── counts-arrest-agency-unknown-all-2023.json
│   │       ├── counts-arrest-national-all-1985-2025.json
│   │       ├── counts-arrest-national-robbery30-2023.json
│   │       ├── counts-hate-agency-tx0950000-all-2023.json
│   │       ├── counts-hate-agency-unknown-all-2023.json
│   │       ├── counts-hate-national-all-2020-2022.json
│   │       ├── counts-hate-national-bias12-2022.json
│   │       ├── counts-nibrs-agency-txspd0000-13a-2020.json
│   │       ├── counts-nibrs-agency-txspd0000-23c-2024.json
│   │       ├── counts-nibrs-agency-unknown-13a-2023.json
│   │       ├── counts-shr-agency-tx0950000-2023.json
│   │       ├── counts-shr-agency-txspd0000-2020-2021.json
│   │       ├── counts-shr-agency-zx9999999-2019.json
│   │       ├── counts-shr-national-1985-2026.json
│   │       ├── counts-shr-national-2023.json
│   │       ├── counts-shr-state-fl-2019.json
│   │       ├── hate-agency-txspd0000-2023.json
│   │       ├── hate-agency-unknown-2023.json
│   │       ├── hate-national-2020-2022.json
│   │       ├── hate-national-2023.json
│   │       ├── hate-national-bias12-2023.json
│   │       ├── hate-state-tx-2023.json
│   │       ├── monthly-2023-6.json
│   │       ├── national-2026.json
│   │       ├── national-jun2023.json
│   │       ├── nibrs-agency-txspd0000-13a-2020.json
│   │       ├── nibrs-agency-txspd0000-13a-2023.json
│   │       ├── nibrs-agency-txspd0000-23c-2024.json
│   │       ├── nibrs-agency-unknown-13a-2023.json
│   │       ├── nibrs-national-120-2015-2025.json
│   │       ├── nibrs-national-13a-2023.json
│   │       ├── nibrs-state-tx-13a-2023.json
│   │       ├── pe-agency-unknown-2023-2024.json
│   │       ├── pe-agency-waspd0000-2017-2026.json
│   │       ├── pe-national-2017-2026.json
│   │       ├── pe-national-2026.json
│   │       ├── pe-state-unknown-2023-2024.json
│   │       ├── pe-state-wa-2017-2026.json
│   │       ├── shr-agency-tx0950000-2023.json
│   │       ├── shr-agency-txspd0000-2020-2021.json
│   │       ├── shr-agency-zx9999999-2019.json
│   │       ├── shr-national-1985-2026.json
│   │       ├── shr-national-2023.json
│   │       ├── shr-state-fl-2019.json
│   │       ├── state.json
│   │       ├── unknown-ori.json
│   │       ├── ytd-2023.json
│   │       └── ytd-2026.json
│   ├── prompts/
│   ├── resources/
│   │   ├── agency.resource.test.ts
│   │   └── state.resource.test.ts
│   ├── scripts/
│   │   └── agent-doc-entries.test.ts
│   ├── services/
│   │   ├── cde-contract.test.ts
│   │   └── fbi-api-service.test.ts
│   ├── tools/
│   │   ├── cde-monthly.test.ts
│   │   ├── cde-scoped-range.test.ts
│   │   ├── cde-totals.test.ts
│   │   ├── get-agency.tool.test.ts
│   │   ├── get-annual-crime-estimates.tool.test.ts
│   │   ├── get-arrests.tool.test.ts
│   │   ├── get-arson.tool.test.ts
│   │   ├── get-crime-estimates.tool.test.ts
│   │   ├── get-hate-crimes.tool.test.ts
│   │   ├── get-homicide-details.tool.test.ts
│   │   ├── get-human-trafficking.tool.test.ts
│   │   ├── get-leoka.tool.test.ts
│   │   ├── get-nibrs-breakdown.tool.test.ts
│   │   ├── get-nibrs-estimates.tool.test.ts
│   │   ├── get-participation.tool.test.ts
│   │   ├── get-police-employees.tool.test.ts
│   │   ├── list-code-table.tool.test.ts
│   │   └── search-agencies.tool.test.ts
│   └── discovery.test.ts
├── .dockerignore
├── .env.example
├── .gitattributes
├── .gitignore
├── .mcpbignore
├── AGENTS.md
├── biome.json
├── bun.lock
├── bunfig.toml
├── CHANGELOG.md
├── CITATION.cff
├── CLAUDE.md
├── devcheck.config.json
├── Dockerfile
├── LICENSE
├── manifest.json
├── mcp.json
├── package.json
├── plugin.json
├── README.md
├── server.json
├── tsconfig.build.json
├── tsconfig.json
├── tsconfig.scripts.json
└── vitest.config.ts
```

_Note: This tree excludes files and directories matched by .gitignore and default patterns._
