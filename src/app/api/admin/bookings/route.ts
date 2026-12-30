import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  createBooking,
  deleteBooking,
  getStorageMode,
  listBookings,
  markAllBookingsSeen,
  SlotConflictError,
  updateBooking,
} from "@/lib/db";
import type {
  BookingStatus,
  CreateBookingPayload,
  UpdateBookingPayload,
} from "@/types/booking";

export const dynamic = "force-dynamic";

const VALID_STATUSES: BookingStatus[] = [
  "Pending",
  "Confirmed",
  "In Service",
  "Completed",
  "Cancelled",
  "No-show",
];

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const bookings = await listBookings();
    return NextResponse.json({
      bookings,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to load bookings.",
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
    const body = (await req.json()) as Partial<CreateBookingPayload>;
    if (
      !body.customerName ||
      !body.phone ||
      !body.date ||
      !body.time ||
      !Array.isArray(body.serviceIds) ||
      body.serviceIds.length === 0
    ) {
      return NextResponse.json(
        { error: "Please complete all required appointment fields." },
        { status: 400 }
      );
    }

    const booking = await createBooking(
      {
        customerName: body.customerName,
        phone: body.phone,
        email: body.email,
        gender: body.gender || "Prefer not to say",
        preferredStylist: body.preferredStylist,
        notes: body.notes,
        internalNotes: body.internalNotes,
        serviceIds: body.serviceIds,
        date: body.date,
        time: body.time,
        status:
          body.status && VALID_STATUSES.includes(body.status)
            ? body.status
            : "Confirmed",
      },
      { actor: "owner" }
    );

    return NextResponse.json({ booking }, { status: 201 });
  } catch (err) {
    if (err instanceof SlotConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create appointment.",
      },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<UpdateBookingPayload> & {
      action?: "mark_all_seen";
    };

    if (body.action === "mark_all_seen") {
      await markAllBookingsSeen();
      return NextResponse.json({ ok: true });
    }

    if (!body.id) {
      return NextResponse.json(
        { error: "Booking id is required." },
        { status: 400 }
      );
    }

    if (body.status && !VALID_STATUSES.includes(body.status)) {
      return NextResponse.json(
        { error: "Invalid booking status." },
        { status: 400 }
      );
    }

    const result = await updateBooking(body as UpdateBookingPayload);
    if (!result) {
      return NextResponse.json(
        { error: "Booking not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      booking: result.booking,
      rescheduled: result.rescheduled,
    });
  } catch (err) {
    if (err instanceof SlotConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update booking.",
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
      { error: "Booking id is required." },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteBooking(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Booking not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to delete booking.",
      },
      { status: 500 }
    );
  }
}
