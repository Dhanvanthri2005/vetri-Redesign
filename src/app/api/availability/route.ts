import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getAvailabilityForDate } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get("date");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json(
      { error: "Missing or invalid date query parameter (YYYY-MM-DD)." },
      { status: 400 }
    );
  }

  const excludeHoldToken =
    req.nextUrl.searchParams.get("holdToken") || undefined;
  const rawExcludeBookingId =
    req.nextUrl.searchParams.get("excludeBookingId") || undefined;
  const excludeBookingId =
    rawExcludeBookingId && (await isAdminAuthenticated())
      ? rawExcludeBookingId
      : undefined;

  try {
    const availability = await getAvailabilityForDate(date, {
      excludeBookingId,
      excludeHoldToken,
    });
    return NextResponse.json(availability);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not check slot availability.",
      },
      { status: 500 }
    );
  }
}
