# better-claude Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a CLI wizard that sets up Claude Code telemetry with Better Stack — creating a source, configuring settings, and importing an analytics dashboard.

**Architecture:** Modular TypeScript CLI with 4 modules: `cli.ts` (prompts), `api.ts` (Better Stack API), `config.ts` (settings.json management), `dashboard.ts` (dashboard template). Entry point `index.ts` orchestrates the flow.

**Tech Stack:** Bun, TypeScript, @clack/prompts, Better Stack Telemetry API, native fetch.

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `src/index.ts`

**Step 1: Create package.json**

```json
{
  "name": "better-claude",
  "version": "0.1.0",
  "description": "CLI wizard to set up Claude Code analytics with Better Stack",
  "type": "module",
  "bin": {
    "better-claude": "./src/index.ts"
  },
  "scripts": {
    "start": "bun run src/index.ts",
    "build": "bun build --compile src/index.ts --outfile better-claude"
  },
  "dependencies": {
    "@clack/prompts": "^0.10"
  },
  "devDependencies": {
    "@types/bun": "latest",
    "typescript": "^5"
  }
}
```

**Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "esModuleInterop": true,
    "outDir": "dist",
    "rootDir": "src",
    "types": ["bun-types"]
  },
  "include": ["src"]
}
```

**Step 3: Create stub entry point**

```typescript
// src/index.ts
#!/usr/bin/env bun

console.log("better-claude - coming soon");
```

**Step 4: Install dependencies**

Run: `cd /Users/robray/better-claude && bun install`
Expected: lockfile created, node_modules populated

**Step 5: Verify it runs**

Run: `bun run src/index.ts`
Expected: prints "better-claude - coming soon"

**Step 6: Commit**

```bash
git add package.json tsconfig.json src/index.ts bun.lock
git commit -m "feat: scaffold better-claude project"
```

---

### Task 2: Better Stack API Client

**Files:**
- Create: `src/api.ts`
- Create: `src/__tests__/api.test.ts`

**Step 1: Write the failing test**

```typescript
// src/__tests__/api.test.ts
import { describe, it, expect, mock, beforeEach } from "bun:test";
import { BetterStackAPI } from "../api";

