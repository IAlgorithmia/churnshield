import type { FeatureSnapshot } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { invalidateCache } from "@/lib/cache";
import { listDatasets } from "@/repositories/dataset-repository";
import { writeAuditEvent } from "@/services/audit-service";
import { DatasetCsvValidationError, validateDatasetCsv } from "@/services/dataset-validation";
import { churnProbability, crossSellScore, explanationSummaries, riskTier } from "@/services/scoring-service";

export { listDatasets };

export async function processDatasetUpload(input: {
  organizationId: string;
  actorId: string;
  name: string;
  fileName: string;
  fileText: string;
}) {
  const validation = validateDatasetCsv(input.fileText);
  if (!validation.validRows.length) {
    throw new DatasetCsvValidationError(
      "No valid data rows were found; the upload was not saved.",
      422,
      validation.quarantinedRows
    );
  }

  const dataset = await prisma.dataset.create({
    data: {
      id: `dataset-${randomUUID()}`,
      organizationId: input.organizationId,
      name: input.name,
      status: "uploaded",
      rowCount: validation.validRows.length,
      uploadedById: input.actorId
    }
  });

  await writeAuditEvent({
    organizationId: input.organizationId,
    actorId: input.actorId,
    eventType: "dataset_uploaded",
    entityType: "dataset",
    entityId: dataset.id,
    metadata: {
      rowCount: validation.validRows.length,
      quarantinedCount: validation.quarantinedRows.length,
      fileName: input.fileName
    }
  });

  let modelVersion = await prisma.modelVersion.findFirst({
    where: { organizationId: input.organizationId },
    orderBy: { createdAt: "desc" }
  });
  if (!modelVersion) {
    modelVersion = await prisma.modelVersion.create({
      data: {
        id: `model-${randomUUID()}`,
        organizationId: input.organizationId,
        version: "temporal-xgb-v1",
        samplingStrategy: "SMOTE-ENN minority cleanup metadata",
        lossStrategy: "custom_loss_weighted_recall",
        minAccuracy: 0.85
      }
    });
  }

  const processedItems: Array<{
    customer: { id: string; segment: string };
    snapshot: FeatureSnapshot;
    probability: number;
  }> = [];

  for (const row of validation.validRows) {
    let customer = await prisma.customer.findFirst({
      where: {
        organizationId: input.organizationId,
        externalId: row.customerId
      }
    });

    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          id: `cust-${randomUUID()}`,
          organizationId: input.organizationId,
          externalId: row.customerId,
          name: row.customerName,
          segment: row.segment,
          mrr: row.mrr,
          status: "active"
        }
      });
    } else {
      customer = await prisma.customer.update({
        where: { id: customer.id },
        data: {
          name: row.customerName,
          segment: row.segment,
          mrr: row.mrr
        }
      });
    }

    const snapshotMonth = row.snapshotMonth;

    let snapshot = await prisma.featureSnapshot.findFirst({
      where: { customerId: customer.id, snapshotMonth }
    });

    const snapshotData = {
      organizationId: input.organizationId,
      datasetId: dataset.id,
      customerId: customer.id,
      snapshotMonth,
      usage30d: row.usage30d,
      usageDeltaPct: row.usageDeltaPct,
      supportTickets30d: row.supportTickets30d,
      nps: row.nps,
      tenureMonths: row.tenureMonths,
      paymentFailures90d: row.paymentFailures90d
    };

    if (!snapshot) {
      snapshot = await prisma.featureSnapshot.create({
        data: { id: `snap-${randomUUID()}`, ...snapshotData }
      });
    } else {
      snapshot = await prisma.featureSnapshot.update({
        where: { id: snapshot.id },
        data: snapshotData
      });
    }

    processedItems.push({
      customer,
      snapshot,
      probability: churnProbability(snapshot)
    });
  }

  processedItems.sort((a, b) => b.probability - a.probability);
  const topRiskCutoff = Math.max(1, Math.ceil(processedItems.length * 0.05));

  const scoringRun = await prisma.scoringRun.create({
    data: {
      id: `scoring-${randomUUID()}`,
      organizationId: input.organizationId,
      datasetId: dataset.id,
      modelVersionId: modelVersion.id,
      status: "completed"
    }
  });

  for (let i = 0; i < processedItems.length; i++) {
    const item = processedItems[i];
    const isTopRisk = i < topRiskCutoff;
    const tier = riskTier(item.probability);

    const score = await prisma.score.create({
      data: {
        id: `score-${randomUUID()}`,
        organizationId: input.organizationId,
        scoringRunId: scoringRun.id,
        customerId: item.customer.id,
        churnProbability: item.probability,
        riskTier: tier,
        isTopRisk,
        confidence: Number((0.78 + Math.min(0.14, item.snapshot.tenureMonths / 300)).toFixed(2))
      }
    });

    const explanations = explanationSummaries(item.snapshot);
    await prisma.explanation.createMany({
      data: explanations.map((exp) => ({
        id: `explain-${randomUUID()}`,
        scoreId: score.id,
        feature: exp.feature,
        direction: exp.direction,
        magnitude: exp.magnitude,
        summary: exp.summary
      }))
    });

    const csScore = crossSellScore({
      churnProbability: item.probability,
      usageDeltaPct: item.snapshot.usageDeltaPct,
      tenureMonths: item.snapshot.tenureMonths,
      paymentFailures90d: item.snapshot.paymentFailures90d
    });
    const rules = ["usage_maturity", "segment_fit"];
    if (item.probability >= 0.8) {
      rules.push("save_before_expand");
    } else {
      rules.push("low_billing_friction");
    }

    await prisma.recommendation.create({
      data: {
        id: `rec-${randomUUID()}`,
        organizationId: input.organizationId,
        scoreId: score.id,
        customerId: item.customer.id,
        product: item.customer.segment === "enterprise" ? "Enterprise Insights Pack" : "Automation Add-on",
        score: csScore,
        rulesFired: JSON.stringify(rules),
        status: "open"
      }
    });
  }

  await prisma.dataset.update({
    where: { id: dataset.id },
    data: { status: "processed" }
  });

  await writeAuditEvent({
    organizationId: input.organizationId,
    actorId: input.actorId,
    eventType: "dataset_processed",
    entityType: "dataset",
    entityId: dataset.id,
    metadata: { scoringRunId: scoringRun.id, scoredAccountsCount: processedItems.length }
  });

  invalidateCache(`dashboard:${input.organizationId}`);

  return {
    datasetId: dataset.id,
    rowCount: validation.validRows.length,
    quarantinedCount: validation.quarantinedRows.length,
    rowErrors: validation.quarantinedRows,
    scoringRunId: scoringRun.id
  };
}
