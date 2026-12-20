import { NextResponse } from "next/server";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(error: unknown) {
  const status = typeof error === "object" && error && "status" in error ? Number(error.status) : 500;
  const message = error instanceof Error && status < 500 ? error.message : "Something went wrong.";
  return NextResponse.json({ error: { message } }, { status });
}

export function healthFail() {
  return NextResponse.json({ ok: false, database: "unavailable" }, { status: 503 });
}
