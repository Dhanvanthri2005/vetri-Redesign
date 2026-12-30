import { SALON_WHATSAPP_NUMBER, salonConfig } from "@/config/salon";
import type { AvailabilityConfig, SalonSettings } from "@/types/booking";

export function createDefaultAvailabilityConfig(): AvailabilityConfig {
  return {
    slotLengthMinutes: 30,
    maxBookingsPerSlot: 1,
    weeklyHours: {
      Monday: { enabled: true, openTime: "11:00 AM", closeTime: "07:00 PM" },
      Tuesday: { enabled: true, openTime: "10:00 AM", closeTime: "08:30 PM" },
      Wednesday: { enabled: true, openTime: "10:00 AM", closeTime: "08:30 PM" },
      Thursday: { enabled: true, openTime: "10:00 AM", closeTime: "08:30 PM" },
      Friday: { enabled: true, openTime: "10:00 AM", closeTime: "08:30 PM" },
      Saturday: { enabled: true, openTime: "09:30 AM", closeTime: "09:00 PM" },
      Sunday: { enabled: true, openTime: "09:30 AM", closeTime: "09:00 PM" },
    },
  };
}

export function createDefaultSettings(): Omit<
  SalonSettings,
  "ownerPasswordHash"
> {
  return {
    salonName: salonConfig.brand.name,
    whatsappNumber: SALON_WHATSAPP_NUMBER,
    phoneDisplay: salonConfig.contact.phoneDisplay,
    email: salonConfig.contact.email,
    addressLine1: salonConfig.contact.addressLine1,
    addressLine2: salonConfig.contact.addressLine2,
    openingHoursSummary: salonConfig.hours
      .map((h) => `${h.days}: ${h.time}`)
      .join(" | "),
    pendingAutoReleaseMinutes: 0,
    ownerEmail: "owner@vetrisignature.in",
  };
}
