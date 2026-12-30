"use client";

import { useMemo, useState } from "react";
import {
  addDays,
  buildConfirmWhatsAppMessage,
  buildWhatsAppUrl,
  formatDuration,
  formatFullMonthDate,
  formatINR,
  formatTime12Hour,
  generateSlotsForHours,
  getCurrentISTMinutes,
  getDayName,
  getTodayIST,
  intervalsOverlap,
  phoneToWhatsAppDigits,
  timeToMinutes,
} from "@/lib/format";
import {
  IconCalendar,
  IconCheck,
  IconClock,
  IconPhone,
  IconX,
  openWhatsAppLink,
  STATUS_BADGE_CLASSES,
  type AdminSectionId,
  type AppointmentTabFilter,
} from "@/components/admin/adminShared";
import type {
  AvailabilityConfig,
  BlockedSlot,
  BookingRecord,
  ClientWithStats,
  DayOfWeek,
} from "@/types/booking";

interface OverviewSectionProps {
  bookings: BookingRecord[];
  clients: ClientWithStats[];
  blocks: BlockedSlot[];
  availabilityConfig: AvailabilityConfig;
  onNavigate: (section: AdminSectionId) => void;
  onNavigateAppointments?: (preset: AppointmentTabFilter) => void;
  onFilterPending?: () => void;
  onEditBooking: (booking: BookingRecord) => void;
  onRejectBooking?: (booking: BookingRecord) => void;
  onChangeTimeBooking?: (booking: BookingRecord) => void;
  onQuickAddAtSlot: (date: string, time: string) => void;
  onRefresh?: () => Promise<void>;
}

