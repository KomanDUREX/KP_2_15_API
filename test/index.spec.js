import { SELF } from "cloudflare:test";
import { describe, it, expect } from "vitest";
describe("TaskFlow Worker", () => {
  it("serves the health check without secrets", async () => {
    const response = await SELF.fetch("http://example.com/api/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("rejects requests without a session", async () => {
    const response = await SELF.fetch("http://example.com/api/tasks");
    expect(response.status).toBe(401);
  });
});