describe("BetterStackAPI", () => {
  let api: BetterStackAPI;

  beforeEach(() => {
    api = new BetterStackAPI("test-api-token");
  });

  describe("createSource", () => {
    it("sends correct request to create a source", async () => {
      const mockResponse = {
        data: {
          id: "123",
          attributes: {
            name: "Claude Code Telemetry",
            token: "source-token-abc",
            ingesting_host: "https://s123.eu-fsn-3.betterstackdata.com",
          },
        },
      };

      globalThis.fetch = mock(() =>
        Promise.resolve(new Response(JSON.stringify(mockResponse), { status: 200 }))
      );

      const result = await api.createSource("Claude Code Telemetry");

      expect(fetch).toHaveBeenCalledWith(
        "https://telemetry.betterstack.com/api/v1/sources",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: "Bearer test-api-token",
            "Content-Type": "application/json",
          }),
        })
      );

      expect(result.token).toBe("source-token-abc");
      expect(result.endpoint).toBe("https://s123.eu-fsn-3.betterstackdata.com");
      expect(result.id).toBe("123");
    });
  });

  describe("createMetric", () => {
    it("sends correct request to create a metric", async () => {
      const mockResponse = {
        data: { id: "456", attributes: { name: "duration_ms" } },
      };

      globalThis.fetch = mock(() =>
        Promise.resolve(new Response(JSON.stringify(mockResponse), { status: 201 }))
      );

      await api.createMetric("123", {
        name: "duration_ms",
        sql_expression: "JSONExtract(body, 'duration', 'Float64')",
        type: "float64_delta",
        aggregations: ["avg", "sum"],
      });

      expect(fetch).toHaveBeenCalledWith(
        "https://telemetry.betterstack.com/api/v2/sources/123/metrics",
        expect.objectContaining({ method: "POST" })
      );
    });
  });

  describe("importDashboard", () => {
    it("sends correct request to import a dashboard", async () => {
      const mockResponse = {
        data: {
          id: "789",
          type: "dashboard",
          attributes: { name: "Claude Code Analytics" },
        },
      };

      globalThis.fetch = mock(() =>
        Promise.resolve(new Response(JSON.stringify(mockResponse), { status: 201 }))
      );

      const dashboardData = { charts: [], sections: [] };
      const result = await api.importDashboard("Claude Code Analytics", dashboardData);

      expect(fetch).toHaveBeenCalledWith(
        "https://telemetry.betterstack.com/api/v2/dashboards/import",
        expect.objectContaining({ method: "POST" })
      );
      expect(result.id).toBe("789");
    });
  });

  describe("error handling", () => {
    it("throws on non-OK response", async () => {
      globalThis.fetch = mock(() =>
        Promise.resolve(new Response("Unauthorized", { status: 401 }))
      );

      expect(api.createSource("test")).rejects.toThrow();
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd /Users/robray/better-claude && bun test src/__tests__/api.test.ts`
Expected: FAIL — module `../api` not found

**Step 3: Write implementation**

```typescript
// src/api.ts
const BASE_URL = "https://telemetry.betterstack.com";

interface SourceResult {
  id: string;
  token: string;
  endpoint: string;
}

interface MetricInput {
  name: string;
  sql_expression: string;
  type: "string_low_cardinality" | "int64_delta" | "float64_delta" | "datetime64_delta" | "boolean";
  aggregations?: string[];
}

interface DashboardResult {
  id: string;
  name: string;
}

export class BetterStackAPI {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.token}`,
      "Content-Type": "application/json",
    };
  }

  private async request(method: string, path: string, body?: unknown): Promise<unknown> {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: this.headers(),
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Better Stack API error (${res.status}): ${text}`);
    }

    return res.json();
  }

  async createSource(name: string): Promise<SourceResult> {
    const data = await this.request("POST", "/api/v1/sources", {
      name,
      platform: "http",
    }) as { data: { id: string; attributes: { token: string; ingesting_host: string } } };

    return {
      id: data.data.id,
      token: data.data.attributes.token,
      endpoint: data.data.attributes.ingesting_host,
    };
  }

  async createMetric(sourceId: string, metric: MetricInput): Promise<void> {
    await this.request("POST", `/api/v2/sources/${sourceId}/metrics`, metric);
  }

  async importDashboard(name: string, dashboardData: unknown): Promise<DashboardResult> {
    const data = await this.request("POST", "/api/v2/dashboards/import", {
      name,
      data: dashboardData,
    }) as { data: { id: string; attributes: { name: string } } };

    return {
      id: data.data.id,
      name: data.data.attributes.name,
    };
  }
}
```

**Step 4: Run tests to verify they pass**

Run: `cd /Users/robray/better-claude && bun test src/__tests__/api.test.ts`
Expected: all tests PASS

**Step 5: Commit**

```bash
git add src/api.ts src/__tests__/api.test.ts
git commit -m "feat: add Better Stack API client"
```

---

### Task 3: Settings.json Config Manager

**Files:**
- Create: `src/config.ts`
- Create: `src/__tests__/config.test.ts`

**Step 1: Write the failing test**

```typescript
// src/__tests__/config.test.ts
import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { readSettings, mergeSettings, writeSettings } from "../config";
import { mkdtemp, rm, writeFile, readFile } from "fs/promises";
import { join } from "path";
import { tmpdir } from "os";

