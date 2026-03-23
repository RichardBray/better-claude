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
