import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getAvailabilityConfig, updateAvailabilityConfig } from "@/lib/db";
import type { AvailabilityConfig } from "@/types/booking";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const availabilityConfig = await getAvailabilityConfig();
    return NextResponse.json({ availabilityConfig });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load availability settings.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      availabilityConfig?: AvailabilityConfig;
    };
    if (!body.availabilityConfig) {
      return NextResponse.json(
        { error: "availabilityConfig payload is required." },
        { status: 400 }
      );
    }
    const saved = await updateAvailabilityConfig(body.availabilityConfig);
    return NextResponse.json({ availabilityConfig: saved });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to save availability settings.",
      },
      { status: 400 }
    );
  }
}
