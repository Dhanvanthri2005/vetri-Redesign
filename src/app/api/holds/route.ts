import { NextRequest, NextResponse } from "next/server";
import {
  createOrRefreshSlotHold,
  releaseSlotHold,
  SlotConflictError,
} from "@/lib/db";

export async function POST(req: NextRequest) {
  const release = req.nextUrl.searchParams.get("release");
  const queryToken = req.nextUrl.searchParams.get("token");
  if (release === "1" && queryToken) {
    await releaseSlotHold(queryToken);
    return NextResponse.json({ released: true });
  }

  try {
    const body = (await req.json()) as {
      token?: string;
      date?: string;
      time?: string;
      durationMinutes?: number;
    };
    if (!body.date || !body.time) {
      return NextResponse.json(
        { error: "Date and time are required to hold a slot." },
        { status: 400 }
      );
    }

    const hold = await createOrRefreshSlotHold({
      token: body.token,
      date: body.date,
      time: body.time,
      durationMinutes: body.durationMinutes || 30,
    });
    return NextResponse.json({ hold });
  } catch (err) {
    if (err instanceof SlotConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not hold slot." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (token) {
    await releaseSlotHold(token);
  }
  return NextResponse.json({ released: true });
}
