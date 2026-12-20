import type { NextRequest } from "next/server";
import { assertRole, getSession } from "@/lib/auth";
import Papa from "papaparse";
import { fail } from "@/lib/api-response";

const csvHeaders = [
  "customer_id",
  "customer_name",
  "segment",
  "mrr",
  "snapshot_month",
  "usage_30d",
  "usage_delta_pct",
  "support_tickets_30d",
  "tenure_months",
  "payment_failures_90d",
  "nps"
] as const;

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    assertRole(session, ["admin", "data_scientist"]);

    // Keep sample values aligned to what processDatasetUpload expects:
    // - Required columns are validated by header existence on first row.
    // - Optional fields are parsed if present.
    const rows = [
      {
        customer_id: "cust-sample-001",
        customer_name: "Northstar Analytics (Sample)",
        segment: "enterprise",
        mrr: "18400",
        snapshot_month: "2026-06",
        usage_30d: "210",
        usage_delta_pct: "-18",
        support_tickets_30d: "3",
        tenure_months: "26",
        payment_failures_90d: "0",
        nps: "41"
      },
      {
        customer_id: "cust-sample-002",
        customer_name: "Cobalt Finch (Sample)",
        segment: "mid_market",
        mrr: "8200",
        snapshot_month: "2026-06",
        usage_30d: "120",
        usage_delta_pct: "-6",
        support_tickets_30d: "1",
        tenure_months: "14",
        payment_failures_90d: "2",
        nps: "28"
      }
    ];

    const csvString = Papa.unparse(rows, { columns: csvHeaders as unknown as string[] });

    // Use Content-Disposition so browsers download it.
    return new Response(csvString, {
      status: 200,
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": 'attachment; filename="churnshield_sample_dataset.csv"'
      }
    });
  } catch (error) {
    return fail(error);
  }
}
