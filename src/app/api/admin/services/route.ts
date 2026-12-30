import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { deleteService, listAllServices, upsertService } from "@/lib/db";
import type { ServiceCategory } from "@/types/booking";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const services = await listAllServices();
    return NextResponse.json({ services });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to load services.",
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
      name?: string;
      category?: ServiceCategory;
      price?: number;
      durationMinutes?: number;
      description?: string;
      active?: boolean;
      featured?: boolean;
    };
    const service = await upsertService({
      name: body.name || "",
      category: body.category || "Hair",
      price: body.price ?? 0,
      durationMinutes: body.durationMinutes ?? 30,
      description: body.description || "",
      active: body.active ?? true,
      featured: body.featured ?? false,
    });
    return NextResponse.json({ service }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add service." },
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
      category?: ServiceCategory;
      price?: number;
      durationMinutes?: number;
      description?: string;
      active?: boolean;
      featured?: boolean;
    };
    if (!body.id) {
      return NextResponse.json(
        { error: "Service id is required." },
        { status: 400 }
      );
    }

    const all = await listAllServices();
    const existing = all.find((s) => s.id === body.id);
    if (!existing) {
      return NextResponse.json(
        { error: "Service not found." },
        { status: 404 }
      );
    }

    const service = await upsertService({
      id: body.id,
      name: body.name ?? existing.name,
      category: body.category ?? existing.category,
      price: body.price ?? existing.price,
      durationMinutes: body.durationMinutes ?? existing.durationMinutes,
      description: body.description ?? existing.description,
      active: body.active ?? existing.active,
      featured: body.featured ?? existing.featured,
    });
    return NextResponse.json({ service });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to update service.",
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
      { error: "Service id is required." },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteService(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Service not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to delete service.",
      },
      { status: 500 }
    );
  }
}