describe("config", () => {
  let tempDir: string;
  let settingsPath: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "better-claude-test-"));
    settingsPath = join(tempDir, "settings.json");
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true });
  });

  describe("readSettings", () => {
    it("returns empty object when file doesn't exist", async () => {
      const result = await readSettings(settingsPath);
      expect(result).toEqual({});
    });

    it("reads existing settings", async () => {
      await writeFile(settingsPath, JSON.stringify({ env: { FOO: "bar" } }));
      const result = await readSettings(settingsPath);
      expect(result).toEqual({ env: { FOO: "bar" } });
    });
  });

  describe("mergeSettings", () => {
    it("adds env to empty settings", () => {
      const result = mergeSettings({}, {
        CLAUDE_CODE_ENABLE_TELEMETRY: "1",
        OTEL_METRICS_EXPORTER: "otlp",
      });
      expect(result.env.CLAUDE_CODE_ENABLE_TELEMETRY).toBe("1");
      expect(result.env.OTEL_METRICS_EXPORTER).toBe("otlp");
    });

    it("preserves existing non-env keys", () => {
      const result = mergeSettings(
        { preferredNotifChannel: "terminal" },
        { CLAUDE_CODE_ENABLE_TELEMETRY: "1" }
      );
      expect(result.preferredNotifChannel).toBe("terminal");
      expect(result.env.CLAUDE_CODE_ENABLE_TELEMETRY).toBe("1");
    });

    it("preserves existing env keys not being set", () => {
      const result = mergeSettings(
        { env: { EXISTING_VAR: "keep" } },
        { CLAUDE_CODE_ENABLE_TELEMETRY: "1" }
      );
      expect(result.env.EXISTING_VAR).toBe("keep");
      expect(result.env.CLAUDE_CODE_ENABLE_TELEMETRY).toBe("1");
    });

    it("overwrites conflicting env keys", () => {
      const result = mergeSettings(
        { env: { CLAUDE_CODE_ENABLE_TELEMETRY: "0" } },
        { CLAUDE_CODE_ENABLE_TELEMETRY: "1" }
      );
      expect(result.env.CLAUDE_CODE_ENABLE_TELEMETRY).toBe("1");
    });
  });

  describe("writeSettings", () => {
    it("writes formatted JSON", async () => {
      await writeSettings(settingsPath, { env: { FOO: "bar" } });
      const content = await readFile(settingsPath, "utf-8");
      expect(JSON.parse(content)).toEqual({ env: { FOO: "bar" } });
      expect(content).toContain("\n"); // formatted, not minified
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd /Users/robray/better-claude && bun test src/__tests__/config.test.ts`
Expected: FAIL — module `../config` not found

**Step 3: Write implementation**

```typescript
// src/config.ts
import { readFile, writeFile, mkdir } from "fs/promises";
import { dirname } from "path";
import { homedir } from "os";
import { join } from "path";

export const DEFAULT_SETTINGS_PATH = join(homedir(), ".claude", "settings.json");

export async function readSettings(path: string = DEFAULT_SETTINGS_PATH): Promise<Record<string, unknown>> {
  try {
    const content = await readFile(path, "utf-8");
    return JSON.parse(content);
  } catch {
    return {};
  }
}

export function mergeSettings(
  existing: Record<string, unknown>,
  newEnvVars: Record<string, string>
): Record<string, unknown> {
  const existingEnv = (existing.env ?? {}) as Record<string, string>;
  return {
    ...existing,
    env: {
      ...existingEnv,
      ...newEnvVars,
    },
  };
}

export async function writeSettings(
  path: string = DEFAULT_SETTINGS_PATH,
  settings: Record<string, unknown>
): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(settings, null, 2) + "\n");
}

export function buildEnvVars(opts: {
  endpoint: string;
  sourceToken: string;
  logPrompts: boolean;
  logToolDetails: boolean;
}): Record<string, string> {
  return {
    CLAUDE_CODE_ENABLE_TELEMETRY: "1",
    OTEL_METRICS_EXPORTER: "otlp",
    OTEL_LOGS_EXPORTER: "otlp",
    OTEL_EXPORTER_OTLP_PROTOCOL: "http/protobuf",
    OTEL_EXPORTER_OTLP_ENDPOINT: opts.endpoint,
    OTEL_EXPORTER_OTLP_HEADERS: `Authorization=Bearer ${opts.sourceToken}`,
    OTEL_LOG_USER_PROMPTS: opts.logPrompts ? "1" : "0",
    OTEL_LOG_TOOL_DETAILS: opts.logToolDetails ? "1" : "0",
  };
}
```

**Step 4: Run tests to verify they pass**

Run: `cd /Users/robray/better-claude && bun test src/__tests__/config.test.ts`
Expected: all tests PASS

**Step 5: Commit**

```bash
git add src/config.ts src/__tests__/config.test.ts
git commit -m "feat: add settings.json config manager"
```

---

### Task 4: Dashboard Template

**Files:**
- Create: `src/dashboard.ts`

This task has no tests because it's a static data structure. We'll validate it works when we integration-test the full flow.

**Step 1: Create the dashboard template**

```typescript
// src/dashboard.ts

// Metrics that need to be created on the source before importing the dashboard.
// These extract values from OTLP data for use in dashboard charts.
export const METRICS = [
  {
    name: "token_usage_total",
    sql_expression: "JSONExtractFloat(body, 'value')",
    type: "float64_delta" as const,
    aggregations: ["sum"],
  },
  {
    name: "cost_usage",
    sql_expression: "JSONExtractFloat(body, 'value')",
    type: "float64_delta" as const,
    aggregations: ["sum"],
  },
  {
    name: "session_count",
    sql_expression: "JSONExtractFloat(body, 'value')",
    type: "int64_delta" as const,
    aggregations: ["sum"],
  },
  {
    name: "lines_of_code",
    sql_expression: "JSONExtractFloat(body, 'value')",
    type: "int64_delta" as const,
    aggregations: ["sum"],
  },
  {
    name: "commit_count",
    sql_expression: "JSONExtractFloat(body, 'value')",
    type: "int64_delta" as const,
    aggregations: ["sum"],
  },
  {
    name: "pr_count",
    sql_expression: "JSONExtractFloat(body, 'value')",
    type: "int64_delta" as const,
    aggregations: ["sum"],
  },
  {
    name: "active_time",
    sql_expression: "JSONExtractFloat(body, 'value')",
    type: "float64_delta" as const,
    aggregations: ["sum"],
  },
];

// Dashboard JSON template for import via Better Stack API.
// Chart positions use a 12-column grid. w=3 means 1/4 width, w=6 means half.
// NOTE: The exact sql_query values and chart_type options may need adjustment
// after testing against real OTLP data in Better Stack. The structure matches
// the Better Stack dashboard import API schema.
export function buildDashboardData() {
  return {
    refresh_interval: 60,
    date_range_from: "now-24h",
    date_range_to: "now",
    source_eligibility_sql: null,
    preset: null,
    sections: [
      { name: "Token Summary", y: 0, collapsed: false },
      { name: "Token Details", y: 10, collapsed: false },
      { name: "Cost", y: 24, collapsed: false },
      { name: "Usage", y: 36, collapsed: false },
    ],
    charts: [
      // Section 1: Token Summary — 4 stat cards
      {
        chart_type: "line_chart",
        name: "Total tokens",
        x: 0, y: 1, w: 3, h: 8,
        settings: { unit: "number" },
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT {{time}} as time, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.token.usage' GROUP BY time",
        }],
        chart_alerts: [],
      },
      {
        chart_type: "line_chart",
        name: "Input tokens",
        x: 3, y: 1, w: 3, h: 8,
        settings: { unit: "number" },
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT {{time}} as time, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.token.usage' AND JSONExtractString(attributes, 'token_type') = 'input' GROUP BY time",
        }],
        chart_alerts: [],
      },
      {
        chart_type: "line_chart",
        name: "Output tokens",
        x: 6, y: 1, w: 3, h: 8,
        settings: { unit: "number" },
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT {{time}} as time, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.token.usage' AND JSONExtractString(attributes, 'token_type') = 'output' GROUP BY time",
        }],
        chart_alerts: [],
      },
      {
        chart_type: "line_chart",
        name: "Cache read tokens",
        x: 9, y: 1, w: 3, h: 8,
        settings: { unit: "number" },
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT {{time}} as time, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.token.usage' AND JSONExtractString(attributes, 'token_type') = 'cacheRead' GROUP BY time",
        }],
        chart_alerts: [],
      },

      // Section 2: Token Details
      {
        chart_type: "pie_chart",
        name: "Token distribution by type",
        x: 0, y: 11, w: 6, h: 12,
        settings: {},
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT JSONExtractString(attributes, 'token_type') as name, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.token.usage' GROUP BY name",
        }],
        chart_alerts: [],
      },
      {
        chart_type: "line_chart",
        name: "Tokens by model",
        x: 6, y: 11, w: 6, h: 12,
        settings: { unit: "number" },
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT {{time}} as time, JSONExtractString(attributes, 'model') as series, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.token.usage' GROUP BY time, series",
        }],
        chart_alerts: [],
      },

      // Section 3: Cost
      {
        chart_type: "bar_chart",
        name: "Total cost over time",
        x: 0, y: 25, w: 6, h: 10,
        settings: { unit: "usd" },
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT {{time}} as time, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.cost.usage' GROUP BY time",
        }],
        chart_alerts: [],
      },

      // Section 4: Usage
      {
        chart_type: "bar_chart",
        name: "Sessions per day",
        x: 0, y: 37, w: 4, h: 10,
        settings: { unit: "number" },
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT {{time}} as time, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.session.count' GROUP BY time",
        }],
        chart_alerts: [],
      },
      {
        chart_type: "line_chart",
        name: "Lines of code modified",
        x: 4, y: 37, w: 4, h: 10,
        settings: { unit: "number" },
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT {{time}} as time, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.lines_of_code.count' GROUP BY time",
        }],
        chart_alerts: [],
      },
      {
        chart_type: "bar_chart",
        name: "Commits & PRs",
        x: 8, y: 37, w: 4, h: 10,
        settings: { unit: "number" },
        chart_queries: [
          {
            query_type: "sql_expression",
            sql_query: "SELECT {{time}} as time, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.commit.count' GROUP BY time",
          },
          {
            query_type: "sql_expression",
            sql_query: "SELECT {{time}} as time, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.pull_request.count' GROUP BY time",
          },
        ],
        chart_alerts: [],
      },
      {
        chart_type: "line_chart",
        name: "Active time",
        x: 0, y: 48, w: 6, h: 10,
        settings: { unit: "seconds" },
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT {{time}} as time, sum(JSONExtractFloat(body, 'value')) as value FROM logs WHERE message = 'claude_code.active_time.total' GROUP BY time",
        }],
        chart_alerts: [],
      },
      {
        chart_type: "line_chart",
        name: "API error rate",
        x: 6, y: 48, w: 6, h: 10,
        settings: { unit: "number" },
        chart_queries: [{
          query_type: "sql_expression",
          sql_query: "SELECT {{time}} as time, count(*) as value FROM logs WHERE message = 'claude_code.api_error' GROUP BY time",
        }],
        chart_alerts: [],
      },
    ],
  };
}
```

**Step 2: Verify it compiles**

Run: `cd /Users/robray/better-claude && bun build src/dashboard.ts --no-bundle`
Expected: compiles without errors

**Step 3: Commit**

```bash
git add src/dashboard.ts
git commit -m "feat: add dashboard template with chart definitions"
```

---

### Task 5: Interactive CLI Prompts

**Files:**
- Create: `src/cli.ts`

**Step 1: Write the CLI prompts module**

```typescript
// src/cli.ts
import * as p from "@clack/prompts";

