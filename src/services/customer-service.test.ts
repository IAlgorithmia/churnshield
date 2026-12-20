import { describe, expect, it } from "vitest";
import { listCustomers } from "@/services/customer-service";

describe("customer-service latest run scoping", () => {
  it("returns customers from latest scoring run only", async () => {
    const result = await listCustomers("org-churnshield", { page: 1, pageSize: 50 });
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.total).toBe(result.items.length);
    const ids = result.items.map((i) => i.customer.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("returns empty when org has no scoring run", async () => {
    const result = await listCustomers("org-nonexistent", { page: 1, pageSize: 25 });
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
  });
});
