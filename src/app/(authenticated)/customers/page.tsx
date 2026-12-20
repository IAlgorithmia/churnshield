import Link from "next/link";
import { Suspense } from "react";
import { CustomerFilters } from "@/components/customers/customer-filters";
import { RiskBadge } from "@/components/ui/risk-badge";
import { money, percent, titleize } from "@/lib/format";
import { getOrgContext } from "@/lib/org";
import { listOrgUsers } from "@/repositories/customer-repository";
import { listCustomers } from "@/services/customer-service";

export const dynamic = "force-dynamic";

export default async function CustomersPage({
  searchParams
}: {
  searchParams: Promise<{ riskTier?: string; segment?: string; query?: string; ownerId?: string; page?: string }>;
}) {
  const filters = await searchParams;
  const { orgId } = await getOrgContext();
  const owners = await listOrgUsers(orgId);
  const { items, total, page, pageSize } = await listCustomers(orgId, {
    ...filters,
    page: filters.page ? Number(filters.page) : 1
  });
  const topRiskCount = items.filter((r) => r.isTopRisk).length;

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Top 5% queue</p>
          <h1>Work the accounts where attention compounds.</h1>
          <p className="lede">Filter by risk or segment, then open an account to see temporal drivers and recommended save or cross-sell actions.</p>
        </div>
      </header>

      {topRiskCount > 0 ? (
        <div className="panel top-risk-banner" style={{ marginBottom: 16, borderColor: "var(--ember)" }}>
          <strong>{topRiskCount} accounts in this view are in the top 5% risk cohort.</strong> Prioritize save motions before expansion outreach.
        </div>
      ) : null}

      <Suspense fallback={null}>
        <CustomerFilters owners={owners} />
      </Suspense>

      <section className="panel desktop-table">
        <table className="table">
          <thead>
            <tr>
              <th>Account</th>
              <th>Segment</th>
              <th>Churn Risk</th>
              <th>Top 5%</th>
              <th>Cross-sell</th>
              <th>MRR</th>
            </tr>
          </thead>
          <tbody>
            {items.map((row) => (
              <tr key={row.scoreId}>
                <td>
                  <Link href={`/customers/${row.customer.id}`}>{row.customer.name}</Link>
                  <div className="muted">{row.recommendation}</div>
                </td>
                <td>{titleize(row.customer.segment)}</td>
                <td>
                  <RiskBadge tier={row.riskTier} />
                  <div className="score-bar" aria-label={`Risk ${percent(row.churnProbability)}`}>
                    <span style={{ width: percent(row.churnProbability) }} />
                  </div>
                </td>
                <td>{row.isTopRisk ? "Flagged" : "Monitor"}</td>
                <td>{percent(row.crossSellScore)}</td>
                <td>{money(row.customer.mrr)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mobile-cards" style={{ display: "none", gap: 12 }}>
        {items.map((row) => (
          <article className="panel" key={row.scoreId}>
            <Link href={`/customers/${row.customer.id}`}><strong>{row.customer.name}</strong></Link>
            <p className="muted">{titleize(row.customer.segment)} · {money(row.customer.mrr)} MRR</p>
            <RiskBadge tier={row.riskTier} />
            <div className="score-bar"><span style={{ width: percent(row.churnProbability) }} /></div>
          </article>
        ))}
      </section>

      {items.length === 0 ? <p className="muted">No accounts match this filter.</p> : null}
      <p className="muted" style={{ marginTop: 12 }}>Showing page {page} · {items.length} of {total} (page size {pageSize})</p>
    </>
  );
}
