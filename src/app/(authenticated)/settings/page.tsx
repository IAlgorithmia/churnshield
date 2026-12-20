import { getOrgContext } from "@/lib/org";
import { getLatestScoringRun } from "@/repositories/scoring-repository";
import { percent } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { orgId, organizationName, userName, role } = await getOrgContext();
  const latestRun = await getLatestScoringRun(orgId);

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>Settings</h1>
          <p className="lede">Demo session configuration and model version summary for this tenant.</p>
        </div>
      </header>

      <section className="grid cols-2">
        <div className="panel">
          <h2>Organization</h2>
          <p><strong>{organizationName}</strong></p>
          <p className="muted">Tenant ID: {orgId}</p>
        </div>
        <div className="panel">
          <h2>Current user</h2>
          <p><strong>{userName}</strong></p>
          <p className="muted">Role: {role.replace("_", " ")}</p>
          <p className="muted" style={{ marginTop: 12, fontSize: 13 }}>
            Auth.js manages sessions now. Demo credentials remain available for local switching.
          </p>
        </div>
      </section>

      {latestRun?.modelVersion ? (
        <section className="panel" style={{ marginTop: 18 }}>
          <h2>Active model version</h2>
          <p><strong>{latestRun.modelVersion.version}</strong></p>
          <p>Sampling: {latestRun.modelVersion.samplingStrategy}</p>
          <p>Loss: {latestRun.modelVersion.lossStrategy}</p>
          <p>Accuracy floor: {percent(latestRun.modelVersion.minAccuracy)}</p>
          <p className="muted">Last scored: {new Date(latestRun.scoredAt).toLocaleString()}</p>
        </section>
      ) : null}
    </>
  );
}
