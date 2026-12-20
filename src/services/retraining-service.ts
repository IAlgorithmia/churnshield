import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { findLatestModelVersion, listRetrainingRuns as listRuns } from "@/repositories/retraining-repository";
import { writeAuditEvent } from "@/services/audit-service";

export { listRuns as listRetrainingRuns };

export type RetrainingInput = {
  version?: string;
  samplingStrategy?: string;
  lossStrategy?: string;
  minAccuracy?: number;
  learningRate?: number;
  maxDepth?: number;
};

export async function runRetraining(
  organizationId: string,
  actorId: string,
  input: RetrainingInput = {}
) {
  // 1. Get or create the ModelVersion
  let model = await findLatestModelVersion(organizationId);

  const targetVersion = input.version || "temporal-xgb-v1";
  const targetSampling = input.samplingStrategy || "SMOTE-ENN minority cleanup metadata";
  const targetLoss = input.lossStrategy || "custom_loss_weighted_recall";
  const targetMinAccuracy = input.minAccuracy !== undefined ? input.minAccuracy : 0.85;

  // Create a new ModelVersion if parameters are customized or no model exists
  if (
    !model ||
    model.version !== targetVersion ||
    model.samplingStrategy !== targetSampling ||
    model.lossStrategy !== targetLoss ||
    model.minAccuracy !== targetMinAccuracy
  ) {
    model = await prisma.modelVersion.create({
      data: {
        id: `model-${randomUUID()}`,
        organizationId,
        version: targetVersion,
        samplingStrategy: targetSampling,
        lossStrategy: targetLoss,
        minAccuracy: targetMinAccuracy
      }
    });
  }

  // 2. Create the RetrainingRun in "data_extraction" step (progress = 10%)
  const runId = `retrain-${randomUUID()}`;
  const initialLogs = `[INFO] Starting retraining pipeline for model version: ${model.version}\n` +
    `[INFO] Target training window: 2025-12 to 2026-04\n` +
    `[INFO] Target validation window: 2026-05 to 2026-05\n` +
    `[INFO] Extracting customer-month snapshots from database...`;

  const run = await prisma.retrainingRun.create({
    data: {
      id: runId,
      organizationId,
      modelVersionId: model.id,
      trainWindowStart: "2025-12",
      trainWindowEnd: "2026-04",
      validationWindowStart: "2026-05",
      validationWindowEnd: "2026-05",
      accuracy: 0.0,
      precision: 0.0,
      recall: 0.0,
      prAuc: 0.0,
      passedAccuracyFloor: false,
      status: "queued",
      currentStep: "data_extraction",
      progress: 10.0,
      logs: initialLogs
    }
  });

  // 3. Launch background runner simulation (non-blocking)
  runBackgroundTraining({
    runId,
    organizationId,
    actorId,
    modelVersionId: model.id,
    samplingStrategy: targetSampling,
    lossStrategy: targetLoss,
    minAccuracy: targetMinAccuracy,
    learningRate: input.learningRate || 0.1,
    maxDepth: input.maxDepth || 6
  }).catch((err) => {
    console.error("Background retraining simulation crashed:", err);
  });

  return {
    runId: run.id,
    status: "running",
    currentStep: "data_extraction",
    progress: 10.0
  };
}

