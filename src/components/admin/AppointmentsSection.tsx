"use client";

import { useMemo, useState } from "react";
import {
  addDays,
  buildConfirmWhatsAppMessage,
  buildWhatsAppUrl,
  downloadCsvFile,
  formatBookedOnTimestamp,
  formatFullMonthDate,
  formatTime12Hour,
  getTodayIST,
  phoneToWhatsAppDigits,
  timeToMinutes,
} from "@/lib/format";
import {
  IconDownload,
  IconPlus,
  openWhatsAppLink,
  type AppointmentTabFilter,
} from "@/components/admin/adminShared";
import {
  AppointmentsLiveListView,
  type DateFilterMode,
  type SortMode,
} from "@/components/admin/AppointmentsLiveListView";
import { AppointmentsCalendarView } from "@/components/admin/AppointmentsCalendarView";
import type {
  AvailabilityConfig,
  BlockedSlot,
  BookingRecord,
  BookingStatus,
  SalonService,
} from "@/types/booking";

interface AppointmentsSectionProps {
  bookings: BookingRecord[];
  blocks: BlockedSlot[];
  services: SalonService[];
  availabilityConfig: AvailabilityConfig;
  globalSearch: string;
  initialTabFilter?: AppointmentTabFilter;
  initialStatusFilter?: BookingStatus | "All";
  onEditBooking: (booking: BookingRecord) => void;
  onRejectBooking?: (booking: BookingRecord) => void;
  onChangeTimeBooking?: (booking: BookingRecord) => void;
  onAddBookingAt: (date?: string, time?: string) => void;
  onRefresh: () => Promise<void>;
}

type ViewMode = "live" | "calendar";

const PAGE_SIZE = 15;

