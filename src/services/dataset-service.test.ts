import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: {
    dataset: { create: vi.fn(), update: vi.fn() },
    modelVersion: { findFirst: vi.fn(), create: vi.fn() },
    customer: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    featureSnapshot: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    scoringRun: { create: vi.fn() },
    score: { create: vi.fn() },
    explanation: { createMany: vi.fn() },
    recommendation: { create: vi.fn() }
  },
  invalidateCache: vi.fn(),
  writeAuditEvent: vi.fn()
}));

vi.mock("@/lib/prisma", () => ({ prisma: mocks.prisma }));
vi.mock("@/lib/cache", () => ({ invalidateCache: mocks.invalidateCache }));
vi.mock("@/repositories/dataset-repository", () => ({ listDatasets: vi.fn() }));
vi.mock("@/services/audit-service", () => ({ writeAuditEvent: mocks.writeAuditEvent }));

import { processDatasetUpload } from "@/services/dataset-service";

const HEADER = "customer_id,customer_name,segment,mrr,snapshot_month,usage_30d,usage_delta_pct";

function upload(fileText: string) {
  return processDatasetUpload({
    organizationId: "org-test",
    actorId: "user-test",
    name: "Test dataset",
    fileName: "customers.csv",
    fileText
  });
}

describe("processDatasetUpload row quarantine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.dataset.create.mockResolvedValue({ id: "dataset-test" });
    mocks.prisma.dataset.update.mockResolvedValue({ id: "dataset-test" });
    mocks.prisma.modelVersion.findFirst.mockResolvedValue({ id: "model-test" });
    mocks.prisma.customer.findFirst.mockResolvedValue(null);
    mocks.prisma.customer.create.mockResolvedValue({
      id: "customer-valid",
      segment: "smb"
    });
    mocks.prisma.featureSnapshot.findFirst.mockResolvedValue(null);
    mocks.prisma.featureSnapshot.create.mockImplementation(({ data }) => Promise.resolve({
      id: "snapshot-valid",
      ...data
    }));
    mocks.prisma.scoringRun.create.mockResolvedValue({ id: "scoring-test" });
    mocks.prisma.score.create.mockResolvedValue({ id: "score-test" });
    mocks.prisma.explanation.createMany.mockResolvedValue({ count: 3 });
    mocks.prisma.recommendation.create.mockResolvedValue({ id: "recommendation-test" });
    mocks.invalidateCache.mockReturnValue(undefined);
    mocks.writeAuditEvent.mockResolvedValue(undefined);
  });

  it("persists and scores valid rows while returning quarantined line errors", async () => {
    const result = await upload([
      HEADER,
      "cust-valid,Valid Customer,smb,1200,2026-05,300,-18",
      "cust-invalid,Invalid Customer,smb,bad,2026-05,300,0"
    ].join("\n"));

    expect(mocks.prisma.customer.create).toHaveBeenCalledTimes(1);
    expect(mocks.prisma.customer.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ externalId: "cust-valid", mrr: 1200 })
    });
    expect(result).toMatchObject({
      rowCount: 1,
      quarantinedCount: 1,
      rowErrors: [{ lineNumber: 3 }],
      scoringRunId: "scoring-test"
    });
  });

  it("does not create a dataset when every row is quarantined", async () => {
    await expect(upload([
      HEADER,
      "cust-invalid,Invalid Customer,smb,bad,2026-05,300,0"
    ].join("\n"))).rejects.toMatchObject({
      name: "DatasetCsvValidationError",
      status: 422,
      rowErrors: [{ lineNumber: 2 }]
    });

    expect(mocks.prisma.dataset.create).not.toHaveBeenCalled();
  });
});
