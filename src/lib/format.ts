import { salonConfig } from "@/config/salon";
import type { BookingRecord } from "@/types/booking";

const IST_TIMEZONE = "Asia/Kolkata";

/**
 * Formats an integer rupee amount with Indian locale grouping, e.g., ₹1,650.
 */
export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/**
 * Formats minutes cleanly, e.g., 90 -> "1 hr 30 mins".
 */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} mins`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) return `${hrs} hr${hrs > 1 ? "s" : ""}`;
  return `${hrs} hr${hrs > 1 ? "s" : ""} ${rem} mins`;
}

/**
 * Validates an Indian mobile number. Accepts "+91 98400 12345", "9840012345",
 * "09840012345", or "919840012345" and returns normalized "+91XXXXXXXXXX".
 */
export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let tenDigits = "";

  if (digits.length === 10) {
    tenDigits = digits;
  } else if (digits.length === 11 && digits.startsWith("0")) {
    tenDigits = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith("91")) {
    tenDigits = digits.slice(2);
  } else {
    return null;
  }

  // Indian mobile numbers start with 6, 7, 8, or 9
  if (!/^[6-9]\d{9}$/.test(tenDigits)) {
    return null;
  }
  return `+91${tenDigits}`;
}

export function phoneToWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0") && /^[6-9]\d{9}$/.test(digits.slice(1))) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits;
  }
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

/**
 * Returns today's date in YYYY-MM-DD anchored to India Standard Time (IST).
 */
export function getTodayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Adds N days to a YYYY-MM-DD string and returns YYYY-MM-DD.
 */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns the day of week (e.g., "Friday") for a YYYY-MM-DD string.
 */
export function getDayName(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "UTC",
  }).format(dt);
}

/**
 * Formats YYYY-MM-DD as "18 Dec 2026" for compact UI chips.
 */
export function formatDisplayDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

/**
 * Formats YYYY-MM-DD as "DD Month YYYY" (e.g., "15 December 2026").
 */
export function formatFullMonthDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

/**
 * Normalizes a time string to clean 12-hour AM/PM format (e.g., "4:30 PM").
 */
export function formatTime12Hour(timeStr: string): string {
  const match12 = timeStr.trim().match(/^0?(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    return `${parseInt(match12[1], 10)}:${match12[2]} ${match12[3].toUpperCase()}`;
  }
  const match24 = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h24 = parseInt(match24[1], 10);
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${match24[2]} ${period}`;
  }
  return timeStr;
}

/**
 * Formats an ISO timestamp in IST as "DD Month YYYY, h:mm AM/PM".
 */
