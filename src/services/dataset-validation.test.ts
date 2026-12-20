import { describe, expect, it } from "vitest";
import {
  DatasetCsvValidationError,
  validateDatasetCsv
} from "@/services/dataset-validation";
import { MAX_DATASET_ROWS } from "@/lib/dataset-upload-constants";

const HEADER = [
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
].join(",");

function row(values: string[]) {
  return values.join(",");
}

describe("validateDatasetCsv", () => {
  it("accepts a UTF-8 byte-order mark before the first header", () => {
    const result = validateDatasetCsv([
      `\uFEFF${HEADER}`,
      row(["cust-1", "Acme", "smb", "1250", "2026-05", "300", "0", "", "", "", ""])
    ].join("\n"));

    expect(result.validRows).toHaveLength(1);
    expect(result.quarantinedRows).toEqual([]);
  });

  it("parses valid rows into typed values and handles blank optional values", () => {
    const result = validateDatasetCsv([
      HEADER,
      row(["cust-1", "Acme", "SMB", "1250.5", "2026-05", "300", "-18.5", "", "", "", ""])
    ].join("\n"));

    expect(result).toEqual({
      validRows: [{
        customerId: "cust-1",
        customerName: "Acme",
        segment: "smb",
        mrr: 1250.5,
        snapshotMonth: "2026-05",
        usage30d: 300,
        usageDeltaPct: -18.5,
        supportTickets30d: 0,
        tenureMonths: 0,
        paymentFailures90d: 0,
        nps: null
      }],
      quarantinedRows: [],
      totalRows: 1
    });
  });

  it("quarantines invalid rows with physical line numbers and keeps valid rows", () => {
    const csv = [
      HEADER,
      row(["cust-1", "Acme", "smb", "1250", "2026-05", "300", "-18.5", "1", "12", "0", "45"]),
      "",
      row(["cust-2", "Bad Data", "unknown", "not-a-number", "2026-05", "300", "0", "", "", "", ""]),
      row(["cust-3", "\"Northstar\nAnalytics\"", "enterprise", "5000", "2026-05", "900", "12", "", "", "", ""])
    ].join("\n");

    const result = validateDatasetCsv(csv);

    expect(result.validRows.map(({ customerId, customerName }) => ({ customerId, customerName }))).toEqual([
      { customerId: "cust-1", customerName: "Acme" },
      { customerId: "cust-3", customerName: "Northstar\nAnalytics" }
    ]);
    expect(result.quarantinedRows).toHaveLength(1);
    expect(result.quarantinedRows[0]).toMatchObject({ lineNumber: 4 });
    expect(result.quarantinedRows[0].errors.join(" ")).toMatch(/segment|mrr/i);
    expect(result.totalRows).toBe(3);
  });

  it("quarantines blank required numerics and values outside numeric ranges", () => {
    const csv = [
      HEADER,
      row(["cust-1", "Missing MRR", "smb", "", "2026-05", "300", "0", "", "", "", ""]),
      row(["cust-2", "Out of range", "enterprise", "5000", "2026-05", "-1", "0", "", "", "", "101"])
    ].join("\n");

    const result = validateDatasetCsv(csv);

    expect(result.validRows).toHaveLength(0);
    expect(result.quarantinedRows).toHaveLength(2);
    expect(result.quarantinedRows[0]).toMatchObject({ lineNumber: 2 });
    expect(result.quarantinedRows[0].errors.join(" ")).toMatch(/mrr/i);
    expect(result.quarantinedRows[1]).toMatchObject({ lineNumber: 3 });
    expect(result.quarantinedRows[1].errors.join(" ")).toMatch(/usage_30d|nps/i);
  });

  it("rejects CSV files missing required headers", () => {
    expect(() => validateDatasetCsv("customer_id,customer_name\ncust-1,Acme")).toThrow(
      expect.objectContaining({
        name: "DatasetCsvValidationError",
        status: 400,
        message: expect.stringContaining("Missing required columns")
      })
    );
  });

  it("rejects files that exceed the maximum row count", () => {
    const validRow = row(["cust-1", "Acme", "smb", "1250", "2026-05", "300", "0", "", "", "", ""]);
    const csv = [HEADER, ...Array.from({ length: MAX_DATASET_ROWS + 1 }, () => validRow)].join("\n");

    try {
      validateDatasetCsv(csv);
      throw new Error("Expected row-count validation to fail.");
    } catch (error) {
      expect(error).toBeInstanceOf(DatasetCsvValidationError);
      if (error instanceof DatasetCsvValidationError) {
        expect(error.status).toBe(413);
        expect(error.message).toContain(String(MAX_DATASET_ROWS));
      }
    }
  });
});
