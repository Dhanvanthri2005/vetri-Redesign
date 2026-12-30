import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getClearSessionCookieConfig,
  getSessionCookieConfig,
  verifyOwnerCredentials,
} from "@/lib/auth";
import { getSalonSettingsInternal } from "@/lib/db";

function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return req.nextUrl.protocol === "https:";
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const settings = await getSalonSettingsInternal();
    const result = await verifyOwnerCredentials(
      body.email || "",
      body.password || "",
      {
        ownerEmail: settings.ownerEmail,
        ownerPasswordHash: settings.ownerPasswordHash,
      }
    );

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || "Invalid credentials." },
        { status: 401 }
      );
    }

    const token = createSessionToken(body.email?.trim().toLowerCase());
    const res = NextResponse.json({ authenticated: true });
    res.cookies.set(getSessionCookieConfig(token, isHttpsRequest(req)));
    return res;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(getClearSessionCookieConfig(isHttpsRequest(req)));
  return res;
}
