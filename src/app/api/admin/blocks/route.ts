import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  createBlockedSlot,
  listBlockedSlots,
  removeBlockedSlot,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const blocks = await listBlockedSlots();
    return NextResponse.json({ blocks });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load blocked slots.",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      date?: string;
      startTime?: string | null;
      endTime?: string | null;
      time?: string | null;
      reason?: string;
    };
    if (!body.date) {
      return NextResponse.json(
        { error: "Date is required to block a slot or day." },
        { status: 400 }
      );
    }

    const startTime =
      body.startTime !== undefined ? body.startTime : (body.time ?? null);

    const block = await createBlockedSlot({
      date: body.date,
      startTime: startTime || null,
      endTime: body.endTime || null,
      reason: body.reason || "",
    });
    return NextResponse.json({ block }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to block slot.",
      },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Block id is required." }, { status: 400 });
  }

  try {
    await removeBlockedSlot(id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to remove block.",
      },
      { status: 500 }
    );
  }
}