export interface WizardAnswers {
  apiToken: string;
  hasExistingSource: boolean;
  sourceToken?: string;
  sourceEndpoint?: string;
  logPrompts: boolean;
  logToolDetails: boolean;
}

export async function runWizard(): Promise<WizardAnswers | null> {
  p.intro("better-claude — Claude Code Analytics Setup");

  // Step 1: API Token
  const envToken = process.env.BETTERSTACK_API_TOKEN;
  let apiToken: string;

  if (envToken) {
    p.log.info("Found BETTERSTACK_API_TOKEN in environment.");
    apiToken = envToken;
  } else {
    const tokenInput = await p.password({
      message: "Enter your Better Stack API token (from betterstack.com/settings/api-tokens):",
    });
    if (p.isCancel(tokenInput)) {
      p.cancel("Setup cancelled.");
      return null;
    }
    apiToken = tokenInput;
  }

  // Step 2: Source setup
  const hasExisting = await p.confirm({
    message: "Do you have an existing Better Stack telemetry source?",
    initialValue: false,
  });
  if (p.isCancel(hasExisting)) {
    p.cancel("Setup cancelled.");
    return null;
  }

  let sourceToken: string | undefined;
  let sourceEndpoint: string | undefined;

  if (hasExisting) {
    const token = await p.text({
      message: "Enter your source token:",
      placeholder: "your-source-token",
    });
    if (p.isCancel(token)) {
      p.cancel("Setup cancelled.");
      return null;
    }
    sourceToken = token;

    const endpoint = await p.text({
      message: "Enter your source endpoint URL:",
      placeholder: "https://s1234567.eu-fsn-3.betterstackdata.com",
    });
    if (p.isCancel(endpoint)) {
      p.cancel("Setup cancelled.");
      return null;
    }
    sourceEndpoint = endpoint;
  }

  // Step 3: Privacy — prompts
  const logPrompts = await p.confirm({
    message: "Include full prompt text in telemetry? (default: redacted for privacy)",
    initialValue: false,
  });
  if (p.isCancel(logPrompts)) {
    p.cancel("Setup cancelled.");
    return null;
  }

  // Step 4: Privacy — tool details
  const logToolDetails = await p.confirm({
    message: "Include tool usage details in telemetry? (default: redacted for privacy)",
    initialValue: false,
  });
  if (p.isCancel(logToolDetails)) {
    p.cancel("Setup cancelled.");
    return null;
  }

  return {
    apiToken,
    hasExistingSource: hasExisting,
    sourceToken,
    sourceEndpoint,
    logPrompts,
    logToolDetails,
  };
}

