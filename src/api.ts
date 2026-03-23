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
