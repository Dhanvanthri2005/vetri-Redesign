"use client";

import { salonConfig } from "@/config/salon";
import {
  buildCustomerWhatsAppReply,
  buildWhatsAppUrl,
  formatDuration,
  formatFullMonthDate,
  formatINR,
  formatTime12Hour,
  phoneToWhatsAppDigits,
} from "@/lib/format";
import {
  ALL_BOOKING_STATUSES,
  IconCalendar,
  IconCheck,
  IconClock,
  IconPhone,
  IconSearch,
  IconX,
  STATUS_BADGE_CLASSES,
} from "@/components/admin/adminShared";
import type {
  BookingRecord,
  BookingStatus,
  SalonService,
} from "@/types/booking";

export type DateFilterMode =
  | "all"
  | "today"
  | "tomorrow"
  | "week"
  | "month"
  | "range";

export type SortMode = "pending_first" | "date_asc" | "date_desc" | "booked_desc";

interface AppointmentsLiveListViewProps {
  services: SalonService[];
  paginated: BookingRecord[];
  dateFilter: DateFilterMode;
  onChangeDateFilter: (mode: DateFilterMode) => void;
  rangeStart: string;
  onChangeRangeStart: (val: string) => void;
  rangeEnd: string;
  onChangeRangeEnd: (val: string) => void;
  searchQuery: string;
  onChangeSearchQuery: (val: string) => void;
  statusFilter: BookingStatus | "All";
  onChangeStatusFilter: (status: BookingStatus | "All") => void;
  serviceFilter: string;
  onChangeServiceFilter: (serviceId: string) => void;
  stylistFilter: string;
  onChangeStylistFilter: (stylist: string) => void;
  sortMode: SortMode;
  onChangeSortMode: (sort: SortMode) => void;
  updatingId: string | null;
  onConfirmBooking?: (booking: BookingRecord) => Promise<void>;
  onQuickStatus: (id: string, status: BookingStatus) => Promise<void>;
  onRequestCancel?: (booking: BookingRecord) => void;
  onRejectBooking?: (booking: BookingRecord) => void;
  onChangeTimeBooking?: (booking: BookingRecord) => void;
  onEditBooking: (booking: BookingRecord) => void;
  safePage: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}

