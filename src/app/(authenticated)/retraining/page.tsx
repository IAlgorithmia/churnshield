import { getOrgContext } from "@/lib/org";
import { listRetrainingRuns } from "@/services/retraining-service";
import { RetrainingCockpit } from "@/components/model/retraining-cockpit";

export const dynamic = "force-dynamic";

export default async function RetrainingPage() {
  const { orgId } = await getOrgContext();
  const runs = await listRetrainingRuns(orgId);

  // Serialize for client component
  const serializedRuns = runs.map((r) => ({
    id: r.id,
    validationWindowStart: r.validationWindowStart,
    validationWindowEnd: r.validationWindowEnd,
    accuracy: r.accuracy,
    precision: r.precision,
    recall: r.recall,
    prAuc: r.prAuc,
    passedAccuracyFloor: r.passedAccuracyFloor,
    currentStep: r.currentStep,
    progress: r.progress,
    modelVersion: r.modelVersion
      ? {
          version: r.modelVersion.version,
          samplingStrategy: r.modelVersion.samplingStrategy,
          lossStrategy: r.modelVersion.lossStrategy,
          minAccuracy: r.modelVersion.minAccuracy
        }
      : undefined
  }));

  return <RetrainingCockpit initialRuns={serializedRuns} />;
}
