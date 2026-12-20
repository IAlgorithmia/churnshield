import { describe, expect, it } from "vitest";
import { createAction, updateActionStatus } from "@/services/action-service";

describe("action RBAC", () => {
  it("allows owner to update their action", async () => {
    const updated = await updateActionStatus({
      organizationId: "org-churnshield",
      actorId: "user-csm",
      actorRole: "csm",
      actionId: "action-save-northstar",
      status: "in_progress"
    });
    expect(updated.status).toBe("in_progress");
  });

  it("denies unrelated csm from updating another owners action", async () => {
    const action = await createAction({
      organizationId: "org-churnshield",
      actorId: "user-revenue",
      customerId: "cust-01",
      ownerId: "user-revenue",
      type: "research",
      title: "Review renewal risk signals"
    });

    await expect(
      updateActionStatus({
        organizationId: "org-churnshield",
        actorId: "user-csm",
        actorRole: "csm",
        actionId: action.id,
        status: "in_progress"
      })
    ).rejects.toMatchObject({ status: 403 });
  });

  it("allows admin to update any action", async () => {
    const updated = await updateActionStatus({
      organizationId: "org-churnshield",
      actorId: "user-admin",
      actorRole: "admin",
      actionId: "action-expand-atlas",
      status: "open"
    });
    expect(updated.status).toBe("open");
  });
});
