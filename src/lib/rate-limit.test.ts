import { describe, expect, it } from "vitest";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";

describe("rate-limit", () => {
  it("allows requests within limit", () => {
    const key = rateLimitKey("org-test", "upload-test-" + Date.now());
    expect(checkRateLimit(key, 3, 60_000)).toBe(true);
    expect(checkRateLimit(key, 3, 60_000)).toBe(true);
    expect(checkRateLimit(key, 3, 60_000)).toBe(true);
  });

  it("blocks requests over limit", () => {
    const key = rateLimitKey("org-test", "upload-block-" + Date.now());
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(false);
  });
});