export async function confirmSettings(envVars: Record<string, string>): Promise<boolean> {
  p.log.info("The following will be added to ~/.claude/settings.json:");
  for (const [key, value] of Object.entries(envVars)) {
    const displayValue = key === "OTEL_EXPORTER_OTLP_HEADERS" ? "Authorization=Bearer ***" : value;
    p.log.message(`  ${key}=${displayValue}`);
  }

  const confirmed = await p.confirm({
    message: "Proceed with these settings?",
    initialValue: true,
  });

  if (p.isCancel(confirmed)) {
    p.cancel("Setup cancelled.");
    return false;
  }

  return confirmed;
}
```

**Step 2: Verify it compiles**

Run: `cd /Users/robray/better-claude && bun build src/cli.ts --no-bundle`
Expected: compiles without errors

**Step 3: Commit**

```bash
git add src/cli.ts
git commit -m "feat: add interactive CLI wizard prompts"
```

---

### Task 6: Wire Up Entry Point

**Files:**
- Modify: `src/index.ts`

**Step 1: Write the orchestrator**

```typescript
// src/index.ts
#!/usr/bin/env bun

import * as p from "@clack/prompts";
import { runWizard, confirmSettings } from "./cli";
import { BetterStackAPI } from "./api";
import { readSettings, mergeSettings, writeSettings, buildEnvVars, DEFAULT_SETTINGS_PATH } from "./config";
import { buildDashboardData } from "./dashboard";