export function AppointmentsSection({
  bookings,
  blocks,
  services,
  availabilityConfig,
  globalSearch,
  initialTabFilter = "all",
  onEditBooking,
  onRejectBooking,
  onChangeTimeBooking,
  onAddBookingAt,
  onRefresh,
}: AppointmentsSectionProps) {
  const today = useMemo(() => getTodayIST(), []);
  const tomorrow = useMemo(() => addDays(today, 1), [today]);
  const weekEnd = useMemo(() => addDays(today, 6), [today]);
  const monthPrefix = today.slice(0, 7);

  const [viewMode, setViewMode] = useState<ViewMode>("live");
  const [tabFilter, setTabFilter] =
    useState<AppointmentTabFilter>(initialTabFilter);
  const [dateFilter, setDateFilter] = useState<DateFilterMode>("all");
  const [rangeStart, setRangeStart] = useState<string>(today);
  const [rangeEnd, setRangeEnd] = useState<string>(addDays(today, 7));
  const [statusFilter, setStatusFilter] = useState<BookingStatus | "All">(
    "All"
  );
  const [serviceFilter, setServiceFilter] = useState<string>("All");
  const [stylistFilter, setStylistFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("pending_first");
  const [page, setPage] = useState(1);

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const tabCounts = useMemo(() => {
    const pending = bookings.filter((b) => b.status === "Pending").length;
    const todayCount = bookings.filter(
      (b) =>
        b.date === today && b.status !== "Cancelled" && b.status !== "No-show"
    ).length;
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
    return {
      all: bookings.length,
      pending,
      today: todayCount,
      upcoming,
      completed,
      cancelled,
    };
  }, [bookings, today, tomorrow]);

  const unseenCount = useMemo(
    () => bookings.filter((b) => b.seenByAdmin === false).length,
    [bookings]
  );

  const combinedSearch = (searchQuery || globalSearch).trim().toLowerCase();

  const filteredBookings = useMemo(() => {
    const list = bookings.filter((b) => {
      if (tabFilter === "pending" && b.status !== "Pending") return false;
      if (
        tabFilter === "today" &&
        (b.date !== today || b.status === "Cancelled" || b.status === "No-show")
      ) {
        return false;
      }
      if (
        tabFilter === "upcoming" &&
        (b.date < tomorrow ||
          (b.status !== "Pending" &&
            b.status !== "Confirmed" &&
            b.status !== "In Service"))
      ) {
        return false;
      }
      if (tabFilter === "completed" && b.status !== "Completed") return false;
      if (
        tabFilter === "cancelled" &&
        b.status !== "Cancelled" &&
        b.status !== "No-show"
      ) {
        return false;
      }

      if (dateFilter === "today" && b.date !== today) return false;
      if (dateFilter === "tomorrow" && b.date !== tomorrow) return false;
      if (dateFilter === "week" && (b.date < today || b.date > weekEnd))
        return false;
      if (dateFilter === "month" && !b.date.startsWith(monthPrefix))
        return false;
      if (dateFilter === "range") {
        if (rangeStart && b.date < rangeStart) return false;
        if (rangeEnd && b.date > rangeEnd) return false;
      }

      if (statusFilter !== "All" && b.status !== statusFilter) return false;
      if (
        serviceFilter !== "All" &&
        !b.serviceIds.includes(serviceFilter) &&
        !b.serviceNames.includes(serviceFilter)
      ) {
        return false;
      }
      if (
        stylistFilter !== "All" &&
        (b.preferredStylist || "") !== stylistFilter
      ) {
        return false;
      }

      if (combinedSearch) {
        const hay =
          `${b.id} ${b.customerName} ${b.phone} ${b.serviceNames.join(" ")}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === "pending_first") {
        const aPending = a.status === "Pending" ? 0 : 1;
        const bPending = b.status === "Pending" ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
      }
      if (sortMode === "booked_desc") {
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (a.date !== b.date) {
        return sortMode === "date_desc"
          ? b.date.localeCompare(a.date)
          : a.date.localeCompare(b.date);
      }
      const mA = timeToMinutes(a.time) ?? 0;
      const mB = timeToMinutes(b.time) ?? 0;
      return sortMode === "date_desc" ? mB - mA : mA - mB;
    });
  }, [
    bookings,
    combinedSearch,
    dateFilter,
    monthPrefix,
    rangeEnd,
    rangeStart,
    serviceFilter,
    sortMode,
    statusFilter,
    stylistFilter,
    tabFilter,
    today,
    tomorrow,
    weekEnd,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredBookings.length / PAGE_SIZE)
  );
  const safePage = Math.min(page, totalPages);
  const paginated = filteredBookings.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  async function handleConfirmBooking(booking: BookingRecord) {
    setUpdatingId(booking.id);
    setActionError(null);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: booking.id, status: "Confirmed" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not confirm booking.");
      await onRefresh();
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
      setUpdatingId(null);
    }
  }

  async function handleQuickStatus(id: string, status: BookingStatus) {
    setUpdatingId(id);
    setActionError(null);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update status.");
      await onRefresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Status update failed."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleMarkAllSeen() {
    await fetch("/api/admin/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_all_seen" }),
    });
    await onRefresh();
  }

  function handleExportCsv() {
    downloadCsvFile(
      `vetri-appointments-${today}.csv`,
      [
        "Booking ID",
        "Client Name",
        "Phone",
        "Email",
        "Gender",
        "Services",
        "Total INR",
        "Duration (mins)",
        "Date",
        "Day",
        "Start Time",
        "End Time",
        "Stylist",
        "Status",
        "Booked On",
        "Notes",
      ],
      filteredBookings.map((b) => [
        b.id,
        b.customerName,
        b.phone,
        b.email || "",
        b.gender,
        b.serviceNames.join("; "),
        b.totalPrice,
        b.totalDurationMinutes,
        formatFullMonthDate(b.date),
        b.day,
        formatTime12Hour(b.time),
        b.endTime ? formatTime12Hour(b.endTime) : "",
        b.preferredStylist || "Any",
        b.status,
        formatBookedOnTimestamp(b.createdAt),
        b.notes || "",
      ])
    );
  }

  return (
    <div className="space-y-4">
      <section className="bg-[#FFFFFF] border border-[#E8DFDC] rounded-lg p-4 sm:p-6 space-y-4">
        {/* Header Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#E8DFDC]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-semibold text-[#251D20]">
                Appointments ({filteredBookings.length})
              </h2>
              {unseenCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkAllSeen()}
                  className="px-2.5 py-0.5 rounded-full bg-[#E99C87]/30 text-[#582438] text-xs font-semibold cursor-pointer"
                >
                  {unseenCount} New · Mark seen
                </button>
              )}
            </div>
            <p className="text-xs text-[#5C4D52] mt-0.5">
              Pending bookings appear first. Confirm, reject, or change time
              with instant WhatsApp handoff.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-[#E8DFDC] bg-[#FAF7F5] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("live")}
                className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                  viewMode === "live"
                    ? "bg-[#582438] text-white"
                    : "text-[#5C4D52] hover:text-[#251D20]"
                }`}
              >
                List View
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                  viewMode === "calendar"
                    ? "bg-[#582438] text-white"
                    : "text-[#5C4D52] hover:text-[#251D20]"
                }`}
              >
                Calendar
              </button>
            </div>

            <button
              type="button"
              onClick={() => onAddBookingAt(today)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#582438] text-white text-xs font-medium hover:bg-[#461B2C] cursor-pointer"
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>Add Booking</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-xs font-medium text-[#251D20] hover:border-[#582438] cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* Clickable Summary Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "all", label: "All", count: tabCounts.all },
              { key: "pending", label: "Pending", count: tabCounts.pending },
              { key: "today", label: "Today", count: tabCounts.today },
              { key: "upcoming", label: "Upcoming", count: tabCounts.upcoming },
              {
                key: "completed",
                label: "Completed",
                count: tabCounts.completed,
              },
              {
                key: "cancelled",
                label: "Rejected & Cancelled",
                count: tabCounts.cancelled,
              },
            ] as const
          ).map((t) => {
            const active = tabFilter === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTabFilter(t.key);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#582438] text-white border-[#582438]"
                    : "bg-[#FAF7F5] text-[#251D20] border-[#E8DFDC] hover:border-[#582438]"
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[11px] font-semibold ${
                    active
                      ? "bg-[#E99C87] text-[#251D20]"
                      : "bg-[#FFFFFF] text-[#5C4D52] border border-[#E8DFDC]"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {actionError && (
          <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {actionError}
          </div>
        )}

        {viewMode === "live" ? (
          <AppointmentsLiveListView
            services={services}
            paginated={paginated}
            dateFilter={dateFilter}
            onChangeDateFilter={(mode) => {
              setDateFilter(mode);
              setPage(1);
            }}
            rangeStart={rangeStart}
            onChangeRangeStart={(val) => {
              setRangeStart(val);
              setPage(1);
            }}
            rangeEnd={rangeEnd}
            onChangeRangeEnd={(val) => {
              setRangeEnd(val);
              setPage(1);
            }}
            searchQuery={searchQuery}
            onChangeSearchQuery={(val) => {
              setSearchQuery(val);
              setPage(1);
            }}
            statusFilter={statusFilter}
            onChangeStatusFilter={(st) => {
              setStatusFilter(st);
              setPage(1);
            }}
            serviceFilter={serviceFilter}
            onChangeServiceFilter={(id) => {
              setServiceFilter(id);
              setPage(1);
            }}
            stylistFilter={stylistFilter}
            onChangeStylistFilter={(name) => {
              setStylistFilter(name);
              setPage(1);
            }}
            sortMode={sortMode}
            onChangeSortMode={setSortMode}
            updatingId={updatingId}
            onConfirmBooking={handleConfirmBooking}
            onQuickStatus={handleQuickStatus}
            onRejectBooking={(b) => onRejectBooking?.(b)}
            onChangeTimeBooking={(b) => onChangeTimeBooking?.(b)}
            onEditBooking={onEditBooking}
            safePage={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        ) : (
          <AppointmentsCalendarView
            today={today}
            bookings={bookings}
            blocks={blocks}
            availabilityConfig={availabilityConfig}
            onEditBooking={onEditBooking}
            onAddBookingAt={onAddBookingAt}
          />
        )}
      </section>
    </div>
  );
}