export function formatBookedOnTimestamp(isoDate?: string): string {
  const dt = isoDate ? new Date(isoDate) : new Date();
  const datePart = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(dt);
  const timePart = new Intl.DateTimeFormat("en-US", {
    timeZone: IST_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(dt);
  return `${datePart}, ${timePart}`;
}

export function isPastDate(dateStr: string): boolean {
  return dateStr < getTodayIST();
}

/**
 * Returns current minutes since midnight in IST (0 - 1439).
 */
export function getCurrentISTMinutes(): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const hour = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
  const minute = parseInt(
    parts.find((p) => p.type === "minute")?.value || "0",
    10
  );
  return (hour % 24) * 60 + minute;
}

/**
 * Parses a 12-hour ("2:00 PM", "02:00 PM") or 24-hour ("14:00") time string
 * into minutes since midnight. Returns null if invalid.
 */
export function timeToMinutes(timeStr: string): number | null {
  const trimmed = timeStr.trim();
  const match12 = trimmed.match(/^0?(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let hour = parseInt(match12[1], 10);
    const minute = parseInt(match12[2], 10);
    const period = match12[3].toUpperCase();
    if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return null;
    if (period === "PM" && hour !== 12) hour += 12;
    if (period === "AM" && hour === 12) hour = 0;
    return hour * 60 + minute;
  }
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hour = parseInt(match24[1], 10);
    const minute = parseInt(match24[2], 10);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    return hour * 60 + minute;
  }
  return null;
}

/**
 * Formats minutes since midnight into padded 12-hour time e.g. "02:00 PM" / "10:30 AM".
 */
export function minutesToSlotTime(totalMinutes: number): string {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${period}`;
}

/**
 * Generates slot start times between openTime and closeTime (exclusive of closeTime)
 * spaced by slotLengthMinutes.
 */
export function generateSlotsForHours(
  openTime: string,
  closeTime: string,
  slotLengthMinutes: number
): string[] {
  const start = timeToMinutes(openTime);
  const end = timeToMinutes(closeTime);
  const step = Math.max(15, slotLengthMinutes || 30);
  if (start === null || end === null || end <= start) return [];
  const slots: string[] = [];
  for (let m = start; m + step <= end; m += step) {
    slots.push(minutesToSlotTime(m));
  }
  return slots;
}

/**
 * Returns true if the interval [aStart, aEnd) overlaps [bStart, bEnd).
 */
export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Builds the exact WhatsApp message template requested for rescheduling.
 */
export function buildRescheduleWhatsAppMessage(booking: {
  id?: string;
  customerName: string;
  date: string;
  day?: string;
  time: string;
  serviceNames?: string[];
}): string {
  const dateLabel = formatFullMonthDate(booking.date);
  const timeLabel = formatTime12Hour(booking.time);
  return `Hi ${booking.customerName}, we've moved your appointment to ${dateLabel} at ${timeLabel}. Does that work for you?`;
}

/**
 * Builds the exact WhatsApp message template for confirming an appointment.
 */
export function buildConfirmWhatsAppMessage(booking: {
  customerName: string;
  date: string;
  time: string;
}): string {
  const dateLabel = formatFullMonthDate(booking.date);
  const timeLabel = formatTime12Hour(booking.time);
  return `Hi ${booking.customerName}, your appointment on ${dateLabel} at ${timeLabel} is confirmed. See you then!`;
}

/**
 * Builds the exact WhatsApp message template for rejecting an appointment.
 */
export function buildRejectWhatsAppMessage(
  booking: {
    customerName: string;
    date: string;
    time: string;
  },
  reason?: string
): string {
  const dateLabel = formatFullMonthDate(booking.date);
  const timeLabel = formatTime12Hour(booking.time);
  const trimmedReason = reason?.trim();
  const reasonSegment = trimmedReason ? ` ${trimmedReason}` : "";
  return `Hi ${booking.customerName}, sorry, we can't take your booking on ${dateLabel} at ${timeLabel}.${reasonSegment} Please message us to pick another time.`;
}

/**
 * Exports rows to CSV with UTF-8 BOM for clean Excel rendering (including ₹ symbol).
 */
export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | undefined | null>>
): void {
  const escapeCsv = (val: string | number | undefined | null) => {
    const str = String(val ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csv =
    "\uFEFF" +
    [
      headers.map(escapeCsv).join(","),
      ...rows.map((r) => r.map(escapeCsv).join(",")),
    ].join("\r\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Builds the exact WhatsApp message template requested by the salon owner.
 */
export function buildOwnerWhatsAppMessage(booking: {
  id: string;
  customerName: string;
  phone: string;
  serviceNames: string[];
  totalPrice?: number;
  date: string;
  day?: string;
  time: string;
  notes?: string;
  createdAt?: string;
}): string {
  const cleanNotes = booking.notes?.trim() || "None";
  const resolvedDay = booking.day || getDayName(booking.date);
  const serviceList = booking.serviceNames.join(", ");
  const totalAmount =
    typeof booking.totalPrice === "number" ? formatINR(booking.totalPrice) : "₹0";

  return [
    `*New Booking - ${salonConfig.brand.name}*`,
    "",
    `Booking ID: ${booking.id}`,
    `Name: ${booking.customerName}`,
    `Phone: ${booking.phone}`,
    `Service: ${serviceList}`,
    `Total: ${totalAmount}`,
    `Date: ${formatFullMonthDate(booking.date)}`,
    `Day: ${resolvedDay}`,
    `Time: ${formatTime12Hour(booking.time)}`,
    `Notes: ${cleanNotes}`,
    "",
    `Booked on: ${formatBookedOnTimestamp(booking.createdAt)}`,
  ].join("\n");
}

export function buildCustomerWhatsAppReply(booking: BookingRecord): string {
  const dateLabel = formatFullMonthDate(booking.date);
  const dayLabel = booking.day || getDayName(booking.date);
  const timeLabel = formatTime12Hour(booking.time);
  const servicesLabel = booking.serviceNames.join(", ");

  if (booking.status === "Confirmed") {
    return `Hello ${booking.customerName}, your appointment at ${salonConfig.brand.name} is confirmed for ${dateLabel}, ${dayLabel}, ${timeLabel} - ${servicesLabel}. Booking ID: ${booking.id}. See you soon!`;
  }

  return `Hello ${booking.customerName}, regarding your appointment at ${salonConfig.brand.name} on ${dateLabel}, ${dayLabel}, ${timeLabel} - ${servicesLabel}. Booking ID: ${booking.id}. Please let us know if you need any assistance or directions.`;
}

export function buildCustomerReminderWhatsAppMessage(
  booking: BookingRecord
): string {
  const dateLabel = formatFullMonthDate(booking.date);
  const dayLabel = booking.day || getDayName(booking.date);
  const timeLabel = formatTime12Hour(booking.time);
  return `Hello ${booking.customerName}, this is a gentle reminder of your appointment at ${salonConfig.brand.name} tomorrow (${dateLabel}, ${dayLabel}) at ${timeLabel} for ${booking.serviceNames.join(", ")}. Booking ID: ${booking.id}. See you soon!`;
}

export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  const cleanDigits = phoneDigits.replace(/\D/g, "");
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message)}`;
}

/**
 * Converts YYYY-MM-DD + "11:30 AM" into start/end Date parts in IST for calendar export.
 */
function parseSlotToDateParts(dateStr: string, timeStr: string): {
  year: number;
  month: number;
  day: number;
  hour24: number;
  minute: number;
} {
  const [year, month, day] = dateStr.split("-").map(Number);
  const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  let hour24 = 10;
  let minute = 0;
  if (match) {
    hour24 = parseInt(match[1], 10);
    minute = parseInt(match[2], 10);
    const period = match[3].toUpperCase();
    if (period === "PM" && hour24 !== 12) hour24 += 12;
    if (period === "AM" && hour24 === 12) hour24 = 0;
  }
  return { year, month, day, hour24, minute };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Generates a Google Calendar "Add Event" link in IST (+05:30 converted to UTC Z).
 */
export function buildGoogleCalendarUrl(booking: {
  id: string;
  serviceNames: string[];
  date: string;
  time: string;
  totalDurationMinutes: number;
}): string {
  const { year, month, day, hour24, minute } = parseSlotToDateParts(
    booking.date,
    booking.time
  );
  // IST is UTC+05:30 -> subtract 330 mins to get UTC
  const startUtcMs =
    Date.UTC(year, month - 1, day, hour24, minute) - 330 * 60 * 1000;
  const durationMs = Math.max(30, booking.totalDurationMinutes) * 60 * 1000;
  const endUtcMs = startUtcMs + durationMs;

  const fmt = (ms: number) =>
    new Date(ms)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

  const title = `${salonConfig.brand.name} – ${booking.serviceNames[0] || "Appointment"} (${booking.id})`;
  const details = `Booking ID: ${booking.id}\nServices: ${booking.serviceNames.join(", ")}\nPhone: ${salonConfig.contact.phoneDisplay}`;
  const location = `${salonConfig.brand.name}, ${salonConfig.contact.addressLine1}, ${salonConfig.contact.addressLine2}`;

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmt(startUtcMs)}/${fmt(endUtcMs)}`,
    details,
    location,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Generates an RFC-5545 .ics calendar file content string.
 */
export function buildIcsContent(booking: {
  id: string;
  serviceNames: string[];
  date: string;
  time: string;
  totalDurationMinutes: number;
}): string {
  const { year, month, day, hour24, minute } = parseSlotToDateParts(
    booking.date,
    booking.time
  );
  const startUtcMs =
    Date.UTC(year, month - 1, day, hour24, minute) - 330 * 60 * 1000;
  const endUtcMs =
    startUtcMs + Math.max(30, booking.totalDurationMinutes) * 60 * 1000;

  const fmt = (ms: number) => {
    const d = new Date(ms);
    return (
      `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
      `T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}00Z`
    );
  };

  const escapeIcs = (s: string) =>
    s.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/\n/g, "\\n");

  const uid = `${booking.id.replace("#", "")}@vetrisignature.in`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Vetri Signature Salon//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${fmt(Date.now())}`,
    `DTSTART:${fmt(startUtcMs)}`,
    `DTEND:${fmt(endUtcMs)}`,
    `SUMMARY:${escapeIcs(`${salonConfig.brand.name} – ${booking.serviceNames.join(", ")}`)}`,
    `DESCRIPTION:${escapeIcs(`Booking ID: ${booking.id}\nServices: ${booking.serviceNames.join(", ")}\nCall: ${salonConfig.contact.phoneDisplay}`)}`,
    `LOCATION:${escapeIcs(`${salonConfig.contact.addressLine1}, ${salonConfig.contact.addressLine2}`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
