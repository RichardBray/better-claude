# better-claude Design Doc

## Overview

A CLI wizard (TypeScript/Bun) that sets up Claude Code OpenTelemetry analytics with Better Stack. Creates a source, configures Claude Code, and imports a pre-built analytics dashboard — all via the Better Stack API.

Distributed as an npm package (`bunx better-claude`), with future plans for binary distribution via `bun build --compile`.

## Target Audience

Individual developers (v1). Team/org support planned for later.

## Project Structure

```
better-claude/
├── src/
│   ├── index.ts          # Entry point - orchestrates the wizard flow
│   ├── cli.ts            # Interactive prompts (@clack/prompts)
│   ├── api.ts            # Better Stack API client
│   ├── config.ts         # ~/.claude/settings.json read/merge/write
│   └── dashboard.ts      # Dashboard JSON template definition
├── package.json
├── tsconfig.json
└── README.md
```

## Wizard Flow

1. **Welcome banner**
2. **API Token** — check `$BETTERSTACK_API_TOKEN` env var, prompt if not found (masked input)
3. **Source Setup** — ask if user has existing source or create one via API
   - Existing: prompt for source token + endpoint URL
   - New: `POST /api/v1/sources` with platform `http`, extract token + endpoint
4. **Privacy Settings** (two separate questions, both default No)
   - "Include full prompt text in telemetry?"
   - "Include tool usage details in telemetry?"
5. **Configure Claude Code** — show env vars to be added, confirm, merge into `~/.claude/settings.json`
6. **Create Dashboard** — create metrics via API, import dashboard via API
7. **Done** — print dashboard URL + next steps

## API Calls

| Step | Method | Endpoint | Purpose |
|------|--------|----------|---------|
| Source creation | POST | `https://telemetry.betterstack.com/api/v1/sources` | Create OTLP source |
| Metrics creation | POST | `https://telemetry.betterstack.com/api/v2/sources/{id}/metrics` | Create metrics for charts |
| Dashboard import | POST | `https://telemetry.betterstack.com/api/v2/dashboards/import` | Import pre-configured dashboard |

Authentication: `Authorization: Bearer $TOKEN` (Better Stack API token, not source token).

## Dashboard Layout

### Section 1 — Token Summary (4 stat cards)
- Total tokens | Input tokens | Output tokens | Cache read tokens

### Section 2 — Token Details (2 charts)
- Token distribution by type (donut chart)
- Tokens by model (line chart)

### Section 3 — Cost
- Total cost over time (bar chart)

### Section 4 — Usage
- Sessions per day (bar chart)
- Lines of code modified (line chart)
- Commits & PRs (bar chart)
- Active time (line chart)
- API error rate (line chart)

## Settings.json Merge Logic

1. Read `~/.claude/settings.json` (or start with `{}`)
2. Ensure `"env"` key exists
3. Add/overwrite only OTEL-related keys:
   - `CLAUDE_CODE_ENABLE_TELEMETRY=1`
   - `OTEL_METRICS_EXPORTER=otlp`
   - `OTEL_LOGS_EXPORTER=otlp`
   - `OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`
   - `OTEL_EXPORTER_OTLP_ENDPOINT=<from source>`
   - `OTEL_EXPORTER_OTLP_HEADERS=Authorization=Bearer <source token>`
   - `OTEL_LOG_USER_PROMPTS=<0 or 1>`
   - `OTEL_LOG_TOOL_DETAILS=<0 or 1>`
4. Preserve all other keys
5. Write back with JSON formatting

## Dependencies

- `@clack/prompts` — terminal UI
- Bun native `fetch` — HTTP calls (no axios/node-fetch needed)

## Future (not v1)

- Team/org support (global API tokens, multi-user)
- Binary distribution (`bun build --compile` + curl install)
- Uninstall/reset command
- Dashboard update/sync command

## Research Sources

- [Create a source API](https://betterstack.com/docs/logs/api/create-a-source/)
- [Create a metric API](https://betterstack.com/docs/logs/api/creating-a-metric/)
- [Import a dashboard API](https://betterstack.com/docs/logs/api/dashboards/import/)
- [Export a dashboard API](https://betterstack.com/docs/logs/api/dashboards/export/)
- [Dashboard templates](https://betterstack.com/docs/logs/api/dashboards/list/)
- [Telemetry API getting started](https://betterstack.com/docs/logs/api/getting-started/)
