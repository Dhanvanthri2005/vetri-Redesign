import { SALON_WHATSAPP_NUMBER, salonConfig } from "@/config/salon";
import {
  buildOwnerWhatsAppMessage,
  formatFullMonthDate,
  formatTime12Hour,
  phoneToWhatsAppDigits,
} from "@/lib/format";
import type { BookingRecord, WhatsAppDispatchStatus } from "@/types/booking";

export interface WhatsAppDispatchResult {
  status: WhatsAppDispatchStatus;
  ownerNotified: boolean;
  customerNotified: boolean;
  provider: "meta" | "twilio" | "click_to_chat";
  detail?: string;
}

function buildCustomerConfirmationText(booking: BookingRecord): string {
  return [
    `Namaskaram ${booking.customerName},`,
    `Your appointment request at ${salonConfig.brand.name} is received.`,
    `Booking ID: ${booking.id}`,
    `Service(s): ${booking.serviceNames.join(", ")}`,
    `Date: ${formatFullMonthDate(booking.date)} (${booking.day})`,
    `Time: ${formatTime12Hour(booking.time)}`,
    `Location: ${salonConfig.contact.addressLine1}, ${salonConfig.contact.addressLine2}`,
    `For changes, call us at ${salonConfig.contact.phoneDisplay}.`,
  ].join("\n");
}

/**
 * Phase 2 Automatic WhatsApp Dispatch (Meta WhatsApp Cloud API or Twilio).
 * Falls back cleanly to Phase 1 (wa.me click-to-chat) if API credentials
 * are not configured in environment variables.
 */
export async function dispatchBookingWhatsApp(
  booking: BookingRecord
): Promise<WhatsAppDispatchResult> {
  const provider = (process.env.WHATSAPP_PROVIDER || "").toLowerCase();
  const ownerDigits = phoneToWhatsAppDigits(
    process.env.OWNER_WHATSAPP_NUMBER || SALON_WHATSAPP_NUMBER
  );
  const customerDigits = phoneToWhatsAppDigits(booking.phone);

  const ownerMessage = buildOwnerWhatsAppMessage(booking);
  const customerMessage = buildCustomerConfirmationText(booking);

  if (provider === "meta") {
    const token = process.env.WHATSAPP_CLOUD_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID;
    const apiVersion = process.env.WHATSAPP_CLOUD_API_VERSION || "v21.0";

    if (!token || !phoneNumberId) {
      return {
        status: "click_to_chat",
        ownerNotified: false,
        customerNotified: false,
        provider: "click_to_chat",
        detail: "Meta WhatsApp credentials incomplete; using click-to-chat.",
      };
    }

    const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

    const sendMetaText = async (toDigits: string, body: string) => {
      const templateName = process.env.WHATSAPP_CLOUD_OWNER_TEMPLATE;
      // Use free-form text if inside 24h window or custom setup, or optional approved template
      const payload =
        templateName && toDigits === ownerDigits
          ? {
              messaging_product: "whatsapp",
              to: toDigits,
              type: "template",
              template: {
                name: templateName,
                language: { code: "en" },
                components: [
                  {
                    type: "body",
                    parameters: [
                      { type: "text", text: booking.id },
                      { type: "text", text: booking.customerName },
                      { type: "text", text: booking.phone },
                      { type: "text", text: booking.serviceNames.join(", ") },
                      {
                        type: "text",
                        text: `${formatFullMonthDate(booking.date)} (${booking.day}) at ${formatTime12Hour(booking.time)}`,
                      },
                    ],
                  },
                ],
              },
            }
          : {
              messaging_product: "whatsapp",
              recipient_type: "individual",
              to: toDigits,
              type: "text",
              text: { preview_url: false, body },
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      return res.ok;
    };

    try {
      const [ownerOk, customerOk] = await Promise.all([
        sendMetaText(ownerDigits, ownerMessage),
        sendMetaText(customerDigits, customerMessage),
      ]);

      if (ownerOk) {
        return {
          status: "api_sent",
          ownerNotified: ownerOk,
          customerNotified: customerOk,
          provider: "meta",
        };
      }
      return {
        status: "api_failed_fallback",
        ownerNotified: false,
        customerNotified: customerOk,
        provider: "meta",
        detail: "Meta API returned a non-OK response; click-to-chat fallback ready.",
      };
    } catch (err) {
      return {
        status: "api_failed_fallback",
        ownerNotified: false,
        customerNotified: false,
        provider: "meta",
        detail: err instanceof Error ? err.message : "Meta API error",
      };
    }
  }

  if (provider === "twilio") {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromWhatsApp = process.env.TWILIO_WHATSAPP_FROM; // e.g. whatsapp:+14155238886

    if (!sid || !authToken || !fromWhatsApp) {
      return {
        status: "click_to_chat",
        ownerNotified: false,
        customerNotified: false,
        provider: "click_to_chat",
        detail: "Twilio WhatsApp credentials incomplete; using click-to-chat.",
      };
    }

    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;
    const authHeader = `Basic ${Buffer.from(`${sid}:${authToken}`).toString("base64")}`;

    const sendTwilio = async (toE164: string, body: string) => {
      const form = new URLSearchParams({
        From: fromWhatsApp.startsWith("whatsapp:")
          ? fromWhatsApp
          : `whatsapp:${fromWhatsApp}`,
        To: `whatsapp:${toE164.startsWith("+") ? toE164 : `+${toE164}`}`,
        Body: body,
      });

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      });
      return res.ok;
    };

    try {
      const [ownerOk, customerOk] = await Promise.all([
        sendTwilio(`+${ownerDigits}`, ownerMessage),
        sendTwilio(booking.phone, customerMessage),
      ]);

      return {
        status: ownerOk ? "api_sent" : "api_failed_fallback",
        ownerNotified: ownerOk,
        customerNotified: customerOk,
        provider: "twilio",
      };
    } catch (err) {
      return {
        status: "api_failed_fallback",
        ownerNotified: false,
        customerNotified: false,
        provider: "twilio",
        detail: err instanceof Error ? err.message : "Twilio API error",
      };
    }
  }

  // Default: Phase 1 Click-to-Chat
  return {
    status: "click_to_chat",
    ownerNotified: false,
    customerNotified: false,
    provider: "click_to_chat",
  };
}
