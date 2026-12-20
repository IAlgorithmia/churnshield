import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { DatasetCsvValidationError } from "@/services/dataset-validation";

const { processDatasetUpload } = vi.hoisted(() => ({
  processDatasetUpload: vi.fn()
}));

vi.mock("@/lib/auth", () => ({
  assertRole: vi.fn(),
  getSession: vi.fn().mockResolvedValue({
    organization: { id: "org-test" },
    user: { id: "user-test" }
  })
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn().mockReturnValue(true),
  rateLimitKey: vi.fn().mockReturnValue("upload-test")
}));

vi.mock("@/services/dataset-service", () => ({
  processDatasetUpload
}));

import { POST } from "@/app/api/datasets/upload/route";

function makeRequest() {
  const formData = new FormData();
  formData.set("file", new File(["customer_id"], "customers.csv", { type: "text/csv" }));
  return new NextRequest("http://localhost/api/datasets/upload", {
    method: "POST",
    body: formData
  });
}

describe("POST /api/datasets/upload row validation report", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns quarantined row details when valid rows were processed", async () => {
    processDatasetUpload.mockResolvedValue({
      datasetId: "dataset-test",
      rowCount: 1,
      quarantinedCount: 1,
      rowErrors: [{ lineNumber: 3, errors: ["mrr: Expected number"] }],
      scoringRunId: "scoring-test"
    });

    const response = await POST(makeRequest());

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      rowCount: 1,
      quarantinedCount: 1,
      rowErrors: [{ lineNumber: 3, errors: ["mrr: Expected number"] }]
    });
  });

  it("returns row details when every data row is invalid", async () => {
    processDatasetUpload.mockRejectedValue(new DatasetCsvValidationError(
      "No valid data rows were found; the upload was not saved.",
      422,
      [{ lineNumber: 2, errors: ["segment: Invalid enum value"] }]
    ));

    const response = await POST(makeRequest());

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toMatchObject({
      error: {
        message: "No valid data rows were found; the upload was not saved.",
        rowErrors: [{ lineNumber: 2, errors: ["segment: Invalid enum value"] }]
      }
    });
  });
});