async function main() {
  const answers = await runWizard();
  if (!answers) return;

  const api = new BetterStackAPI(answers.apiToken);

  // Source setup
  let sourceToken: string;
  let sourceEndpoint: string;
  let sourceId: string | undefined;

  if (answers.hasExistingSource) {
    sourceToken = answers.sourceToken!;
    sourceEndpoint = answers.sourceEndpoint!;
  } else {
    const s = p.spinner();
    s.start("Creating Better Stack source...");
    try {
      const source = await api.createSource("Claude Code Telemetry");
      sourceToken = source.token;
      sourceEndpoint = source.endpoint;
      sourceId = source.id;
      s.stop("Source created.");
    } catch (err) {
      s.stop("Failed to create source.");
      p.log.error(err instanceof Error ? err.message : String(err));
      return;
    }
  }

  // Build env vars and confirm
  const envVars = buildEnvVars({
    endpoint: sourceEndpoint,
    sourceToken,
    logPrompts: answers.logPrompts,
    logToolDetails: answers.logToolDetails,
  });

  const confirmed = await confirmSettings(envVars);
  if (!confirmed) return;

  // Merge settings
  const s2 = p.spinner();
  s2.start("Updating ~/.claude/settings.json...");
  try {
    const existing = await readSettings();
    const merged = mergeSettings(existing, envVars);
    await writeSettings(DEFAULT_SETTINGS_PATH, merged);
    s2.stop("Settings updated.");
  } catch (err) {
    s2.stop("Failed to update settings.");
    p.log.error(err instanceof Error ? err.message : String(err));
    return;
  }

  // Create dashboard
  const s3 = p.spinner();
  s3.start("Creating analytics dashboard...");
  try {
    const dashboardData = buildDashboardData();
    const dashboard = await api.importDashboard("Claude Code Analytics Dashboard", dashboardData);
    s3.stop("Dashboard created.");

    p.outro(
      `Setup complete!\n\n` +
      `  Dashboard: https://telemetry.betterstack.com/team/0/dashboards/${dashboard.id}\n` +
      `  Next step: Restart Claude Code to start sending telemetry.\n\n` +
      `  You can customize your dashboard at any time in Better Stack.`
    );
  } catch (err) {
    s3.stop("Failed to create dashboard.");
    p.log.error(err instanceof Error ? err.message : String(err));
  }
}

