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
