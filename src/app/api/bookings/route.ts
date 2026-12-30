import { NextRequest, NextResponse } from "next/server";
import { SALON_WHATSAPP_NUMBER } from "@/config/salon";
import {
  createBooking,
  getSalonSettingsPublic,
  SlotConflictError,
  updateBookingDispatchStatus,
} from "@/lib/db";
import { buildOwnerWhatsAppMessage, buildWhatsAppUrl } from "@/lib/format";
import { dispatchBookingWhatsApp } from "@/lib/whatsapp";
import type { CreateBookingPayload } from "@/types/booking";

export async function POST(req: NextRequest) {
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
        { error: "Please complete all required booking details." },
        { status: 400 }
      );
    }

    const payload: CreateBookingPayload = {
      customerName: body.customerName,
      phone: body.phone,
      email: body.email,
      gender: body.gender || "Prefer not to say",
      preferredStylist: body.preferredStylist,
      notes: body.notes,
      serviceIds: body.serviceIds,
      date: body.date,
      time: body.time,
      holdToken: body.holdToken,
    };

    const booking = await createBooking(payload, { actor: "website" });

    // Phase 2 automatic WhatsApp API dispatch (falls back cleanly to Phase 1 wa.me)
    const dispatch = await dispatchBookingWhatsApp(booking);
    if (dispatch.status !== booking.whatsappDispatchStatus) {
      await updateBookingDispatchStatus(booking.id, dispatch.status);
      booking.whatsappDispatchStatus = dispatch.status;
    }

    const settings = await getSalonSettingsPublic();
    const ownerWhatsAppDigits =
      settings.whatsappNumber ||
      process.env.OWNER_WHATSAPP_NUMBER ||
      SALON_WHATSAPP_NUMBER;

    const ownerMessage = buildOwnerWhatsAppMessage(booking);
    const ownerWhatsAppUrl = buildWhatsAppUrl(
      ownerWhatsAppDigits,
      ownerMessage
    );

    return NextResponse.json(
      {
        booking,
        whatsapp: {
          url: ownerWhatsAppUrl,
          message: ownerMessage,
          dispatch,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof SlotConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "We could not complete your booking. Please try again or call us.",
      },
      { status: 400 }
    );
  }
}
