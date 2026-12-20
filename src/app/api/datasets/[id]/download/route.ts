import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import Papa from "papaparse";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail } from "@/lib/api-response";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession(request);
    const { id } = await params;

    const dataset = await prisma.dataset.findFirst({
      where: {
        id,
        organizationId: session.organization.id
      }
    });

    if (!dataset) {
      throw Object.assign(new Error("Dataset not found."), { status: 404 });
    }

    // Fetch all snapshots in this dataset along with customer details
    const snapshots = await prisma.featureSnapshot.findMany({
      where: {
        datasetId: id,
        organizationId: session.organization.id
      },
      include: {
        customer: true
      }
    });

    // Map snapshots to CSV columns
    const csvData = snapshots.map((s) => ({
      customer_id: s.customer.externalId,
      customer_name: s.customer.name,
      segment: s.customer.segment,
      mrr: s.customer.mrr,
      snapshot_month: s.snapshotMonth,
      usage_30d: s.usage30d,
      usage_delta_pct: s.usageDeltaPct,
      support_tickets_30d: s.supportTickets30d,
      tenure_months: s.tenureMonths,
      payment_failures_90d: s.paymentFailures90d,
      nps: s.nps ?? ""
    }));

    // Convert JSON to CSV string using PapaParse
    const csvString = Papa.unparse(csvData);

    // Return the response as a downloadable attachment
    return new NextResponse(csvString, {
      status: 200,
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="${dataset.name.replace(/[^a-zA-Z0-9]/g, "_")}.csv"`
      }
    });
  } catch (error) {
    return fail(error);
  }
}
