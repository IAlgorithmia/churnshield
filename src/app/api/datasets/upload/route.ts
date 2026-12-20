import { NextResponse, type NextRequest } from "next/server";
import { assertRole, getSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { processDatasetUpload } from "@/services/dataset-service";
import { DatasetCsvValidationError } from "@/services/dataset-validation";

const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB || 10);

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    assertRole(session, ["admin", "data_scientist"]);

    const limitKey = rateLimitKey(session.organization.id, "upload");
    if (!checkRateLimit(limitKey, 10, 60 * 60 * 1000)) {
      throw Object.assign(new Error("Upload rate limit exceeded. Try again later."), { status: 429 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const name = String(formData.get("name") ?? "Uploaded customer panel");

    if (!(file instanceof File)) {
      throw Object.assign(new Error("CSV file is required."), { status: 400 });
    }
    if (!file.name.endsWith(".csv")) {
      throw Object.assign(new Error("Only CSV uploads are supported."), { status: 415 });
    }

    const maxBytes = MAX_UPLOAD_MB * 1024 * 1024;
    if (file.size > maxBytes) {
      throw Object.assign(new Error(`File exceeds ${MAX_UPLOAD_MB} MB limit.`), { status: 413 });
    }

    const result = await processDatasetUpload({
      organizationId: session.organization.id,
      actorId: session.user.id,
      name,
      fileName: file.name,
      fileText: await file.text()
    });

    return ok(result, 201);
  } catch (error) {
    if (error instanceof DatasetCsvValidationError) {
      return NextResponse.json(
        { error: { message: error.message, rowErrors: error.rowErrors } },
        { status: error.status }
      );
    }
    return fail(error);
  }
}