main();
```

**Step 2: Verify it compiles**

Run: `cd /Users/robray/better-claude && bun build src/index.ts --no-bundle`
Expected: compiles without errors

**Step 3: Commit**

```bash
git add src/index.ts
git commit -m "feat: wire up wizard entry point"
```

---

### Task 7: Manual End-to-End Test

**Files:** None (testing only)

**Step 1: Run the wizard**

Run: `cd /Users/robray/better-claude && BETTERSTACK_API_TOKEN=<your-token> bun run src/index.ts`

**Step 2: Walk through each prompt**

- Verify API token is detected from env
- Choose "create new source"
- Say No to both privacy questions
- Confirm settings
- Verify dashboard is created

**Step 3: Verify settings.json was updated**

Run: `cat ~/.claude/settings.json`
Expected: OTEL env vars present, existing settings preserved

**Step 4: Verify dashboard exists in Better Stack**

Open the dashboard URL printed by the wizard and confirm charts are visible.

**Step 5: Fix any issues found**

Adjust SQL queries, chart types, or layout as needed based on how real OTLP data appears in Better Stack.

**Step 6: Commit any fixes**

```bash
git add -A
git commit -m "fix: adjust dashboard queries after e2e testing"
```

---

### Task 8: Package for Distribution

**Files:**
- Modify: `package.json`

**Step 1: Update package.json for npm publishing**

Add/verify these fields in `package.json`:

```json
{
  "name": "better-claude",
  "version": "0.1.0",
  "description": "CLI wizard to set up Claude Code analytics with Better Stack",
  "type": "module",
  "bin": {
    "better-claude": "./src/index.ts"
  },
  "files": ["src"],
  "keywords": ["claude-code", "better-stack", "telemetry", "opentelemetry", "analytics"],
  "license": "MIT"
}
```

**Step 2: Test bunx locally**

Run: `cd /Users/robray && bunx ./better-claude`
Expected: wizard launches

**Step 3: Commit**

```bash
git add package.json
git commit -m "chore: prepare package.json for npm publishing"
```
