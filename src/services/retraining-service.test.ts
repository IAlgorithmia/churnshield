import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { findLatestModelVersion } from "@/repositories/retraining-repository";
import { runRetraining } from "@/services/retraining-service";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    modelVersion: { create: vi.fn() },
    retrainingRun: { create: vi.fn(), update: vi.fn() }
  }
}));

vi.mock("@/repositories/retraining-repository", () => ({
  findLatestModelVersion: vi.fn(),
  listRetrainingRuns: vi.fn()
}));

vi.mock("@/services/audit-service", () => ({
  writeAuditEvent: vi.fn()
}));

describe("runRetraining", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(findLatestModelVersion).mockResolvedValue(null);
    vi.mocked(prisma.modelVersion.create).mockResolvedValue({
      id: "model-1",
      organizationId: "org-1",
      version: "temporal-xgb-v1",
      samplingStrategy: "SMOTE-ENN minority cleanup metadata",
      lossStrategy: "custom_loss_weighted_recall",
      minAccuracy: 0.85,
      createdAt: new Date("2026-01-01T00:00:00.000Z")
    });
    vi.mocked(prisma.retrainingRun.create).mockResolvedValue({
      id: "retrain-1",
      organizationId: "org-1",
      modelVersionId: "model-1",
      trainWindowStart: "2025-12",
      trainWindowEnd: "2026-04",
      validationWindowStart: "2026-05",
      validationWindowEnd: "2026-05",
      accuracy: 0,
      precision: 0,
      recall: 0,
      prAuc: 0,
      passedAccuracyFloor: false,
      status: "queued",
      currentStep: "data_extraction",
      progress: 10,
      logs: "",
      createdAt: new Date("2026-01-01T00:00:00.000Z")
    });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  it("persists a new run as queued while returning its running state to the caller", async () => {
    const result = await runRetraining("org-1", "user-1");

    expect(prisma.retrainingRun.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "queued" })
      })
    );
    expect(result).toMatchObject({
      runId: "retrain-1",
      status: "running",
      currentStep: "data_extraction",
      progress: 10
    });
  });
});
