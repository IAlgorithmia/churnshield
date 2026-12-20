import { notFound } from "next/navigation";
import { RiskBadge } from "@/components/ui/risk-badge";
import { CustomerActionsManager } from "@/components/customers/customer-actions-manager";
import { money, percent, titleize } from "@/lib/format";
import { getOrgContext } from "@/lib/org";
import { getCustomerDetail } from "@/services/customer-service";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { orgId, userId } = await getOrgContext();
  const customer = await getCustomerDetail(orgId, id).catch(() => null);
  if (!customer) notFound();

  const score = customer.latestScore;
  const recommendation = score?.recommendations[0];

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Account workbench</p>
          <h1>{customer.name}</h1>
          <p className="lede">
            {titleize(customer.segment)} account at {money(customer.mrr)} MRR. Every driver below is stored with the score so the next
            action has an evidence trail.
          </p>
        </div>
        {score ? <RiskBadge tier={score.riskTier} /> : null}
      </header>

      <section className="grid cols-3">
        <div className="panel">
          <p className="eyebrow">Churn probability</p>
          <div className="metric-value">{score ? percent(score.churnProbability) : "N/A"}</div>
          <div className="score-bar"><span style={{ width: score ? percent(score.churnProbability) : "0%" }} /></div>
          <p className="muted">Confidence {score ? percent(score.confidence) : "N/A"}</p>
        </div>
        <div className="panel">
          <p className="eyebrow">Cross-sell fit</p>
          <div className="metric-value">{recommendation ? percent(recommendation.score) : "N/A"}</div>
          <p>{recommendation?.product ?? "No recommendation available"}</p>
          <p className="muted">{recommendation ? recommendation.rulesFired.replaceAll('"', "").replaceAll("[", "").replaceAll("]", "") : ""}</p>
        </div>
        <CustomerActionsManager customerId={customer.id} initialActions={customer.actions} ownerId={userId} />
      </section>

      <section className="grid cols-2" style={{ marginTop: 18 }}>
        <div className="panel">
          <h2>Why this score moved</h2>
          <div className="grid">
            {score?.explanations.map((driver) => (
              <div className="driver-card" key={driver.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{titleize(driver.feature)}</strong>
                  <span className={`badge ${driver.direction === "increases_risk" ? "critical" : "good"}`} style={{ fontSize: 9 }}>
                    {driver.direction === "increases_risk" ? "Increases risk" : "Reduces risk"}
                  </span>
                </div>
                <p>{driver.summary}</p>
                <div className="score-bar"><span style={{ width: percent(driver.magnitude) }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className="panel">
          <h2>Temporal feature trail</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Usage</th>
                <th>MoM</th>
                <th>Tickets</th>
              </tr>
            </thead>
            <tbody>
              {customer.snapshots.map((snapshot) => (
                <tr key={snapshot.id}>
                  <td>{snapshot.snapshotMonth}</td>
                  <td>{snapshot.usage30d}</td>
                  <td>{snapshot.usageDeltaPct}%</td>
                  <td>{snapshot.supportTickets30d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
