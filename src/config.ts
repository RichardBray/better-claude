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
