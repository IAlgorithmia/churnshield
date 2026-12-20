import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "@/lib/api-client";

describe("api.uploadDataset validation errors", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("preserves structured row errors from failed upload responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: {
        message: "No valid data rows were found.",
        rowErrors: [{ lineNumber: 2, errors: ["mrr: Expected number"] }]
      }
    }), {
      status: 422,
      headers: { "Content-Type": "application/json" }
    })));

    const error = await api.uploadDataset(new FormData()).catch((value: unknown) => value);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      rowErrors: [{ lineNumber: 2, errors: ["mrr: Expected number"] }]
    });
  });
});