export function OverviewSection({
  bookings,
  clients,
  blocks,
  availabilityConfig,
  onNavigate,
  onNavigateAppointments,
  onEditBooking,
  onRejectBooking,
  onChangeTimeBooking,
  onQuickAddAtSlot,
  onRefresh,
}: OverviewSectionProps) {
  const today = useMemo(() => getTodayIST(), []);
  const tomorrow = useMemo(() => addDays(today, 1), [today]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const pendingBookings = useMemo(() => {
    return bookings
      .filter((b) => b.status === "Pending")
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return (timeToMinutes(a.time) ?? 0) - (timeToMinutes(b.time) ?? 0);
      });
  }, [bookings]);

  const todaysBookings = useMemo(() => {
    return bookings
      .filter(
        (b) =>
          b.date === today &&
          b.status !== "Cancelled" &&
          b.status !== "No-show"
      )
      .sort(
        (a, b) => (timeToMinutes(a.time) ?? 0) - (timeToMinutes(b.time) ?? 0)
      );
  }, [bookings, today]);

  const counts = useMemo(() => {
    const pending = pendingBookings.length;
    const todayCount = todaysBookings.length;
    const upcoming = bookings.filter(
      (b) =>
        b.date >= tomorrow &&
        (b.status === "Pending" ||
          b.status === "Confirmed" ||
          b.status === "In Service")
    ).length;
    const completed = bookings.filter((b) => b.status === "Completed").length;
    const cancelled = bookings.filter(
      (b) => b.status === "Cancelled" || b.status === "No-show"
    ).length;

    return { pending, todayCount, upcoming, completed, cancelled };
  }, [bookings, pendingBookings.length, todaysBookings.length, tomorrow]);

  const todayTimeline = useMemo(() => {
    const dayName = getDayName(today) as DayOfWeek;
    const dayHours = availabilityConfig.weeklyHours[dayName];
    const slotLen = Math.max(15, availabilityConfig.slotLengthMinutes || 30);
    const capacity = Math.max(1, availabilityConfig.maxBookingsPerSlot || 1);
    const currentISTMins = getCurrentISTMinutes();

    if (!dayHours || !dayHours.enabled) {
      return { closed: true, rows: [], freeCount: 0 };
    }

    const slotTimes = generateSlotsForHours(
      dayHours.openTime,
      dayHours.closeTime,
      slotLen
    );
    const todayBlocks = blocks.filter((b) => b.date === today);
    const fullDayBlock = todayBlocks.find((b) => !b.startTime);
    const activeTodayBookings = bookings.filter(
      (b) =>
        b.date === today &&
        (b.status === "Pending" ||
          b.status === "Confirmed" ||
          b.status === "In Service")
    );

    let freeCount = 0;

    const rows = slotTimes.map((time) => {
      const sMin = timeToMinutes(time)!;
      const eMin = sMin + slotLen;

      const matchingBookings = activeTodayBookings.filter((b) => {
        const bStart = timeToMinutes(b.time);
        if (bStart === null) return false;
        const bEnd =
          bStart + Math.max(slotLen, b.totalDurationMinutes || slotLen);
        return intervalsOverlap(sMin, eMin, bStart, bEnd);
      });

      const matchingBlock =
        fullDayBlock ||
        todayBlocks.find((blk) => {
          if (!blk.startTime) return true;
          const bs = timeToMinutes(blk.startTime);
          if (bs === null) return false;
          const beRaw = blk.endTime ? timeToMinutes(blk.endTime) : null;
          const be = beRaw && beRaw > bs ? beRaw : bs + slotLen;
          return intervalsOverlap(sMin, eMin, bs, be);
        });

      const isPast = sMin <= currentISTMins;
      let stateLabel:
        | "Available"
        | "Booked"
        | "In Service"
        | "Blocked"
        | "Past" = "Available";

      if (matchingBookings.some((b) => b.status === "In Service")) {
        stateLabel = "In Service";
      } else if (matchingBookings.length >= capacity) {
        stateLabel = "Booked";
      } else if (matchingBlock) {
        stateLabel = "Blocked";
      } else if (isPast) {
        stateLabel = "Past";
      } else {
        stateLabel = "Available";
        freeCount += 1;
      }

      return {
        time,
        stateLabel,
        bookings: matchingBookings,
        blockReason: matchingBlock?.reason,
      };
    });

    return { closed: false, rows, freeCount };
  }, [availabilityConfig, blocks, bookings, today]);

  async function handleConfirmAndWhatsApp(booking: BookingRecord) {
    setConfirmingId(booking.id);
    setActionError(null);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: booking.id, status: "Confirmed" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not confirm booking.");
      if (onRefresh) await onRefresh();
      const waUrl = buildWhatsAppUrl(
        phoneToWhatsAppDigits(booking.phone),
        buildConfirmWhatsAppMessage(booking)
      );
      openWhatsAppLink(waUrl);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not confirm booking."
      );
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Clickable Summary Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigateAppointments?.("pending")}
          className={`text-left p-4 sm:p-5 rounded-xl bg-[#FFFFFF] border shadow-[0_2px_10px_-4px_rgba(41,28,20,0.06)] transition-colors cursor-pointer ${
            counts.pending > 0
              ? "border-[#B88636] bg-[#FFFDF8]"
              : "border-[#E8E1D7] hover:border-[#B88636]"
          }`}
        >
          <span className="text-sm font-semibold text-[#86531E] flex items-center justify-between">
            <span>Pending</span>
            {counts.pending > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-[#B88636]" />
            )}
          </span>
          <p className="text-[28px] sm:text-[32px] font-bold tabular-nums text-[#291C14] mt-1.5 leading-tight">
            {counts.pending}
          </p>
          <span className="text-sm text-[#62564C]">Needs review</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateAppointments?.("today")}
          className="text-left p-4 sm:p-5 rounded-xl bg-[#FFFFFF] border border-[#E8E1D7] shadow-[0_2px_10px_-4px_rgba(41,28,20,0.06)] hover:border-[#B88636] transition-colors cursor-pointer"
        >
          <span className="text-sm font-semibold text-[#62564C]">Today</span>
          <p className="text-[28px] sm:text-[32px] font-bold tabular-nums text-[#291C14] mt-1.5 leading-tight">
            {counts.todayCount}
          </p>
          <span className="text-sm text-[#62564C]">
            {todayTimeline.freeCount} open slots
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateAppointments?.("upcoming")}
          className="text-left p-4 sm:p-5 rounded-xl bg-[#FFFFFF] border border-[#E8E1D7] shadow-[0_2px_10px_-4px_rgba(41,28,20,0.06)] hover:border-[#B88636] transition-colors cursor-pointer"
        >
          <span className="text-sm font-semibold text-[#62564C]">Upcoming</span>
          <p className="text-[28px] sm:text-[32px] font-bold tabular-nums text-[#291C14] mt-1.5 leading-tight">
            {counts.upcoming}
          </p>
          <span className="text-sm text-[#62564C]">Tomorrow onwards</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateAppointments?.("completed")}
          className="text-left p-4 sm:p-5 rounded-xl bg-[#FFFFFF] border border-[#E8E1D7] shadow-[0_2px_10px_-4px_rgba(41,28,20,0.06)] hover:border-[#B88636] transition-colors cursor-pointer"
        >
          <span className="text-sm font-semibold text-[#62564C]">Completed</span>
          <p className="text-[28px] sm:text-[32px] font-bold tabular-nums text-[#291C14] mt-1.5 leading-tight">
            {counts.completed}
          </p>
          <span className="text-sm text-[#62564C]">Finished visits</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateAppointments?.("cancelled")}
          className="col-span-2 sm:col-span-1 text-left p-4 sm:p-5 rounded-xl bg-[#FFFFFF] border border-[#E8E1D7] shadow-[0_2px_10px_-4px_rgba(41,28,20,0.06)] hover:border-[#B88636] transition-colors cursor-pointer"
        >
          <span className="text-sm font-semibold text-[#62564C]">
            Rejected / Cancelled
          </span>
          <p className="text-[28px] sm:text-[32px] font-bold tabular-nums text-[#291C14] mt-1.5 leading-tight">
            {counts.cancelled}
          </p>
          <span className="text-sm text-[#62564C]">
            {clients.length} total clients
          </span>
        </button>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">
          {actionError}
        </div>
      )}

      {/* Pending Requests Queue (Shown First) */}
      <section className="bg-[#FFFFFF] border border-[#E8E1D7] rounded-xl p-4 sm:p-6 space-y-4 shadow-[0_2px_12px_-4px_rgba(41,28,20,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#E8E1D7]">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#291C14]">
              Pending Requests ({pendingBookings.length})
            </h2>
            <p className="text-sm text-[#62564C]">
              Confirm, reject, or reschedule new bookings. WhatsApp opens
              automatically after saving.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateAppointments?.("pending")}
            className="min-h-[44px] px-3 text-[15px] font-semibold text-[#86531E] hover:underline cursor-pointer"
          >
            View all bookings →
          </button>
        </div>

        {pendingBookings.length === 0 ? (
          <div className="py-8 text-center text-[16px] text-[#62564C]">
            No pending requests right now. You&apos;re all caught up.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingBookings.slice(0, 6).map((b) => (
              <div
                key={b.id}
                className="p-4 sm:p-5 rounded-xl border border-[#E8E1D7] bg-[#FAF7F2] space-y-3.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[18px] sm:text-[20px] font-semibold text-[#291C14] leading-snug">
                        {b.customerName}
                      </span>
                      <span className="text-xs text-[#62564C] font-mono">
                        {b.id}
                      </span>
                    </div>
                    <a
                      href={`tel:${b.phone}`}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#291C14] text-[#FAF7F2] text-sm font-semibold hover:bg-[#3B2B20] transition-colors"
                    >
                      <IconPhone className="w-4 h-4" />
                      <span className="tabular-nums">{b.phone}</span>
                    </a>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-md border text-xs font-semibold shrink-0 ${STATUS_BADGE_CLASSES[b.status]}`}
                  >
                    {b.status}
                  </span>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E8E1D7] rounded-lg p-3.5 space-y-2">
                  <p className="text-[16px] font-medium text-[#291C14]">
                    {b.serviceNames.join(", ")}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-1.5 text-[15px] font-medium text-[#62564C]">
                      <IconCalendar className="w-4 h-4 text-[#86531E]" />
                      {formatFullMonthDate(b.date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[18px] sm:text-[20px] font-bold tabular-nums text-[#291C14]">
                      <IconClock className="w-4 h-4 text-[#86531E]" />
                      {formatTime12Hour(b.time)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#62564C] pt-1 border-t border-[#E8E1D7]">
                    <span>{formatDuration(b.totalDurationMinutes)}</span>
                    <span className="text-[16px] font-bold tabular-nums text-[#291C14]">
                      {formatINR(b.totalPrice)}
                    </span>
                  </div>
                  {b.notes && (
                    <p className="text-sm text-[#62564C] bg-[#FAF7F2] border border-[#E8E1D7] rounded-md px-3 py-2">
                      Note: {b.notes}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={confirmingId === b.id}
                    onClick={() => void handleConfirmAndWhatsApp(b)}
                    className="min-h-[48px] px-3 rounded-lg bg-[#15803D] text-[#FFFFFF] text-[15px] font-semibold hover:bg-[#166534] disabled:opacity-60 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <IconCheck className="w-4 h-4" />
                    <span>{confirmingId === b.id ? "Saving..." : "Confirm"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTimeBooking?.(b)}
                    className="min-h-[48px] px-3 rounded-lg bg-[#86531E] text-[#FFFFFF] text-[15px] font-semibold hover:bg-[#6E4215] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <IconClock className="w-4 h-4" />
                    <span>Change Time</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectBooking?.(b)}
                    className="min-h-[48px] px-3 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] text-[15px] font-semibold hover:bg-[#FEE2E2] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <IconX className="w-4 h-4" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Today's Schedule */}
      <section className="bg-[#FFFFFF] border border-[#E8E1D7] rounded-xl p-4 sm:p-6 shadow-[0_2px_12px_-4px_rgba(41,28,20,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E8E1D7]">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#251D20]">
              Today&apos;s Schedule
            </h2>
            <p className="text-xs text-[#5C4D52] mt-0.5">
              {formatFullMonthDate(today)} ({getDayName(today)}) ·{" "}
              {availabilityConfig.slotLengthMinutes}-min slots
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("availability")}
              className="px-3 py-1.5 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-xs font-medium text-[#251D20] hover:border-[#582438] cursor-pointer"
            >
              Manage Hours
            </button>
            <button
              type="button"
              onClick={() => onNavigateAppointments?.("today")}
              className="px-3 py-1.5 rounded-md bg-[#582438] text-white text-xs font-medium hover:bg-[#461B2C] cursor-pointer"
            >
              Today&apos;s List →
            </button>
          </div>
        </div>

        {todayTimeline.closed ? (
          <div className="py-10 text-center text-sm text-[#5C4D52]">
            Salon is marked closed today in Availability settings.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[#E8DFDC] max-h-[480px] overflow-y-auto pr-1">
            {todayTimeline.rows.map((row) => {
              const slotPillClass =
                row.stateLabel === "Available"
                  ? "bg-[#ECFDF5] text-[#166534] border-[#A7F3D0]"
                  : row.stateLabel === "In Service"
                    ? "bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]"
                    : row.stateLabel === "Booked"
                      ? "bg-[#E99C87]/20 text-[#582438] border-[#E99C87]"
                      : row.stateLabel === "Blocked"
                        ? "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                        : "bg-[#F3ECE9] text-[#76656A] border-[#E8DFDC]";

              return (
                <div
                  key={row.time}
                  className="py-3 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-medium text-[#251D20] w-20 shrink-0">
                      {formatTime12Hour(row.time)}
                    </span>

                    <span
                      className={`px-2 py-0.5 rounded-md border text-xs font-medium shrink-0 ${slotPillClass}`}
                    >
                      {row.stateLabel}
                    </span>

                    <div className="min-w-0">
                      {row.bookings.length > 0 ? (
                        <div className="space-y-1">
                          {row.bookings.map((bk) => (
                            <div
                              key={bk.id}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <button
                                type="button"
                                onClick={() => onEditBooking(bk)}
                                className="text-sm font-medium text-[#251D20] hover:text-[#582438] transition-colors cursor-pointer text-left"
                              >
                                {bk.customerName}
                              </button>
                              <span className="text-xs text-[#5C4D52] truncate max-w-[220px]">
                                · {bk.serviceNames.join(", ")}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md border text-xs font-medium ${STATUS_BADGE_CLASSES[bk.status]}`}
                              >
                                {bk.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : row.blockReason ? (
                        <span className="text-xs text-[#991B1B]">
                          {row.blockReason}
                        </span>
                      ) : (
                        <span className="text-xs text-[#76656A]">
                          {row.stateLabel === "Past"
                            ? "Slot time passed"
                            : "Open chair"}
                        </span>
                      )}
                    </div>
                  </div>

                  {row.stateLabel === "Available" && (
                    <button
                      type="button"
                      onClick={() => onQuickAddAtSlot(today, row.time)}
                      className="px-3 py-1 rounded-md border border-[#582438]/35 bg-[#FAF7F5] text-xs font-medium text-[#582438] hover:bg-[#582438] hover:text-white transition-colors cursor-pointer"
                    >
                      + Book
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