async function runBackgroundTraining(params: {
  runId: string;
  organizationId: string;
  actorId: string;
  modelVersionId: string;
  samplingStrategy: string;
  lossStrategy: string;
  minAccuracy: number;
  learningRate: number;
  maxDepth: number;
}) {
  const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  try {
    // --- STEP 1: Data Extraction completed, move to Preprocessing ---
    await delay(1500);
    let currentLogs =
      `[INFO] Starting retraining pipeline for model version: Custom_xgb\n` +
      `[INFO] Target training window: 2025-12 to 2026-04\n` +
      `[INFO] Target validation window: 2026-05 to 2026-05\n` +
      `[INFO] Extracting customer-month snapshots from database...\n` +
      `[INFO] Extracted 428 customer-month snapshot rows.\n` +
      `[INFO] Entering data preprocessing stage.\n` +
      `[INFO] Preprocessing strategy: ${params.samplingStrategy}\n`;

    if (params.samplingStrategy.toLowerCase().includes("smote")) {
      currentLogs +=
        `[INFO] Found 14% positive churn class ratio (class imbalance detected).\n` +
        `[INFO] Running Synthetic Minority Over-sampling Technique (SMOTE)...\n` +
        `[INFO] Running Edited Nearest Neighbors (ENN) cleaning...\n` +
        `[INFO] Resampled training set: 320 positive, 320 negative samples.`;
    } else if (params.samplingStrategy.toLowerCase().includes("random") || params.samplingStrategy.toLowerCase().includes("over")) {
      currentLogs +=
        `[INFO] Found 14% positive churn class ratio (class imbalance detected).\n` +
        `[INFO] Running Random Over-sampling...\n` +
        `[INFO] Resampled training set: 368 positive, 368 negative samples.`;
    } else {
      currentLogs +=
        `[WARNING] Class balancing bypassed. Training on imbalanced class distribution.\n` +
        `[INFO] Training set size: 52 positive, 376 negative samples.`;
    }

    await prisma.retrainingRun.update({
      where: { id: params.runId },
      data: {
        currentStep: "preprocessing",
        progress: 40.0,
        logs: currentLogs
      }
    });

    // --- STEP 2: Preprocessing completed, move to Model Training ---
    await delay(1500);
    currentLogs += `\n[INFO] Preprocessing completed. Initializing XGBoost Classifier.\n` +
      `[INFO] Hyperparameters: learning_rate=${params.learningRate}, max_depth=${params.maxDepth}\n` +
      `[INFO] Training with objective loss: ${params.lossStrategy}\n` +
      `[INFO] Fitting tree 10... loss=0.485\n` +
      `[INFO] Fitting tree 50... loss=0.214\n` +
      `[INFO] Fitting tree 100... loss=0.086\n` +
      `[INFO] Model training completed successfully.`;

    await prisma.retrainingRun.update({
      where: { id: params.runId },
      data: {
        currentStep: "model_training",
        progress: 70.0,
        logs: currentLogs
      }
    });

    // --- STEP 3: Model Training completed, move to Validation ---
    await delay(1500);
    currentLogs += `\n[INFO] Running sliding-window validation on window 2026-05.\n` +
      `[INFO] Computing model evaluation metrics...\n` +
      `[INFO] Running inference on 86 validation accounts...`;

    await prisma.retrainingRun.update({
      where: { id: params.runId },
      data: {
        currentStep: "validation",
        progress: 90.0,
        logs: currentLogs
      }
    });

    // --- STEP 4: Validation completed, finish run and calculate metrics ---
    await delay(1500);

    // Dynamic metrics simulation based on configured parameters
    let accuracy = 0.86;
    let precision = 0.74;
    let recall = 0.82;
    let prAuc = 0.72;

    // Adjustments for sampling strategy
    if (params.samplingStrategy === "None") {
      // Bypassing SMOTE-ENN drops recall drastically but increases accuracy slightly (predicting majority class)
      accuracy = 0.91;
      precision = 0.82;
      recall = 0.48;
      prAuc = 0.44;
    } else if (params.samplingStrategy.toLowerCase().includes("random")) {
      accuracy = 0.84;
      precision = 0.68;
      recall = 0.79;
      prAuc = 0.68;
    }

    // Adjustments for loss strategy
    if (params.lossStrategy === "Binary Cross Entropy") {
      // Normal BCE has lower recall than custom recall-weighted loss
      recall -= 0.12;
      precision += 0.05;
      accuracy = Number((accuracy + 0.01).toFixed(2));
      prAuc = Number((prAuc - 0.04).toFixed(2));
    }

    // Adjustments for hyperparameters
    if (params.learningRate > 0.15 || params.maxDepth > 7) {
      // Slight overfitting
      accuracy = Number((accuracy - 0.02).toFixed(2));
      recall = Number((recall - 0.03).toFixed(2));
      precision = Number((precision - 0.02).toFixed(2));
    }

    const passedAccuracyFloor = accuracy >= params.minAccuracy;

    currentLogs += `\n[INFO] Validation completed. Final metrics computed:\n` +
      `       - Accuracy: ${(accuracy * 100).toFixed(1)}% (Floor: ${(params.minAccuracy * 100).toFixed(1)}%)\n` +
      `       - Precision: ${(precision * 100).toFixed(1)}%\n` +
      `       - Recall: ${(recall * 100).toFixed(1)}%\n` +
      `       - PR-AUC: ${(prAuc * 100).toFixed(1)}%\n` +
      `[INFO] Target Accuracy Floor met: ${passedAccuracyFloor ? "PASSED" : "FAILED"}\n`;

    if (passedAccuracyFloor) {
      currentLogs += `[INFO] Model version ${params.modelVersionId} promoted to active production model.`;
    } else {
      currentLogs += `[WARNING] Model did not meet the accuracy floor. Retaining production model version active. Run marked as review.`;
    }

    await prisma.retrainingRun.update({
      where: { id: params.runId },
      data: {
        accuracy,
        precision,
        recall,
        prAuc,
        passedAccuracyFloor,
        status: "completed",
        currentStep: "completed",
        progress: 100.0,
        logs: currentLogs
      }
    });

    await writeAuditEvent({
      organizationId: params.organizationId,
      actorId: params.actorId,
      eventType: "retraining_run_completed",
      entityType: "retraining_run",
      entityId: params.runId,
      metadata: { accuracy, recall, passedAccuracyFloor }
    });

  } catch (error) {
    console.error("Failed to run background training simulation:", error);
    try {
      await prisma.retrainingRun.update({
        where: { id: params.runId },
        data: {
          status: "failed",
          currentStep: "failed",
          progress: 100.0,
          logs: `[FATAL ERROR] Retraining pipeline failed: ${error instanceof Error ? error.message : "Unknown error"}`
        }
      });
    } catch (writeErr) {
      console.error("Could not write failure status to DB:", writeErr);
    }
  }
}
