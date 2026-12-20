import { PrismaClient, type Segment } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { hashPassword } from "../src/lib/crypto";

const prisma = new PrismaClient();
const orgId = "org-churnshield";

function id(prefix: string) {
  return `${prefix}-${randomUUID()}`;
}

const verifiedAt = new Date("2026-01-01T00:00:00.000Z");

const userProfiles = [
  { id: "user-admin", name: "Avery Admin", email: "admin@churnshield.test", role: "admin" as const },
  { id: "user-revenue", name: "Rhea Revenue", email: "revenue@churnshield.test", role: "revenue_leader" as const },
  { id: "user-csm", name: "Casey CSM", email: "csm@churnshield.test", role: "csm" as const },
  { id: "user-data", name: "Devon Data", email: "data@churnshield.test", role: "data_scientist" as const }
];

const customers = [
  ["cust-01", "Northstar Analytics", "enterprise", 18400, 0.88, -42, 11, 21, 2],
  ["cust-02", "Cobalt Finch", "mid_market", 8200, 0.74, -31, 7, 18, 1],
  ["cust-03", "Lumen Pantry", "smb", 2400, 0.64, -22, 5, 9, 0],
  ["cust-04", "Signal Orchard", "enterprise", 21100, 0.51, -16, 3, 34, 0],
  ["cust-05", "Juniper Works", "mid_market", 7600, 0.43, -8, 2, 15, 0],
  ["cust-06", "Harbor & Vale", "smb", 1900, 0.31, 6, 1, 7, 0],
  ["cust-07", "Atlas Ledger", "enterprise", 26300, 0.26, 14, 2, 28, 0],
  ["cust-08", "Brightline Labs", "mid_market", 9300, 0.18, 24, 0, 19, 0]
] as const;

