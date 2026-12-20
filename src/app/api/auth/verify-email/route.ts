import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { verifyEmailToken } from "@/lib/email-verification";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  const loginUrl = new URL("/login", request.url);

  if (!token) {
    loginUrl.searchParams.set("error", "missing_token");
    return NextResponse.redirect(loginUrl);
  }

  const result = await verifyEmailToken(token);
  if (!result) {
    loginUrl.searchParams.set("error", "invalid_token");
    return NextResponse.redirect(loginUrl);
  }

  loginUrl.searchParams.set("verified", "1");
  return NextResponse.redirect(loginUrl);
}
