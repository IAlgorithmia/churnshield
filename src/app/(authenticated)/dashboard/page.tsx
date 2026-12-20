import Link from "next/link";
import { MetricCard } from "@/components/dashboard/metric-card";
import { ActionPreview } from "@/components/dashboard/action-preview";
import { CrossSellPanel } from "@/components/dashboard/cross-sell-panel";
import { RiskBadge } from "@/components/ui/risk-badge";
import { money, percent } from "@/lib/format";
import { getOrgContext } from "@/lib/org";
import { getDashboardSummary } from "@/services/dashboard-service";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { orgId } = await getOrgContext();
  const summary = await getDashboardSummary(orgId);

  if (!summary.latestRun) {
    return (
      <>
        <header className="page-header">
          <h1>Upload your first dataset</h1>
          <p className="lede">ChurnShield needs customer-month data before it can rank risk and surface drivers.</p>
        </header>
        <Link className="button" href="/datasets">Go to dataset upload</Link>
      </>
    );
  }

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Retention command center</p>
          <h1>Stop churn while there is still a move to make.</h1>
          <p className="lede">
            ChurnShield ranks the top-risk accounts, explains the drivers, monitors monthly retraining, and keeps expansion
            recommendations in the same operating rhythm.
          </p>
        </div>
        <Link className="button" href="/customers">Work the top 5%</Link>
      </header>

      <section className="grid cols-4">
        <MetricCard label="Tracked customers" value={String(summary.metrics.trackedCustomers)} detail="Latest scoring run" />
        <MetricCard label="Average churn risk" value={percent(summary.metrics.averageRisk)} detail="Temporal model output" />
        <MetricCard label="Top 5% at risk" value={String(summary.metrics.topRiskCount)} detail="Prioritized save queue" />
        <MetricCard label="Open actions" value={String(summary.metrics.openActions)} detail="Retention and expansion work" />
      </section>

      <section className="grid cols-2" style={{ marginTop: 18 }}>
        <div className="panel">
          <h2>Top-risk accounts</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Account</th>
                <th>Risk</th>
                <th>MRR</th>
                <th>Tier</th>
              </tr>
            </thead>
            <tbody>
              {summary.topRisk.map((customer) => (
                <tr key={customer.id}>
                  <td><Link href={`/customers/${customer.id}`}>{customer.name}</Link></td>
                  <td>{percent(customer.churnProbability)}</td>
                  <td>{money(customer.mrr)}</td>
                  <td><RiskBadge tier={customer.riskTier} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="hero-card">
          <p className="eyebrow">Model trust</p>
          <h2>{summary.retraining?.passedAccuracyFloor ? "Accuracy floor holding" : "Needs review"}</h2>
          <p>
            Latest sliding-window validation accuracy is{" "}
            <strong>{summary.retraining ? percent(summary.retraining.accuracy) : "not available"}</strong>, measured against
            the 85% minimum floor for seasonal behavior shifts.
          </p>
        </div>
      </section>

      <section className="grid cols-2" style={{ marginTop: 18 }}>
        <CrossSellPanel items={summary.topExpansion} pipeline={summary.metrics.expansionPipeline} />
        <div className="panel">
          <h2>Action queue preview</h2>
          <ActionPreview actions={summary.actionPreview} />
        </div>
      </section>
    </>
  );
}
