import { NextResponse } from "next/server";
import { listPublicServicesAndInfo } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await listPublicServicesAndInfo();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load salon services.",
      },
      { status: 500 }
    );
  }
}