export function AppointmentsLiveListView({
  services,
  paginated,
  dateFilter,
  onChangeDateFilter,
  rangeStart,
  onChangeRangeStart,
  rangeEnd,
  onChangeRangeEnd,
  searchQuery,
  onChangeSearchQuery,
  statusFilter,
  onChangeStatusFilter,
  serviceFilter,
  onChangeServiceFilter,
  stylistFilter,
  onChangeStylistFilter,
  sortMode,
  onChangeSortMode,
  updatingId,
  onConfirmBooking,
  onQuickStatus,
  onRejectBooking,
  onChangeTimeBooking,
  onEditBooking,
  safePage,
  totalPages,
  onPageChange,
}: AppointmentsLiveListViewProps) {
  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="space-y-3 bg-[#FAF7F2] border border-[#E8E1D7] rounded-xl p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "all", label: "All Dates" },
              { key: "today", label: "Today" },
              { key: "tomorrow", label: "Tomorrow" },
              { key: "week", label: "This Week" },
              { key: "month", label: "This Month" },
              { key: "range", label: "Custom Range" },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onChangeDateFilter(item.key)}
              className={`px-3.5 min-h-[42px] rounded-lg text-sm font-semibold border cursor-pointer transition-colors ${
                dateFilter === item.key
                  ? "bg-[#291C14] text-[#FAF7F2] border-[#291C14]"
                  : "bg-[#FFFFFF] text-[#62564C] border-[#E8E1D7] hover:border-[#B88636]"
              }`}
            >
              {item.label}
            </button>
          ))}

          {dateFilter === "range" && (
            <div className="flex flex-wrap items-center gap-2 pt-1 sm:pt-0">
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => onChangeRangeStart(e.target.value)}
                className="px-2.5 py-1.5 rounded-md border border-[#E8DFDC] bg-[#FFFFFF] text-xs text-[#251D20]"
              />
              <span className="text-xs text-[#76656A]">to</span>
              <input
                type="date"
                value={rangeEnd}
                onChange={(e) => onChangeRangeEnd(e.target.value)}
                className="px-2.5 py-1.5 rounded-md border border-[#E8DFDC] bg-[#FFFFFF] text-xs text-[#251D20]"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="lg:col-span-2 relative flex items-center">
            <IconSearch className="w-4 h-4 text-[#76656A] absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Search customer name, phone, or ID..."
              className="w-full pl-9 pr-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FFFFFF] text-sm text-[#251D20] placeholder:text-[#76656A] focus:outline-none focus:border-[#582438]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              onChangeStatusFilter(e.target.value as BookingStatus | "All")
            }
            aria-label="Filter by status"
            className="px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FFFFFF] text-xs text-[#251D20]"
          >
            <option value="All">All Statuses</option>
            {ALL_BOOKING_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={serviceFilter}
            onChange={(e) => onChangeServiceFilter(e.target.value)}
            aria-label="Filter by service"
            className="px-3 py-2 rounded-md border border-[#E8DFDC] bg-[#FFFFFF] text-xs text-[#251D20]"
          >
            <option value="All">All Services</option>
            {services.map((svc) => (
              <option key={svc.id} value={svc.id}>
                {svc.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={stylistFilter}
              onChange={(e) => onChangeStylistFilter(e.target.value)}
              aria-label="Filter by stylist"
              className="flex-1 px-2.5 py-2 rounded-md border border-[#E8DFDC] bg-[#FFFFFF] text-xs text-[#251D20]"
            >
              <option value="All">All Stylists</option>
              {salonConfig.stylists.map((st) => (
                <option key={st.id} value={st.name}>
                  {st.name}
                </option>
              ))}
            </select>

            <select
              value={sortMode}
              onChange={(e) => onChangeSortMode(e.target.value as SortMode)}
              aria-label="Sort appointments"
              className="px-2.5 py-2 rounded-md border border-[#E8DFDC] bg-[#FFFFFF] text-xs text-[#251D20]"
            >
              <option value="pending_first">Pending First</option>
              <option value="date_asc">Soonest</option>
              <option value="date_desc">Latest Date</option>
              <option value="booked_desc">Newest Booked</option>
            </select>
          </div>
        </div>
      </div>

      {/* Mobile Appointment Cards (Zero Horizontal Overflow, One-Handed Actions) */}
      <div className="md:hidden space-y-3">
        {paginated.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-lg border border-[#E8DFDC] bg-[#FAF7F5] text-sm text-[#5C4D52]">
            {dateFilter === "today"
              ? "No appointments scheduled for today."
              : "No appointments match your current filters."}
          </div>
        ) : (
          paginated.map((b) => {
            const waUrl = buildWhatsAppUrl(
              phoneToWhatsAppDigits(b.phone),
              buildCustomerWhatsAppReply(b)
            );
            const isActive =
              b.status === "Pending" ||
              b.status === "Confirmed" ||
              b.status === "In Service";

            return (
              <div
                key={b.id}
                className={`p-4 sm:p-5 rounded-xl border bg-[#FFFFFF] space-y-3.5 shadow-[0_2px_10px_-4px_rgba(41,28,20,0.06)] ${
                  b.status === "Pending"
                    ? "border-[#B88636]"
                    : "border-[#E8E1D7]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[19px] font-semibold text-[#291C14] leading-snug">
                        {b.customerName}
                      </span>
                      {b.seenByAdmin === false && (
                        <span className="px-2 py-0.5 rounded bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] text-xs font-semibold">
                          New
                        </span>
                      )}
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

                <div className="bg-[#FAF7F2] border border-[#E8E1D7] rounded-lg p-3.5 space-y-2">
                  <p className="font-medium text-[#291C14] text-[16px]">
                    {b.serviceNames.join(", ")}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#62564C]">
                    <span className="inline-flex items-center gap-1.5 text-[15px] font-medium">
                      <IconCalendar className="w-4 h-4 text-[#86531E]" />
                      {formatFullMonthDate(b.date)} ({b.day.slice(0, 3)})
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[19px] font-bold tabular-nums text-[#291C14]">
                      <IconClock className="w-4 h-4 text-[#86531E]" />
                      {formatTime12Hour(b.time)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm text-[#62564C] pt-1.5 border-t border-[#E8E1D7]">
                    <span>
                      Duration: {formatDuration(b.totalDurationMinutes)}
                    </span>
                    <span className="text-[16px] font-bold tabular-nums text-[#291C14]">
                      {formatINR(b.totalPrice)}
                    </span>
                  </div>
                  {b.notes && (
                    <p className="text-sm text-[#62564C] pt-1.5 border-t border-[#E8E1D7]">
                      Note: {b.notes}
                    </p>
                  )}
                </div>

                {/* Large Touch-Friendly Action Buttons */}
                <div className="space-y-2.5">
                  {b.status === "Pending" && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={updatingId === b.id}
                        onClick={() => void onConfirmBooking?.(b)}
                        className="min-h-[48px] px-3 rounded-lg bg-[#15803D] text-[#FFFFFF] text-[15px] font-semibold hover:bg-[#166534] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        <IconCheck className="w-4 h-4" />
                        <span>{updatingId === b.id ? "..." : "Confirm"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeTimeBooking?.(b)}
                        className="min-h-[48px] px-3 rounded-lg bg-[#86531E] text-[#FFFFFF] text-[15px] font-semibold hover:bg-[#6E4215] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <IconClock className="w-4 h-4" />
                        <span>Change Time</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectBooking?.(b)}
                        className="min-h-[48px] px-3 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] text-[15px] font-semibold hover:bg-[#FEE2E2] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <IconX className="w-4 h-4" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}

                  {b.status !== "Pending" && isActive && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={updatingId === b.id}
                        onClick={() => void onQuickStatus(b.id, "Completed")}
                        className="min-h-[48px] px-3 rounded-lg bg-[#0F766E] text-[#FFFFFF] text-[15px] font-semibold hover:bg-[#115E59] cursor-pointer transition-colors"
                      >
                        Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeTimeBooking?.(b)}
                        className="min-h-[48px] px-3 rounded-lg bg-[#86531E] text-[#FFFFFF] text-[15px] font-semibold hover:bg-[#6E4215] cursor-pointer transition-colors"
                      >
                        Change Time
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectBooking?.(b)}
                        className="min-h-[48px] px-3 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] text-[15px] font-semibold hover:bg-[#FEE2E2] cursor-pointer transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onEditBooking(b)}
                      className="min-h-[48px] px-3 rounded-lg border border-[#E8E1D7] bg-[#FFFFFF] text-[15px] font-semibold text-[#291C14] hover:border-[#B88636] cursor-pointer transition-colors"
                    >
                      Edit Details
                    </button>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] px-3 rounded-lg bg-[#128C7E] text-[#FFFFFF] text-[15px] font-semibold hover:bg-[#075E54] flex items-center justify-center transition-colors"
                    >
                      WhatsApp ↗
                    </a>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Appointment Table */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-[#E8DFDC] bg-[#FFFFFF]">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E8DFDC] bg-[#FAF7F5] text-xs font-semibold text-[#5C4D52]">
              <th className="py-3 px-3.5">Customer</th>
              <th className="py-3 px-3.5">Services & Amount</th>
              <th className="py-3 px-3.5">Date & Time</th>
              <th className="py-3 px-3.5">Status</th>
              <th className="py-3 px-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8DFDC] text-sm">
            {paginated.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-12 text-center text-sm text-[#5C4D52]"
                >
                  {dateFilter === "today"
                    ? "No appointments today."
                    : "No appointments match your current filters."}
                </td>
              </tr>
            ) : (
              paginated.map((b) => {
                const waUrl = buildWhatsAppUrl(
                  phoneToWhatsAppDigits(b.phone),
                  buildCustomerWhatsAppReply(b)
                );
                return (
                  <tr
                    key={b.id}
                    className={`hover:bg-[#FAF7F5]/75 transition-colors align-top ${
                      b.status === "Pending" ? "bg-[#FFFDFB]" : ""
                    }`}
                  >
                    <td className="py-3.5 px-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#251D20]">
                          {b.customerName}
                        </span>
                        <span className="font-mono text-[11px] text-[#76656A]">
                          {b.id}
                        </span>
                        {b.seenByAdmin === false && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E99C87]/35 text-[#582438] text-[10px] font-semibold">
                            New
                          </span>
                        )}
                      </div>
                      <a
                        href={`tel:${b.phone}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#582438] hover:underline mt-0.5"
                      >
                        <IconPhone className="w-3 h-3" />
                        <span>{b.phone}</span>
                      </a>
                      {b.notes && (
                        <p className="text-xs text-[#5C4D52] mt-1 max-w-[240px]">
                          Note: {b.notes}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-3.5 max-w-[260px]">
                      <span className="text-[#251D20] font-medium block">
                        {b.serviceNames.join(", ")}
                      </span>
                      <span className="text-xs text-[#5C4D52]">
                        {formatINR(b.totalPrice)} ·{" "}
                        {formatDuration(b.totalDurationMinutes)}
                        {b.preferredStylist ? ` · ${b.preferredStylist}` : ""}
                      </span>
                    </td>

                    <td className="py-3.5 px-3.5 whitespace-nowrap">
                      <span className="text-[#251D20] font-medium block text-xs">
                        {formatFullMonthDate(b.date)} ({b.day.slice(0, 3)})
                      </span>
                      <span className="font-mono text-xs text-[#5C4D52]">
                        {formatTime12Hour(b.time)}
                        {b.endTime ? ` – ${formatTime12Hour(b.endTime)}` : ""}
                      </span>
                    </td>

                    <td className="py-3.5 px-3.5 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-md text-xs font-medium border ${STATUS_BADGE_CLASSES[b.status]}`}
                      >
                        {b.status}
                      </span>
                    </td>

                    <td className="py-4 px-4 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        {b.status === "Pending" && (
                          <button
                            type="button"
                            disabled={updatingId === b.id}
                            onClick={() => void onConfirmBooking?.(b)}
                            className="px-3.5 min-h-[40px] rounded-lg bg-[#15803D] text-[#FFFFFF] text-sm font-semibold hover:bg-[#166534] cursor-pointer disabled:opacity-60 transition-colors"
                          >
                            {updatingId === b.id ? "Saving..." : "Confirm"}
                          </button>
                        )}
                        {(b.status === "Confirmed" ||
                          b.status === "In Service") && (
                          <button
                            type="button"
                            disabled={updatingId === b.id}
                            onClick={() =>
                              void onQuickStatus(b.id, "Completed")
                            }
                            className="px-3.5 min-h-[40px] rounded-lg bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold hover:bg-[#115E59] cursor-pointer transition-colors"
                          >
                            Complete
                          </button>
                        )}
                        {b.status !== "Cancelled" &&
                          b.status !== "Completed" && (
                            <>
                              <button
                                type="button"
                                onClick={() => onChangeTimeBooking?.(b)}
                                className="px-3.5 min-h-[40px] rounded-lg bg-[#86531E] text-[#FFFFFF] text-sm font-semibold hover:bg-[#6E4215] cursor-pointer transition-colors"
                              >
                                Change Time
                              </button>
                              <button
                                type="button"
                                onClick={() => onRejectBooking?.(b)}
                                className="px-3.5 min-h-[40px] rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-sm font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer transition-colors"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        <button
                          type="button"
                          onClick={() => onEditBooking(b)}
                          className="px-3.5 min-h-[40px] rounded-lg border border-[#E8E1D7] bg-[#FFFFFF] text-sm font-semibold text-[#291C14] hover:border-[#B88636] cursor-pointer transition-colors"
                        >
                          Edit
                        </button>
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-3.5 min-h-[40px] rounded-lg bg-[#128C7E] text-[#FFFFFF] text-sm font-semibold hover:bg-[#075E54] transition-colors"
                        >
                          WA ↗
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-[#5C4D52]">
          <span>
            Page {safePage} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(Math.max(1, safePage - 1))}
              className="px-3 py-1.5 rounded-md border border-[#E8DFDC] bg-[#FFFFFF] disabled:opacity-40 cursor-pointer"
            >
              ← Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
              className="px-3 py-1.5 rounded-md border border-[#E8DFDC] bg-[#FFFFFF] disabled:opacity-40 cursor-pointer"
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
