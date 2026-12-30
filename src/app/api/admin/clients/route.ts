import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { deleteClient, listClients, upsertClient } from "@/lib/db";
import type { BookingRecord } from "@/types/booking";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const clients = await listClients();
    return NextResponse.json({ clients });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load clients." },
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
      name?: string;
      phone?: string;
      email?: string;
      gender?: BookingRecord["gender"];
      preferredStylist?: string;
      notes?: string;
    };
    const client = await upsertClient({
      name: body.name || "",
      phone: body.phone || "",
      email: body.email,
      gender: body.gender || "Prefer not to say",
      preferredStylist: body.preferredStylist,
      notes: body.notes,
    });
    return NextResponse.json({ client }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save client." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      id?: string;
      name?: string;
      phone?: string;
      email?: string;
      gender?: BookingRecord["gender"];
      preferredStylist?: string;
      notes?: string;
    };
    if (!body.id) {
      return NextResponse.json(
        { error: "Client id is required." },
        { status: 400 }
      );
    }
    const client = await upsertClient({
      id: body.id,
      name: body.name || "",
      phone: body.phone || "",
      email: body.email,
      gender: body.gender || "Prefer not to say",
      preferredStylist: body.preferredStylist,
      notes: body.notes,
    });
    return NextResponse.json({ client });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to update client.",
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
    return NextResponse.json(
      { error: "Client id is required." },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteClient(id);
    if (!deleted) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to delete client.",
      },
      { status: 500 }
    );
  }
}
