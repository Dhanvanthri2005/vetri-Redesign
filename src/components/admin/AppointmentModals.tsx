"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { salonConfig } from "@/config/salon";
import {
  buildRejectWhatsAppMessage,
  buildRescheduleWhatsAppMessage,
  buildWhatsAppUrl,
  formatBookedOnTimestamp,
  formatDuration,
  formatFullMonthDate,
  formatINR,
  formatTime12Hour,
  getDayName,
  getTodayIST,
  intervalsOverlap,
  normalizeIndianPhone,
  phoneToWhatsAppDigits,
  timeToMinutes,
} from "@/lib/format";
import {
  ALL_BOOKING_STATUSES,
  ConfirmDialog,
  IconCalendar,
  IconCheck,
  IconClock,
  IconX,
  openWhatsAppLink,
  ResponsiveSheet,
} from "@/components/admin/adminShared";
import type {
  BookingRecord,
  BookingStatus,
  ClientWithStats,
  PublicSlotInfo,
  SalonService,
} from "@/types/booking";

interface AvailabilityPayload {
  isClosedDay: boolean;
  isFullDayBlocked: boolean;
  fullDayReason?: string;
  slotLengthMinutes: number;
  closeTime: string;
  slots: PublicSlotInfo[];
}

function slotFitsDuration(
  startSlotTime: string,
  avail: AvailabilityPayload | null,
  durationMins: number
): boolean {
  if (!avail) return true;
  const startMin = timeToMinutes(startSlotTime);
  const closeMin = timeToMinutes(avail.closeTime);
  if (startMin === null || closeMin === null) return false;
  const needed = Math.max(avail.slotLengthMinutes, durationMins);
  const endMin = startMin + needed;
  if (endMin > closeMin) return false;
  const covered = avail.slots.filter((s) => {
    const sMin = timeToMinutes(s.time);
    if (sMin === null) return false;
    return intervalsOverlap(
      sMin,
      sMin + avail.slotLengthMinutes,
      startMin,
      endMin
    );
  });
  return covered.length > 0 && covered.every((s) => s.available);
}

/* ==================== REJECT APPOINTMENT MODAL / BOTTOM SHEET ==================== */

interface RejectAppointmentModalProps {
  booking: BookingRecord | null;
  onClose: () => void;
  onRejected: () => Promise<void>;
}

const QUICK_REJECT_REASONS = [
  "That time slot is already full.",
  "Your preferred stylist is unavailable at that time.",
  "The salon is closed during those hours.",
];

export function RejectAppointmentModal({
  booking,
  onClose,
  onRejected,
}: RejectAppointmentModalProps) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!booking) return null;

  async function handleReject() {
    if (!booking) return;
    setSaving(true);
    setError(null);
    try {
      const trimmedReason = reason.trim();
      const updatedInternalNotes = trimmedReason
        ? [booking.internalNotes?.trim(), `Rejection reason: ${trimmedReason}`]
            .filter(Boolean)
            .join("\n")
        : booking.internalNotes;

      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: booking.id,
          status: "Cancelled",
          internalNotes: updatedInternalNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not reject booking.");

      await onRejected();
      const waUrl = buildWhatsAppUrl(
        phoneToWhatsAppDigits(booking.phone),
        buildRejectWhatsAppMessage(booking, trimmedReason)
      );
      openWhatsAppLink(waUrl);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reject booking.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ResponsiveSheet
      open={Boolean(booking)}
      onClose={onClose}
      maxWidthClass="sm:max-w-md"
    >
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E8DFDC]">
          <div>
            <h3 className="text-lg font-semibold text-[#251D20]">
              Reject Booking?
            </h3>
            <p className="text-xs text-[#5C4D52] mt-0.5">
              {booking.customerName} · {formatFullMonthDate(booking.date)} at{" "}
              {formatTime12Hour(booking.time)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-md border border-[#E8DFDC] text-[#5C4D52] hover:text-[#251D20] cursor-pointer"
          >
            <IconX className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#5C4D52]">
          This will release the slot on the website and open WhatsApp so you can
          send the rejection message.
        </p>

        <div className="space-y-2">
          <label
            htmlFor="reject-reason"
            className="block text-xs font-medium text-[#251D20]"
          >
            Reason (optional — included in WhatsApp message)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REJECT_REASONS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className="px-2.5 py-1 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-[11px] text-[#5C4D52] hover:border-[#582438] hover:text-[#251D20] cursor-pointer text-left"
              >
                {preset}
              </button>
            ))}
          </div>
          <textarea
            id="reject-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional note for the customer..."
            className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20] focus:outline-none focus:border-[#582438]"
          />
        </div>

        {error && (
          <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md p-2.5">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm font-medium text-[#251D20] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleReject()}
            className="w-full sm:w-auto px-5 py-2.5 rounded-md bg-[#B9382C] text-white text-sm font-medium hover:bg-[#991B1B] disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Saving..." : "Reject & Open WhatsApp"}
          </button>
        </div>
      </div>
    </ResponsiveSheet>
  );
}

