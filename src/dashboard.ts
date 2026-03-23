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
