import Papa from "papaparse";
import { z } from "zod";
import { MAX_DATASET_ROWS } from "@/lib/dataset-upload-constants";

const REQUIRED_COLUMNS = [
  "customer_id",
  "customer_name",
  "segment",
  "mrr",
  "snapshot_month",
  "usage_30d",
  "usage_delta_pct"
] as const;

const OPTIONAL_COLUMNS = [
  "support_tickets_30d",
  "tenure_months",
  "payment_failures_90d",
  "nps"
] as const;

const ALLOWED_COLUMNS = new Set<string>([...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS]);
const DECIMAL_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

export type DatasetRowError = {
  lineNumber: number;
  errors: string[];
};

export class DatasetCsvValidationError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly rowErrors: DatasetRowError[] = []
  ) {
    super(message);
    this.name = "DatasetCsvValidationError";
  }
}

const requiredNumber = (schema: z.ZodNumber) =>
  z.preprocess(parseNumericInput, schema);

const optionalNumber = (schema: z.ZodNumber, fallback: number) =>
  z.preprocess(parseNumericInput, schema.default(fallback));

function parseNumericInput(value: unknown) {
  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  return DECIMAL_PATTERN.test(trimmed) ? Number(trimmed) : Number.NaN;
}

function normalizeSegment(value: unknown) {
  if (typeof value !== "string") {
    return value;
  }

  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (normalized === "small_business") {
    return "smb";
  }
  if (normalized === "midmarket") {
    return "mid_market";
  }
  return normalized;
}

const datasetRowSchema = z.object({
  customer_id: z.string().trim().min(1).max(128),
  customer_name: z.string().trim().min(1).max(200),
  segment: z.preprocess(
    normalizeSegment,
    z.enum(["smb", "mid_market", "enterprise"])
  ),
  mrr: requiredNumber(z.number().finite().min(0).max(1_000_000_000)),
  snapshot_month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected a valid YYYY-MM month"),
  usage_30d: requiredNumber(z.number().finite().int().min(0).max(1_000_000)),
  usage_delta_pct: requiredNumber(z.number().finite().min(-100).max(1_000)),
  support_tickets_30d: optionalNumber(z.number().finite().int().min(0).max(10_000), 0),
  tenure_months: optionalNumber(z.number().finite().int().min(0).max(1_200), 0),
  payment_failures_90d: optionalNumber(z.number().finite().int().min(0).max(90), 0),
  nps: z.preprocess(
    (value) => {
      if (value === undefined || (typeof value === "string" && !value.trim())) {
        return null;
      }
      return parseNumericInput(value);
    },
    z.number().finite().int().min(0).max(100).nullable()
  )
});

export type ValidatedDatasetRow = {
  customerId: string;
  customerName: string;
  segment: "smb" | "mid_market" | "enterprise";
  mrr: number;
  snapshotMonth: string;
  usage30d: number;
  usageDeltaPct: number;
  supportTickets30d: number;
  tenureMonths: number;
  paymentFailures90d: number;
  nps: number | null;
};

export function validateDatasetCsv(fileText: string) {
  let headers: string[] | null = null;
  let previousCursor = 0;
  let physicalLineNumber = 1;
  let totalRows = 0;
  let rowLimitExceeded = false;
  const validRows: ValidatedDatasetRow[] = [];
  const quarantinedRows: DatasetRowError[] = [];

  Papa.parse<string[]>(fileText, {
    header: false,
    skipEmptyLines: true,
    step: (result, parser) => {
      const cursor = result.meta.cursor ?? previousCursor;
      const consumedText = fileText.slice(previousCursor, cursor);
      const skippedLineBreaks = consumedText.match(/^(?:(?:\r\n)|\r|\n)*/)?.[0] ?? "";
      const lineNumber = physicalLineNumber + (skippedLineBreaks.match(/\r\n|\r|\n/g) ?? []).length;
      physicalLineNumber += (consumedText.match(/\r\n|\r|\n/g) ?? []).length;
      previousCursor = cursor;

      const fields = result.data.map((field) => field.trim());
      if (!headers) {
        if (result.errors.length) {
          throw new DatasetCsvValidationError("CSV header could not be parsed.", 400);
        }

        const parsedHeaders = fields.map((field, index) => index === 0 ? field.replace(/^\uFEFF/, "") : field);
        const duplicates = parsedHeaders.filter((header, index) => parsedHeaders.indexOf(header) !== index);
        if (duplicates.length) {
          throw new DatasetCsvValidationError(`Duplicate CSV columns: ${[...new Set(duplicates)].join(", ")}`, 400);
        }

        const missing = REQUIRED_COLUMNS.filter((column) => !parsedHeaders.includes(column));
        if (missing.length) {
          throw new DatasetCsvValidationError(`Missing required columns: ${missing.join(", ")}`, 400);
        }

        const unexpected = parsedHeaders.filter((header) => !ALLOWED_COLUMNS.has(header));
        if (unexpected.length) {
          throw new DatasetCsvValidationError(`Unexpected columns: ${unexpected.join(", ")}`, 400);
        }
        headers = parsedHeaders;
        return;
      }

      totalRows += 1;
      if (totalRows > MAX_DATASET_ROWS) {
        rowLimitExceeded = true;
        parser.abort();
        return;
      }

      const errors = result.errors.map((error) => error.message);
      if (fields.length !== headers.length) {
        errors.push(`Expected ${headers.length} fields but found ${fields.length}.`);
      }

      const rowData: Record<string, string> = {};
      headers.forEach((header, index) => {
        if (index < fields.length) {
          rowData[header] = fields[index];
        }
      });

      const parsed = datasetRowSchema.safeParse(rowData);
      if (!parsed.success) {
        const schemaErrors = parsed.error.issues.map((issue) => {
          const field = issue.path.length ? `${issue.path.join(".")}: ` : "";
          return `${field}${issue.message}`;
        });
        quarantinedRows.push({
          lineNumber,
          errors: [...new Set([...errors, ...schemaErrors])]
        });
        return;
      }

      if (errors.length) {
        quarantinedRows.push({ lineNumber, errors: [...new Set(errors)] });
        return;
      }

      const row = parsed.data;
      validRows.push({
        customerId: row.customer_id,
        customerName: row.customer_name,
        segment: row.segment,
        mrr: row.mrr,
        snapshotMonth: row.snapshot_month,
        usage30d: row.usage_30d,
        usageDeltaPct: row.usage_delta_pct,
        supportTickets30d: row.support_tickets_30d,
        tenureMonths: row.tenure_months,
        paymentFailures90d: row.payment_failures_90d,
        nps: row.nps
      });
    }
  });

  if (rowLimitExceeded) {
    throw new DatasetCsvValidationError(
      `CSV exceeds the ${MAX_DATASET_ROWS} data-row limit.`,
      413
    );
  }

  if (!headers) {
    throw new DatasetCsvValidationError("CSV must include a header row and at least one data row.", 400);
  }
  if (totalRows === 0) {
    throw new DatasetCsvValidationError("CSV must include at least one data row.", 400);
  }

  return { validRows, quarantinedRows, totalRows };
}