/* ==================== CHANGE TIME MODAL / BOTTOM SHEET ==================== */

interface ChangeTimeModalProps {
  booking: BookingRecord | null;
  onClose: () => void;
  onRescheduled: () => Promise<void>;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function ChangeTimeModal({
  booking,
  onClose,
  onRescheduled,
}: ChangeTimeModalProps) {
  const today = useMemo(() => getTodayIST(), []);
  const initialDate = booking?.date && booking.date >= today ? booking.date : today;
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedTime, setSelectedTime] = useState(booking?.time || "");
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const [y, m] = initialDate.split("-").map(Number);
    return { year: y, month: m };
  });

  const [avail, setAvail] = useState<AvailabilityPayload | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSlotsForDate = useCallback(
    async (targetDate: string, bookingId: string) => {
      try {
        const res = await fetch(
          `/api/availability?date=${encodeURIComponent(targetDate)}&excludeBookingId=${encodeURIComponent(bookingId)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = (await res.json()) as AvailabilityPayload;
          setAvail(data);
        }
      } catch {
        // ignore
      } finally {
        setLoadingSlots(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!booking || !selectedDate) return;
    let cancelled = false;
    fetch(
      `/api/availability?date=${encodeURIComponent(selectedDate)}&excludeBookingId=${encodeURIComponent(booking.id)}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? (res.json() as Promise<AvailabilityPayload>) : null))
      .then((data) => {
        if (!cancelled && data) setAvail(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [booking, selectedDate]);

  const calendarCells = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDay = new Date(Date.UTC(year, month - 1, 1));
    const startOffset = (firstDay.getUTCDay() + 6) % 7; // Mon = 0
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells: (string | null)[] = Array.from(
      { length: startOffset },
      () => null
    );
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(
        `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      );
    }
    return cells;
  }, [calendarMonth]);

  const freeSlots = useMemo(() => {
    if (!avail || !booking || avail.isClosedDay || avail.isFullDayBlocked) {
      return [];
    }
    const duration = Math.max(30, booking.totalDurationMinutes || 30);
    return avail.slots.filter((s) => slotFitsDuration(s.time, avail, duration));
  }, [avail, booking]);

  if (!booking) return null;

  function shiftMonth(delta: number) {
    setCalendarMonth((prev) => {
      let m = prev.month + delta;
      let y = prev.year;
      if (m < 1) {
        m = 12;
        y -= 1;
      } else if (m > 12) {
        m = 1;
        y += 1;
      }
      return { year: y, month: m };
    });
  }

  async function handleSaveTime() {
    if (!booking) return;
    if (!selectedDate || !selectedTime) {
      setError("Please select a date and an available time slot.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: booking.id,
          date: selectedDate,
          time: selectedTime,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          await loadSlotsForDate(selectedDate, booking.id);
        }
        throw new Error(data.error || "Selected slot is no longer available.");
      }

      const updatedBooking: BookingRecord = data.booking || {
        ...booking,
        date: selectedDate,
        time: selectedTime,
      };
      await onRescheduled();

      const waUrl = buildWhatsAppUrl(
        phoneToWhatsAppDigits(updatedBooking.phone),
        buildRescheduleWhatsAppMessage(updatedBooking)
      );
      openWhatsAppLink(waUrl);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reschedule.");
    } finally {
      setSaving(false);
    }
  }

  const selectedSlotValid = freeSlots.some((s) => s.time === selectedTime);

  return (
    <ResponsiveSheet
      open={Boolean(booking)}
      onClose={onClose}
      maxWidthClass="sm:max-w-xl"
    >
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E8DFDC]">
          <div>
            <h3 className="text-lg font-semibold text-[#251D20]">
              Change Appointment Time
            </h3>
            <p className="text-xs text-[#5C4D52] mt-0.5">
              {booking.customerName} · {booking.serviceNames.join(", ")} (
              {formatDuration(booking.totalDurationMinutes)})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-md border border-[#E8DFDC] text-[#5C4D52] hover:text-[#251D20] cursor-pointer"
          >
            <IconX className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Calendar */}
        <div className="rounded-lg border border-[#E8DFDC] bg-[#FAF7F5] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#251D20] flex items-center gap-1.5">
              <IconCalendar className="w-4 h-4 text-[#582438]" />
              {MONTH_NAMES[calendarMonth.month - 1]} {calendarMonth.year}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="px-2.5 py-1 rounded border border-[#E8DFDC] bg-[#FFFFFF] text-xs text-[#251D20] cursor-pointer"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => {
                  const [y, m] = today.split("-").map(Number);
                  setCalendarMonth({ year: y, month: m });
                  setSelectedDate(today);
                  setSelectedTime("");
                }}
                className="px-2.5 py-1 rounded border border-[#E8DFDC] bg-[#FFFFFF] text-xs font-medium text-[#582438] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="px-2.5 py-1 rounded border border-[#E8DFDC] bg-[#FFFFFF] text-xs text-[#251D20] cursor-pointer"
              >
                →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#76656A]">
            {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cellDate, idx) => {
              if (!cellDate) return <div key={`empty-${idx}`} className="h-9" />;
              const isPast = cellDate < today;
              const isSelected = cellDate === selectedDate;
              const isToday = cellDate === today;

              return (
                <button
                  key={cellDate}
                  type="button"
                  disabled={isPast}
                  onClick={() => {
                    setSelectedDate(cellDate);
                    setSelectedTime("");
                  }}
                  className={`h-9 rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    isSelected
                      ? "bg-[#582438] text-white"
                      : isToday
                        ? "border border-[#E99C87] bg-[#FFFFFF] text-[#582438]"
                        : "bg-[#FFFFFF] text-[#251D20] hover:border hover:border-[#582438]"
                  }`}
                >
                  {Number(cellDate.slice(8, 10))}
                </button>
              );
            })}
          </div>
        </div>

        {/* Free Time Slots Grid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#251D20] flex items-center gap-1.5">
              <IconClock className="w-4 h-4 text-[#582438]" />
              Available Slots on {formatFullMonthDate(selectedDate)}
            </span>
            <span className="text-[11px] text-[#76656A]">
              Needs {formatDuration(booking.totalDurationMinutes)}
            </span>
          </div>

          {loadingSlots ? (
            <div className="py-6 text-center text-xs text-[#5C4D52]">
              Checking free slots...
            </div>
          ) : avail?.isClosedDay ? (
            <div className="py-6 text-center text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              Salon is closed on {getDayName(selectedDate)}s.
            </div>
          ) : avail?.isFullDayBlocked ? (
            <div className="py-6 text-center text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              Day blocked: {avail.fullDayReason || "Unavailable"}
            </div>
          ) : freeSlots.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#5C4D52] bg-[#FAF7F5] border border-[#E8DFDC] rounded-md">
              No free slots available for{" "}
              {formatDuration(booking.totalDurationMinutes)} on this date. Try
              another day.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-1">
              {freeSlots.map((slot) => {
                const active = selectedTime === slot.time;
                return (
                  <button
                    key={slot.time}
                    type="button"
                    onClick={() => setSelectedTime(slot.time)}
                    className={`py-2.5 px-2 rounded-md border text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                      active
                        ? "bg-[#582438] text-white border-[#582438]"
                        : "bg-[#FFFFFF] text-[#251D20] border-[#E8DFDC] hover:border-[#582438]"
                    }`}
                  >
                    {active && <IconCheck className="w-3.5 h-3.5" />}
                    <span>{formatTime12Hour(slot.time)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {error && (
          <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md p-2.5">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-[#E8DFDC]">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm font-medium text-[#251D20] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !selectedSlotValid}
            onClick={() => void handleSaveTime()}
            className="w-full sm:w-auto px-5 py-2.5 rounded-md bg-[#582438] text-white text-sm font-medium hover:bg-[#461B2C] disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Updating..." : "Save & Open WhatsApp"}
          </button>
        </div>
      </div>
    </ResponsiveSheet>
  );
}

/* ==================== EDIT APPOINTMENT MODAL ==================== */

interface EditAppointmentModalProps {
  booking: BookingRecord | null;
  services: SalonService[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function EditAppointmentModal({
  booking,
  services,
  onClose,
  onSaved,
}: EditAppointmentModalProps) {
  const [serviceIds, setServiceIds] = useState<string[]>(
    booking?.serviceIds || []
  );
  const [date, setDate] = useState(booking?.date || "");
  const [time, setTime] = useState(booking?.time || "");
  const [stylist, setStylist] = useState(booking?.preferredStylist || "");
  const [status, setStatus] = useState<BookingStatus>(
    booking?.status || "Pending"
  );
  const [notes, setNotes] = useState(booking?.notes || "");
  const [internalNotes, setInternalNotes] = useState(
    booking?.internalNotes || ""
  );

  const [avail, setAvail] = useState<AvailabilityPayload | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    "cancel" | "delete" | null
  >(null);
  const [rescheduledBooking, setRescheduledBooking] =
    useState<BookingRecord | null>(null);

  const loadSlots = useCallback(
    async (targetDate: string, bookingId: string) => {
      if (!targetDate) return;
      try {
        const res = await fetch(
          `/api/availability?date=${encodeURIComponent(targetDate)}&excludeBookingId=${encodeURIComponent(bookingId)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = (await res.json()) as AvailabilityPayload;
          setAvail(data);
        }
      } catch {
        // ignore
      }
    },
    []
  );

  useEffect(() => {
    if (!booking || !date) return;
    let cancelled = false;
    async function fetchSlots() {
      try {
        const res = await fetch(
          `/api/availability?date=${encodeURIComponent(date)}&excludeBookingId=${encodeURIComponent(booking!.id)}`,
          { cache: "no-store" }
        );
        if (res.ok && !cancelled) {
          const data = (await res.json()) as AvailabilityPayload;
          setAvail(data);
        }
      } catch {
        // ignore
      }
    }
    void fetchSlots();
    return () => {
      cancelled = true;
    };
  }, [booking, date]);

  const selectedServices = useMemo(
    () => services.filter((s) => serviceIds.includes(s.id)),
    [services, serviceIds]
  );

  const totalPrice = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.price, 0),
    [selectedServices]
  );
  const totalDuration = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0),
    [selectedServices]
  );

  if (!booking) return null;

  const isHoldingStatus =
    status === "Pending" || status === "Confirmed" || status === "In Service";

  const selectedSlotAvailable =
    !isHoldingStatus ||
    !avail ||
    (!avail.isClosedDay &&
      !avail.isFullDayBlocked &&
      slotFitsDuration(time, avail, totalDuration));

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!booking) return;
    if (selectedServices.length === 0) {
      setError("Select at least one service.");
      return;
    }
    if (!date || !time) {
      setError("Date and time are required.");
      return;
    }
    if (isHoldingStatus && avail && !selectedSlotAvailable) {
      setError(
        "The selected slot is unavailable or too short for the selected services."
      );
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: booking.id,
          serviceIds,
          date,
          time,
          preferredStylist: stylist,
          status,
          notes,
          internalNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          await loadSlots(date, booking.id);
        }
        throw new Error(data.error || "Failed to save changes.");
      }

      await onSaved();
      if (data.rescheduled) {
        setRescheduledBooking(data.booking);
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDanger() {
    if (!booking || !confirmAction) return;
    setSaving(true);
    setError(null);
    try {
      if (confirmAction === "cancel") {
        const res = await fetch("/api/admin/bookings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: booking.id, status: "Cancelled" }),
        });
        if (!res.ok) throw new Error("Failed to cancel appointment.");
      } else {
        const res = await fetch(
          `/api/admin/bookings?id=${encodeURIComponent(booking.id)}`,
          { method: "DELETE" }
        );
        if (!res.ok) throw new Error("Failed to delete appointment.");
      }
      setConfirmAction(null);
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ResponsiveSheet
      open={Boolean(booking)}
      onClose={onClose}
      maxWidthClass="sm:max-w-3xl"
    >
      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E8DFDC]">
          <div>
            <span className="font-mono text-xs text-[#582438] font-medium">
              Edit Appointment · {booking.id}
            </span>
            <h3 className="text-xl sm:text-2xl font-semibold text-[#251D20] mt-0.5">
              {booking.customerName}
            </h3>
            <p className="text-xs text-[#5C4D52] mt-0.5">
              {booking.phone} · Booked on{" "}
              {formatBookedOnTimestamp(booking.createdAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-xs font-medium text-[#5C4D52] hover:text-[#251D20] cursor-pointer"
          >
            Close ✕
          </button>
        </div>

        {rescheduledBooking && (
          <div className="p-4 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] space-y-3">
            <p className="text-sm font-medium text-[#166534]">
              Appointment rescheduled! New schedule:{" "}
              {formatFullMonthDate(rescheduledBooking.date)} at{" "}
              {formatTime12Hour(rescheduledBooking.time)}.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={buildWhatsAppUrl(
                  phoneToWhatsAppDigits(rescheduledBooking.phone),
                  buildRescheduleWhatsAppMessage(rescheduledBooking)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-md bg-[#582438] text-white text-xs font-medium"
              >
                Notify Client on WhatsApp ↗
              </a>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md border border-[#E8DFDC] bg-[#FFFFFF] text-xs text-[#251D20] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        {!rescheduledBooking && (
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-[#5C4D52]">
                  Service(s) *
                </label>
                <span className="text-xs font-semibold text-[#251D20]">
                  {formatINR(totalPrice)} · {formatDuration(totalDuration)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-3 rounded-lg border border-[#E8DFDC] bg-[#FAF7F5]">
                {services.map((svc) => {
                  const checked = serviceIds.includes(svc.id);
                  return (
                    <label
                      key={svc.id}
                      className={`flex items-center justify-between gap-2 p-2 rounded-md border text-xs cursor-pointer ${
                        checked
                          ? "bg-[#FFFFFF] border-[#582438] text-[#251D20]"
                          : "border-transparent hover:bg-[#FFFFFF]/70 text-[#5C4D52]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setServiceIds((prev) =>
                              prev.includes(svc.id)
                                ? prev.filter((id) => id !== svc.id)
                                : [...prev, svc.id]
                            )
                          }
                        />
                        <span className="truncate font-medium">{svc.name}</span>
                      </span>
                      <span className="font-mono shrink-0">
                        {formatINR(svc.price)} · {svc.durationMinutes}m
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5C4D52] mb-1">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
                />
                <span className="text-xs text-[#582438] block mt-1">
                  {getDayName(date)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4D52] mb-1">
                  Time *
                </label>
                <select
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm font-mono text-[#251D20]"
                >
                  {avail?.slots.length ? (
                    avail.slots.map((s) => {
                      const fits =
                        !isHoldingStatus ||
                        slotFitsDuration(s.time, avail, totalDuration);
                      return (
                        <option
                          key={s.time}
                          value={s.time}
                          disabled={isHoldingStatus && !fits}
                        >
                          {formatTime12Hour(s.time)}
                          {!s.available
                            ? ` (${s.state.replace("_", " ")})`
                            : !fits
                              ? " (Too short)"
                              : ""}
                        </option>
                      );
                    })
                  ) : (
                    <option value={time}>{formatTime12Hour(time)}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4D52] mb-1">
                  Stylist
                </label>
                <select
                  value={stylist}
                  onChange={(e) => setStylist(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
                >
                  <option value="">Any available stylist</option>
                  {salonConfig.stylists.map((st) => (
                    <option key={st.id} value={st.name}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4D52] mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BookingStatus)}
                  className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
                >
                  {ALL_BOOKING_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {isHoldingStatus && avail && !selectedSlotAvailable && (
              <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                Warning: {formatTime12Hour(time)} on {formatFullMonthDate(date)}{" "}
                is already occupied, blocked, or cannot fit{" "}
                {formatDuration(totalDuration)}.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5C4D52] mb-1">
                  Customer Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C4D52] mb-1">
                  Internal Owner Notes (Private)
                </label>
                <textarea
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Formula mix, rejection reason, follow-up..."
                  className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
                />
              </div>
            </div>

            {booking.history && booking.history.length > 0 && (
              <div className="p-3 rounded-md bg-[#FAF7F5] border border-[#E8DFDC] space-y-1.5">
                <span className="text-xs font-medium text-[#76656A] block">
                  Edit History
                </span>
                <ul className="space-y-1 max-h-28 overflow-y-auto text-xs">
                  {[...booking.history].reverse().map((h, i) => (
                    <li key={i} className="text-[#5C4D52]">
                      <span className="font-mono text-[#251D20]">
                        {formatBookedOnTimestamp(h.timestamp)}
                      </span>{" "}
                      ({h.actor}): {h.summary}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8DFDC]">
              <div className="flex items-center gap-2">
                {booking.status !== "Cancelled" && (
                  <button
                    type="button"
                    onClick={() => setConfirmAction("cancel")}
                    className="px-3.5 py-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] text-xs font-medium text-[#991B1B] cursor-pointer"
                  >
                    Cancel Appointment
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmAction("delete")}
                  className="px-3.5 py-2 rounded-md border border-[#E8DFDC] text-xs font-medium text-[#991B1B] hover:border-[#FECACA] cursor-pointer"
                >
                  Delete Booking
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-xs font-medium text-[#251D20] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-md bg-[#582438] text-white text-xs font-medium hover:bg-[#461B2C] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction === "delete"
            ? "Delete Booking Permanently?"
            : "Cancel Appointment?"
        }
        description={
          confirmAction === "delete"
            ? `Permanently delete ${booking.id} (${booking.customerName})? Its slot will be released immediately.`
            : `Mark ${booking.id} (${booking.customerName}) as Cancelled? Its slot will be released on the website immediately.`
        }
        confirmLabel={
          confirmAction === "delete" ? "Delete Booking" : "Cancel Appointment"
        }
        danger
        busy={saving}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void handleConfirmDanger()}
      />
    </ResponsiveSheet>
  );
}

/* ==================== ADD WALK-IN / PHONE APPOINTMENT MODAL ==================== */

interface AddAppointmentModalProps {
  open: boolean;
  initialDate?: string;
  initialTime?: string;
  services: SalonService[];
  clients: ClientWithStats[];
  onClose: () => void;
  onCreated: () => Promise<void>;
}

export function AddAppointmentModal({
  open,
  initialDate,
  initialTime,
  services,
  clients,
  onClose,
  onCreated,
}: AddAppointmentModalProps) {
  const today = useMemo(() => getTodayIST(), []);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState<BookingRecord["gender"]>("Woman");
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [date, setDate] = useState(initialDate || today);
  const [time, setTime] = useState(initialTime || "");
  const [stylist, setStylist] = useState("");
  const [status, setStatus] = useState<BookingStatus>("Confirmed");
  const [notes, setNotes] = useState("");

  const [avail, setAvail] = useState<AvailabilityPayload | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !date) return;
    let cancelled = false;
    fetch(`/api/availability?date=${encodeURIComponent(date)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((data: AvailabilityPayload) => {
        if (!cancelled) setAvail(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [date, open]);

  const selectedServices = useMemo(
    () => services.filter((s) => serviceIds.includes(s.id)),
    [services, serviceIds]
  );
  const totalPrice = useMemo(
    () => selectedServices.reduce((s, x) => s + x.price, 0),
    [selectedServices]
  );
  const totalDuration = useMemo(
    () => selectedServices.reduce((s, x) => s + x.durationMinutes, 0),
    [selectedServices]
  );

  if (!open) return null;

  function handleSelectExistingClient(clientId: string) {
    setSelectedClientId(clientId);
    const found = clients.find((c) => c.id === clientId);
    if (found) {
      setCustomerName(found.name);
      setPhone(found.phone);
      setEmail(found.email || "");
      setGender(found.gender);
      setStylist(found.preferredStylist || "");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (customerName.trim().length < 2) {
      setError("Client name is required.");
      return;
    }
    if (!normalizeIndianPhone(phone)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (selectedServices.length === 0) {
      setError("Select at least one service.");
      return;
    }
    if (!date || !time) {
      setError("Select appointment date and time.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          phone,
          email: email || undefined,
          gender,
          serviceIds,
          date,
          time,
          preferredStylist: stylist || undefined,
          status,
          notes: notes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create booking.");
      setSelectedClientId("");
      setCustomerName("");
      setPhone("");
      setEmail("");
      setServiceIds([]);
      setNotes("");
      await onCreated();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create appointment."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      maxWidthClass="sm:max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E8DFDC]">
          <div>
            <h3 className="text-lg font-semibold text-[#251D20]">
              Add Walk-In / Phone Appointment
            </h3>
            <p className="text-xs text-[#5C4D52]">
              Immediately blocks the chosen slot(s) on the website.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-[#5C4D52] cursor-pointer"
          >
            <IconX className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#5C4D52] mb-1">
            Existing Client (Optional Quick Fill)
          </label>
          <select
            value={selectedClientId}
            onChange={(e) => handleSelectExistingClient(e.target.value)}
            className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
          >
            <option value="">— New client or enter manually —</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.phone})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#5C4D52] mb-1">
              Client Name *
            </label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C4D52] mb-1">
              Mobile (+91) *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98400 12345"
              className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C4D52] mb-1">
              Gender
            </label>
            <select
              value={gender}
              onChange={(e) =>
                setGender(e.target.value as BookingRecord["gender"])
              }
              className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
            >
              <option value="Woman">Woman</option>
              <option value="Man">Man</option>
              <option value="Child / Kid">Child / Kid</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-[#5C4D52]">
              Services *
            </label>
            <span className="text-xs font-semibold text-[#251D20]">
              {formatINR(totalPrice)} · {formatDuration(totalDuration || 0)}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-2.5 rounded-lg border border-[#E8DFDC] bg-[#FAF7F5]">
            {services
              .filter((s) => s.active !== false)
              .map((svc) => {
                const checked = serviceIds.includes(svc.id);
                return (
                  <label
                    key={svc.id}
                    className={`flex items-center justify-between gap-2 p-2 rounded-md border text-xs cursor-pointer ${
                      checked
                        ? "bg-[#FFFFFF] border-[#582438] text-[#251D20]"
                        : "border-transparent text-[#5C4D52]"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setServiceIds((prev) =>
                            prev.includes(svc.id)
                              ? prev.filter((id) => id !== svc.id)
                              : [...prev, svc.id]
                          )
                        }
                      />
                      <span className="truncate">{svc.name}</span>
                    </span>
                    <span className="font-mono shrink-0">
                      {formatINR(svc.price)}
                    </span>
                  </label>
                );
              })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#5C4D52] mb-1">
              Date *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C4D52] mb-1">
              Time Slot *
            </label>
            <select
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm font-mono text-[#251D20]"
            >
              <option value="">Select time</option>
              {avail?.slots.map((s) => {
                const fits = slotFitsDuration(
                  s.time,
                  avail,
                  totalDuration || 30
                );
                return (
                  <option key={s.time} value={s.time} disabled={!fits}>
                    {formatTime12Hour(s.time)}
                    {!s.available
                      ? ` (${s.state})`
                      : !fits
                        ? " (Too short)"
                        : ""}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C4D52] mb-1">
              Stylist
            </label>
            <select
              value={stylist}
              onChange={(e) => setStylist(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
            >
              <option value="">Any stylist</option>
              {salonConfig.stylists.map((st) => (
                <option key={st.id} value={st.name}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C4D52] mb-1">
              Initial Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as BookingStatus)}
              className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
            >
              <option value="Confirmed">Confirmed</option>
              <option value="Pending">Pending</option>
              <option value="In Service">In Service</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#5C4D52] mb-1">
            Notes
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Walk-in preferences, notes..."
            className="w-full px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#251D20]"
          />
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-xs font-medium text-[#251D20] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto px-5 py-2.5 rounded-md bg-[#582438] text-white text-xs font-medium hover:bg-[#461B2C] cursor-pointer disabled:opacity-60"
          >
            {saving ? "Booking..." : "Create Appointment"}
          </button>
        </div>
      </form>
    </ResponsiveSheet>
  );
}
