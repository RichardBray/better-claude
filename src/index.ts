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
