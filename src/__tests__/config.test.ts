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
