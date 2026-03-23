# 📊 better-claude

**Get instant visibility into your Claude Code usage.** Better Claude is a CLI wizard that sets up OpenTelemetry analytics with [Better Stack](https://betterstack.com) in under a minute — creating a telemetry source, configuring your Claude Code settings, and importing a pre-built analytics dashboard with token breakdowns, cost tracking, session activity, and more.

## ⚡ Quick Start

```bash
bunx better-claude
```

That's it. The wizard walks you through everything:

1. 🔑 Enter your Better Stack API token
2. 📡 Create a new telemetry source (or connect an existing one)
3. 🔒 Choose your privacy settings
4. ✅ Confirm and apply configuration
5. 📊 Get your dashboard URL

## 📈 What You Get

A pre-configured analytics dashboard with **4 sections** and **12 charts**:

### Token Summary
| Total Tokens | Input Tokens | Output Tokens | Cache Read Tokens |
|:---:|:---:|:---:|:---:|
| 📊 stat card | 📊 stat card | 📊 stat card | 📊 stat card |

### Token Details
- 🍩 **Token distribution by type** — donut chart showing input vs. output vs. cache breakdown
- 📈 **Tokens by model** — line chart tracking usage across different Claude models

### Cost
- 💰 **Total cost over time** — bar chart of your spending trends

### Usage
- 📅 **Sessions per day** — how often you're using Claude Code
- 📝 **Lines of code modified** — productivity tracking
- 🔀 **Commits & PRs** — development output
- ⏱️ **Active time** — time spent in Claude Code sessions
- ⚠️ **API error rate** — monitor reliability

## 🔒 Privacy First

Better Claude asks two privacy questions during setup, both defaulting to **No**:

- **Include full prompt text in telemetry?** — When disabled, prompts are redacted
- **Include tool usage details in telemetry?** — When disabled, tool details are redacted

You stay in control of what data gets sent.

## 🛠️ How It Works

Better Claude configures these environment variables in `~/.claude/settings.json`:

| Variable | Purpose |
|----------|---------|
| `CLAUDE_CODE_ENABLE_TELEMETRY` | Enables Claude Code telemetry |
| `OTEL_METRICS_EXPORTER` | Sets OTLP metrics export |
| `OTEL_LOGS_EXPORTER` | Sets OTLP logs export |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | Uses `http/protobuf` protocol |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Your Better Stack source endpoint |
| `OTEL_EXPORTER_OTLP_HEADERS` | Authorization bearer token |
| `OTEL_LOG_USER_PROMPTS` | Controls prompt text inclusion |
| `OTEL_LOG_TOOL_DETAILS` | Controls tool detail inclusion |

Your existing settings are preserved — only OTEL-related keys are added or updated.

## 📋 Prerequisites

- [Bun](https://bun.sh) runtime installed
- A [Better Stack](https://betterstack.com) account
- A Better Stack API token ([get one here](https://betterstack.com/settings/api-tokens))

> 💡 **Tip:** Set `BETTERSTACK_API_TOKEN` as an environment variable and the wizard will detect it automatically.

## 🏗️ Architecture

```
better-claude/
├── src/
│   ├── index.ts          # Entry point — orchestrates the wizard flow
│   ├── cli.ts            # Interactive prompts (@clack/prompts)
│   ├── api.ts            # Better Stack API client
│   ├── config.ts         # ~/.claude/settings.json read/merge/write
│   ├── dashboard.ts      # Dashboard JSON template with chart definitions
│   └── __tests__/        # Unit tests
│       ├── api.test.ts
│       └── config.test.ts
├── package.json
├── tsconfig.json
└── README.md
```

### API Integrations

| Endpoint | Purpose |
|----------|---------|
| `POST /api/v1/sources` | Create an OTLP telemetry source |
| `POST /api/v2/sources/{id}/metrics` | Create metrics for dashboard charts |
| `POST /api/v2/dashboards/import` | Import the pre-configured dashboard |

### Tech Stack

- **Runtime:** [Bun](https://bun.sh)
- **Language:** TypeScript
- **CLI UI:** [@clack/prompts](https://github.com/bombshell-dev/clack)
- **HTTP:** Bun native `fetch`
- **Platform:** [Better Stack Telemetry API](https://betterstack.com/docs/logs/api/getting-started/)

## 🧪 Development

```bash
# Install dependencies
bun install

# Run the wizard locally
bun run src/index.ts

# Run tests
bun test
```

## 🗺️ Roadmap

- 👥 **Team/org support** — global API tokens, multi-user dashboards
- 📦 **Binary distribution** — `bun build --compile` + curl install script
- 🗑️ **Uninstall command** — cleanly remove telemetry configuration
- 🔄 **Dashboard sync** — update/reset dashboard to latest template

## 📄 License

MIT
