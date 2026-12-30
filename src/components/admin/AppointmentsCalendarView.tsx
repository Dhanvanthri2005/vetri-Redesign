"use client";

import { useMemo, useState } from "react";
import {
  addDays,
  formatDisplayDate,
  formatFullMonthDate,
  formatTime12Hour,
  generateSlotsForHours,
  getCurrentISTMinutes,
  getDayName,
  intervalsOverlap,
  timeToMinutes,
} from "@/lib/format";
import { STATUS_BADGE_CLASSES } from "@/components/admin/adminShared";
import type {
  AvailabilityConfig,
  BlockedSlot,
  BookingRecord,
  DayOfWeek,
} from "@/types/booking";

type CalendarSubView = "day" | "week" | "month";

interface AppointmentsCalendarViewProps {
  today: string;
  bookings: BookingRecord[];
  blocks: BlockedSlot[];
  availabilityConfig: AvailabilityConfig;
  onEditBooking: (booking: BookingRecord) => void;
  onAddBookingAt: (date?: string, time?: string) => void;
}

export function AppointmentsCalendarView({
  today,
  bookings,
  blocks,
  availabilityConfig,
  onEditBooking,
  onAddBookingAt,
}: AppointmentsCalendarViewProps) {
  const [calendarSubView, setCalendarSubView] =
    useState<CalendarSubView>("day");
  const [calendarDate, setCalendarDate] = useState<string>(today);

  const calendarDaySlots = useMemo(() => {
    const dayName = getDayName(calendarDate) as DayOfWeek;
    const dayHours = availabilityConfig.weeklyHours[dayName];
    const slotLen = Math.max(15, availabilityConfig.slotLengthMinutes || 30);
    if (!dayHours || !dayHours.enabled) return [];

    const slotStrings = generateSlotsForHours(
      dayHours.openTime,
      dayHours.closeTime,
      slotLen
    );
    const dayBlocks = blocks.filter((b) => b.date === calendarDate);
    const fullDayBlock = dayBlocks.find((b) => !b.startTime);
    const dayBookings = bookings.filter(
      (b) =>
        b.date === calendarDate &&
        b.status !== "Cancelled" &&
        b.status !== "No-show"
    );
    const nowMins = getCurrentISTMinutes();

    return slotStrings.map((slotTime) => {
      const sMin = timeToMinutes(slotTime)!;
      const eMin = sMin + slotLen;
      const overlappingBookings = dayBookings.filter((b) => {
        const bs = timeToMinutes(b.time);
        if (bs === null) return false;
        const be = bs + Math.max(slotLen, b.totalDurationMinutes || slotLen);
        return intervalsOverlap(sMin, eMin, bs, be);
      });
      const blocking =
        fullDayBlock ||
        dayBlocks.find((blk) => {
          if (!blk.startTime) return true;
          const bs = timeToMinutes(blk.startTime);
          if (bs === null) return false;
          const beRaw = blk.endTime ? timeToMinutes(blk.endTime) : null;
          const be = beRaw && beRaw > bs ? beRaw : bs + slotLen;
          return intervalsOverlap(sMin, eMin, bs, be);
        });
      const isPast =
        calendarDate < today || (calendarDate === today && sMin <= nowMins);

      return {
        time: slotTime,
        bookings: overlappingBookings,
        blockReason: blocking?.reason,
        isPast,
      };
    });
  }, [availabilityConfig, blocks, bookings, calendarDate, today]);

  const calendarWeekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(calendarDate, i));
  }, [calendarDate]);

  const calendarMonthCells = useMemo(() => {
    const [y, m] = calendarDate.split("-").map(Number);
    const firstDay = new Date(Date.UTC(y, m - 1, 1));
    const startOffset = (firstDay.getUTCDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: (string | null)[] = Array.from(
      { length: startOffset },
      () => null
    );
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(
        `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      );
    }
    return cells;
  }, [calendarDate]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-sm border border-rule bg-ivory p-1">
          {(["day", "week", "month"] as const).map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setCalendarSubView(sub)}
              className={`px-3.5 py-1.5 rounded-sm text-xs font-medium cursor-pointer ${
                calendarSubView === sub
                  ? "bg-gold text-on-gold"
                  : "text-taupe hover:text-ink"
              }`}
            >
              {sub}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setCalendarDate(
                addDays(
                  calendarDate,
                  calendarSubView === "month"
                    ? -30
                    : calendarSubView === "week"
                      ? -7
                      : -1
                )
              )
            }
            className="px-3 py-1.5 rounded-sm border border-rule bg-ivory text-xs cursor-pointer"
          >
            ←
          </button>
          <input
            type="date"
            value={calendarDate}
            onChange={(e) => e.target.value && setCalendarDate(e.target.value)}
            className="px-3 py-1.5 rounded-sm border border-rule bg-ivory text-xs font-mono text-ink"
          />
          <button
            type="button"
            onClick={() => setCalendarDate(today)}
            className="px-3 py-1.5 rounded-sm border border-rule bg-ivory text-xs cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() =>
              setCalendarDate(
                addDays(
                  calendarDate,
                  calendarSubView === "month"
                    ? 30
                    : calendarSubView === "week"
                      ? 7
                      : 1
                )
              )
            }
            className="px-3 py-1.5 rounded-sm border border-rule bg-ivory text-xs cursor-pointer"
          >
            →
          </button>
        </div>
      </div>

      {calendarSubView === "day" && (
        <div className="rounded-sm border border-rule bg-ivory p-4 space-y-2">
          <p className="font-display text-xl text-ink pb-2 border-b border-rule">
            {formatFullMonthDate(calendarDate)} ({getDayName(calendarDate)})
          </p>
          {calendarDaySlots.length === 0 ? (
            <p className="py-8 text-center text-taupe">
              Salon is closed on {getDayName(calendarDate)}s.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
              {calendarDaySlots.map((slot) => {
                const hasBooking = slot.bookings.length > 0;
                const isBlocked = Boolean(slot.blockReason);
                return (
                  <div
                    key={slot.time}
                    className={`p-3.5 rounded-sm border ${
                      hasBooking
                        ? "bg-gold/12 border-gold/50"
                        : isBlocked
                          ? "bg-terracotta/10 border-terracotta/35"
                          : slot.isPast
                            ? "bg-parchment/40 border-rule/50 opacity-65"
                            : "bg-surface border-rule"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-ink">
                        {formatTime12Hour(slot.time)}
                      </span>
                      {hasBooking ? (
                        <span className="font-mono text-xs text-gold">
                          Occupied
                        </span>
                      ) : isBlocked ? (
                        <span className="font-mono text-xs text-terracotta">
                          Blocked
                        </span>
                      ) : slot.isPast ? (
                        <span className="font-mono text-xs text-muted">
                          Past
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAddBookingAt(calendarDate, slot.time)}
                          className="font-mono text-xs text-[#184B2F] dark:text-[#9BE3B8] hover:underline cursor-pointer"
                        >
                          + Free · Book
                        </button>
                      )}
                    </div>

                    {hasBooking ? (
                      <div className="mt-2 space-y-1">
                        {slot.bookings.map((bk) => (
                          <button
                            key={bk.id}
                            type="button"
                            onClick={() => onEditBooking(bk)}
                            className="w-full text-left p-2 rounded-sm bg-surface border border-rule hover:border-gold cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-ink truncate">
                                {bk.customerName}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded-sm text-xs border ${STATUS_BADGE_CLASSES[bk.status]}`}
                              >
                                {bk.status}
                              </span>
                            </div>
                            <span className="text-[13px] text-taupe block truncate">
                              {bk.serviceNames.join(", ")}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : isBlocked ? (
                      <p className="text-xs text-terracotta mt-1.5">
                        {slot.blockReason}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {calendarSubView === "week" && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {calendarWeekDays.map((d) => {
            const dayBookings = bookings
              .filter(
                (b) =>
                  b.date === d &&
                  b.status !== "Cancelled" &&
                  b.status !== "No-show"
              )
              .sort(
                (a, b) =>
                  (timeToMinutes(a.time) ?? 0) - (timeToMinutes(b.time) ?? 0)
              );
            const fullBlock = blocks.find(
              (blk) => blk.date === d && !blk.startTime
            );
            return (
              <div
                key={d}
                className={`p-3 rounded-sm border bg-ivory flex flex-col gap-2 min-h-[220px] ${
                  d === today ? "border-gold" : "border-rule"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setCalendarDate(d);
                    setCalendarSubView("day");
                  }}
                  className="text-left pb-2 border-b border-rule cursor-pointer"
                >
                  <span className="font-mono text-xs text-gold block">
                    {getDayName(d).slice(0, 3)}
                  </span>
                  <span className="text-xs font-medium text-ink">
                    {formatDisplayDate(d)}
                  </span>
                </button>

                {fullBlock && (
                  <span className="px-2 py-1 rounded-sm bg-terracotta/10 text-xs text-terracotta">
                    Closed: {fullBlock.reason}
                  </span>
                )}

                {dayBookings.length === 0 ? (
                  <span className="text-[13px] text-muted mt-2">
                    No bookings
                  </span>
                ) : (
                  dayBookings.map((bk) => (
                    <button
                      key={bk.id}
                      type="button"
                      onClick={() => onEditBooking(bk)}
                      className="text-left p-2 rounded-sm bg-surface border border-rule hover:border-gold cursor-pointer"
                    >
                      <span className="font-mono text-xs text-gold block">
                        {formatTime12Hour(bk.time)}
                      </span>
                      <span className="text-xs font-medium text-ink block truncate">
                        {bk.customerName}
                      </span>
                      <span className="text-xs text-taupe block truncate">
                        {bk.status}
                      </span>
                    </button>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {calendarSubView === "month" && (
        <div>
          <div className="grid grid-cols-7 gap-1.5 text-center font-mono text-xs text-muted mb-2">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calendarMonthCells.map((cellDate, idx) => {
              if (!cellDate) {
                return <div key={`empty-${idx}`} className="h-20" />;
              }
              const count = bookings.filter(
                (b) =>
                  b.date === cellDate &&
                  b.status !== "Cancelled" &&
                  b.status !== "No-show"
              ).length;
              const pending = bookings.filter(
                (b) => b.date === cellDate && b.status === "Pending"
              ).length;
              const fullBlock = blocks.find(
                (blk) => blk.date === cellDate && !blk.startTime
              );

              return (
                <button
                  key={cellDate}
                  type="button"
                  onClick={() => {
                    setCalendarDate(cellDate);
                    setCalendarSubView("day");
                  }}
                  className={`h-20 p-2 rounded-sm border text-left flex flex-col justify-between transition-colors cursor-pointer ${
                    cellDate === today
                      ? "border-gold bg-gold/10"
                      : "border-rule bg-ivory hover:border-gold/60"
                  }`}
                >
                  <span className="font-mono text-xs font-medium text-ink">
                    {Number(cellDate.slice(8, 10))}
                  </span>
                  <div className="space-y-0.5">
                    {fullBlock && (
                      <span className="block px-1.5 py-0.5 rounded-sm bg-terracotta/15 text-xs text-terracotta truncate">
                        Closed
                      </span>
                    )}
                    {count > 0 && (
                      <span className="block px-1.5 py-0.5 rounded-sm bg-surface border border-rule font-mono text-xs text-ink truncate">
                        {count} booked{pending > 0 ? ` (${pending}p)` : ""}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