async function main() {
  const users = await Promise.all(userProfiles.map(async (user) => ({
    ...user,
    organizationId: orgId,
    passwordHash: await hashPassword("password123"),
    emailVerified: verifiedAt
  })));

  await prisma.auditEvent.deleteMany();
  await prisma.retrainingRun.deleteMany();
  await prisma.action.deleteMany();
  await prisma.recommendation.deleteMany();
  await prisma.explanation.deleteMany();
  await prisma.score.deleteMany();
  await prisma.scoringRun.deleteMany();
  await prisma.featureSnapshot.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.dataset.deleteMany();
  await prisma.modelVersion.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  await prisma.organization.create({ data: { id: orgId, name: "ChurnShield Demo Co." } });
  await prisma.user.createMany({ data: users });

  const dataset = await prisma.dataset.create({
    data: {
      id: "dataset-demo",
      organizationId: orgId,
      name: "May 2026 customer panel",
      status: "processed",
      rowCount: customers.length * 3,
      uploadedById: "user-data"
    }
  });

  const model = await prisma.modelVersion.create({
    data: {
      id: "model-v1",
      organizationId: orgId,
      version: "temporal-xgb-v1-demo",
      samplingStrategy: "SMOTE-ENN minority cleanup metadata",
      lossStrategy: "custom_loss_weighted_recall",
      minAccuracy: 0.85
    }
  });

  const scoringRun = await prisma.scoringRun.create({
    data: {
      id: "scoring-demo",
      organizationId: orgId,
      datasetId: dataset.id,
      modelVersionId: model.id,
      status: "completed"
    }
  });

  const sorted = [...customers].sort((a, b) => b[4] - a[4]);
  const topRiskCutoff = Math.max(1, Math.ceil(customers.length * 0.05));
  const topRiskIds = new Set<string>(sorted.slice(0, topRiskCutoff).map((row) => row[0]));

  for (const [externalId, name, segment, mrr, probability, usageDelta, tickets, tenure, failures] of customers) {
    const customer = await prisma.customer.create({
      data: {
        id: externalId,
        organizationId: orgId,
        externalId,
        name,
        segment: segment as Segment,
        ownerId: "user-csm",
        mrr,
        status: "active"
      }
    });

    for (const month of ["2026-03", "2026-04", "2026-05"]) {
      await prisma.featureSnapshot.create({
        data: {
          id: id("snap"),
          organizationId: orgId,
          datasetId: dataset.id,
          customerId: customer.id,
          snapshotMonth: month,
          usage30d: Math.max(8, Math.round(100 + usageDelta * (month === "2026-05" ? 1 : 0.5))),
          usageDeltaPct: month === "2026-05" ? usageDelta : usageDelta / 2,
          supportTickets30d: tickets,
          nps: Math.round(42 - probability * 35),
          tenureMonths: tenure,
          paymentFailures90d: failures
        }
      });
    }

    const riskTier = probability >= 0.8 ? "critical" : probability >= 0.6 ? "high" : probability >= 0.35 ? "medium" : "low";
    const score = await prisma.score.create({
      data: {
        id: id("score"),
        organizationId: orgId,
        scoringRunId: scoringRun.id,
        customerId: customer.id,
        churnProbability: probability,
        riskTier,
        isTopRisk: topRiskIds.has(customer.id),
        confidence: 0.78 + Math.min(0.14, tenure / 300)
      }
    });

    await prisma.explanation.createMany({
      data: [
        {
          id: id("explain"),
          scoreId: score.id,
          feature: "usage_delta_pct",
          direction: usageDelta < 0 ? "increases_risk" : "reduces_risk",
          magnitude: Math.abs(usageDelta) / 50,
          summary: usageDelta < 0 ? `Usage fell ${Math.abs(usageDelta)}% month over month.` : `Usage grew ${usageDelta}% month over month.`
        },
        {
          id: id("explain"),
          scoreId: score.id,
          feature: "support_tickets_30d",
          direction: tickets > 4 ? "increases_risk" : "reduces_risk",
          magnitude: Math.min(1, tickets / 12),
          summary: tickets > 4 ? `${tickets} support tickets created in the last 30 days.` : "Support pressure is low this month."
        },
        {
          id: id("explain"),
          scoreId: score.id,
          feature: "payment_failures_90d",
          direction: failures > 0 ? "increases_risk" : "reduces_risk",
          magnitude: Math.min(1, failures / 3),
          summary: failures > 0 ? `${failures} payment failures appeared in the last 90 days.` : "No recent payment failures."
        }
      ]
    });

    const crossSellScore = probability >= 0.8 ? 0.22 : Math.min(0.91, 0.38 + tenure / 60 + Math.max(0, usageDelta) / 100);
    await prisma.recommendation.create({
      data: {
        id: id("rec"),
        organizationId: orgId,
        scoreId: score.id,
        customerId: customer.id,
        product: segment === "enterprise" ? "Enterprise Insights Pack" : "Automation Add-on",
        score: crossSellScore,
        rulesFired: JSON.stringify(["usage_maturity", "segment_fit", probability >= 0.8 ? "save_before_expand" : "low_billing_friction"]),
        status: "open"
      }
    });
  }

  await prisma.action.createMany({
    data: [
      {
        id: "action-save-northstar",
        organizationId: orgId,
        customerId: "cust-01",
        ownerId: "user-csm",
        type: "save",
        status: "open",
        title: "Schedule executive save call around usage drop",
        dueDate: new Date("2026-06-14T10:00:00.000Z")
      },
      {
        id: "action-expand-atlas",
        organizationId: orgId,
        customerId: "cust-07",
        ownerId: "user-csm",
        type: "cross_sell",
        status: "in_progress",
        title: "Pitch Enterprise Insights Pack to product sponsor",
        dueDate: new Date("2026-06-18T10:00:00.000Z")
      }
    ]
  });

  await prisma.retrainingRun.createMany({
    data: [
      {
        id: "retrain-2026-04",
        organizationId: orgId,
        modelVersionId: model.id,
        trainWindowStart: "2025-10",
        trainWindowEnd: "2026-02",
        validationWindowStart: "2026-03",
        validationWindowEnd: "2026-03",
        accuracy: 0.87,
        precision: 0.72,
        recall: 0.81,
        prAuc: 0.69,
        passedAccuracyFloor: true,
        status: "completed"
      },
      {
        id: "retrain-2026-05",
        organizationId: orgId,
        modelVersionId: model.id,
        trainWindowStart: "2025-11",
        trainWindowEnd: "2026-03",
        validationWindowStart: "2026-04",
        validationWindowEnd: "2026-04",
        accuracy: 0.86,
        precision: 0.74,
        recall: 0.79,
        prAuc: 0.71,
        passedAccuracyFloor: true,
        status: "completed"
      }
    ]
  });

  await prisma.auditEvent.create({
    data: {
      id: "audit-seed",
      organizationId: orgId,
      actorId: "user-data",
      eventType: "seeded_demo",
      entityType: "dataset",
      entityId: dataset.id,
      metadata: JSON.stringify({ source: "prisma/seed.ts" })
    }
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
