import { Suspense } from "react";
import { ActionsBoard } from "@/components/customers/actions-board";
import { getOrgContext } from "@/lib/org";
import { listOrgUsers } from "@/repositories/customer-repository";
import { listActions } from "@/services/action-service";

export const dynamic = "force-dynamic";

export default async function ActionsPage({
  searchParams
}: {
  searchParams: Promise<{ ownerId?: string }>;
}) {
  const params = await searchParams;
  const { orgId, userId, role } = await getOrgContext();
  const owners = await listOrgUsers(orgId);
  const filters: { ownerId?: string } = {};
  if (params.ownerId) filters.ownerId = params.ownerId;
  else if (role === "csm") filters.ownerId = userId;

  const actions = await listActions(orgId, filters);

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Prediction to motion</p>
          <h1>Scores do not save accounts. Follow-through does.</h1>
          <p className="lede">Track save, research, and cross-sell work tied to account risk and recommendations.</p>
        </div>
      </header>
      <Suspense fallback={null}>
        <ActionsBoard initialActions={actions} owners={owners} defaultOwnerId={role === "csm" ? userId : undefined} />
      </Suspense>
    </>
  );
}
