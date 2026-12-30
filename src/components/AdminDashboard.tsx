"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { salonConfig } from "@/config/salon";
import { VetriMonogram } from "@/components/BrandMark";
import {
  formatFullMonthDate,
  getDayName,
  getTodayIST,
} from "@/lib/format";
import {
  createDefaultAvailabilityConfig,
  createDefaultSettings,
} from "@/lib/db-defaults";
import { AdminLogin } from "@/components/admin/AdminLogin";
import {
  IconCalendar,
  IconClock,
  IconLogOut,
  IconMenu,
  IconOverview,
  IconPlus,
  IconScissors,
  IconSearch,
  IconSettings,
  IconUsers,
  IconX,
  type AdminSectionId,
  type AppointmentTabFilter,
} from "@/components/admin/adminShared";
import { OverviewSection } from "@/components/admin/OverviewSection";
import { AppointmentsSection } from "@/components/admin/AppointmentsSection";
import { ClientsSection } from "@/components/admin/ClientsSection";
import { ServicesSection } from "@/components/admin/ServicesSection";
import { AvailabilitySection } from "@/components/admin/AvailabilitySection";
import { SettingsSection } from "@/components/admin/SettingsSection";
import {
  AddAppointmentModal,
  ChangeTimeModal,
  EditAppointmentModal,
  RejectAppointmentModal,
} from "@/components/admin/AppointmentModals";
import type {
  AvailabilityConfig,
  BlockedSlot,
  BookingRecord,
  ClientWithStats,
  SalonService,
  SalonSettings,
} from "@/types/booking";

interface AdminDashboardProps {
  initialAuthenticated: boolean;
  adminConfigStatus: {
    configured: boolean;
    usingDevFallback: boolean;
    defaultEmail: string;
  };
}

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

const NAV_ITEMS: {
  id: AdminSectionId;
  label: string;
  shortLabel: string;
  icon: typeof IconOverview;
}[] = [
  { id: "overview", label: "Overview", shortLabel: "Home", icon: IconOverview },
  {
    id: "appointments",
    label: "Appointments",
    shortLabel: "Bookings",
    icon: IconCalendar,
  },
  { id: "clients", label: "Clients", shortLabel: "Clients", icon: IconUsers },
  {
    id: "services",
    label: "Services & Prices",
    shortLabel: "Services",
    icon: IconScissors,
  },
  {
    id: "availability",
    label: "Availability",
    shortLabel: "Hours",
    icon: IconClock,
  },
  {
    id: "settings",
    label: "Settings",
    shortLabel: "Settings",
    icon: IconSettings,
  },
];

export function AdminDashboard({
  initialAuthenticated,
  adminConfigStatus,
}: AdminDashboardProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [inactivityNotice, setInactivityNotice] = useState(false);

  const [activeSection, setActiveSection] =
    useState<AdminSectionId>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [apptPreset, setApptPreset] = useState<AppointmentTabFilter>("all");
  const [apptPresetVersion, setApptPresetVersion] = useState(0);

  // Data state
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [clients, setClients] = useState<ClientWithStats[]>([]);
  const [services, setServices] = useState<SalonService[]>(salonConfig.services);
  const [blocks, setBlocks] = useState<BlockedSlot[]>([]);
  const [availabilityConfig, setAvailabilityConfig] =
    useState<AvailabilityConfig>(() => createDefaultAvailabilityConfig());
  const [settings, setSettings] = useState<
    Omit<SalonSettings, "ownerPasswordHash">
  >(() => createDefaultSettings());
  const [storageMode, setStorageMode] = useState<"supabase" | "local_file">(
    "local_file"
  );

  const [loading, setLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(true);

  // Action Modals / Sheets
  const [editingBooking, setEditingBooking] = useState<BookingRecord | null>(
    null
  );
  const [rejectingBooking, setRejectingBooking] =
    useState<BookingRecord | null>(null);
  const [reschedulingBooking, setReschedulingBooking] =
    useState<BookingRecord | null>(null);
  const [addModalState, setAddModalState] = useState<{
    open: boolean;
    date?: string;
    time?: string;
  }>({ open: false });

  const today = useMemo(() => getTodayIST(), []);

  const loadAllAdminData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [bRes, cRes, sRes, blkRes, avRes, setRes] = await Promise.all([
        fetch("/api/admin/bookings", { cache: "no-store" }),
        fetch("/api/admin/clients", { cache: "no-store" }),
        fetch("/api/admin/services", { cache: "no-store" }),
        fetch("/api/admin/blocks", { cache: "no-store" }),
        fetch("/api/admin/availability", { cache: "no-store" }),
        fetch("/api/admin/settings", { cache: "no-store" }),
      ]);

      if (
        bRes.status === 401 ||
        cRes.status === 401 ||
        sRes.status === 401 ||
        blkRes.status === 401
      ) {
        setAuthenticated(false);
        return;
      }

      const [bData, cData, sData, blkData, avData, setData] = await Promise.all([
        bRes.json(),
        cRes.json(),
        sRes.json(),
        blkRes.json(),
        avRes.json(),
        setRes.json(),
      ]);

      if (!bRes.ok) throw new Error(bData.error || "Failed to load bookings.");

      setDataError(null);
      setBookings(bData.bookings || []);
      setStorageMode(bData.storageMode || "local_file");
      if (cRes.ok) setClients(cData.clients || []);
      if (sRes.ok) setServices(sData.services || []);
      if (blkRes.ok) setBlocks(blkData.blocks || []);
      if (avRes.ok && avData.availabilityConfig) {
        setAvailabilityConfig(avData.availabilityConfig);
      }
      if (setRes.ok && setData.settings) {
        setSettings(setData.settings);
      }
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : "Failed to load dashboard data."
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  // Initial load + SSE live listener
  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;

    async function init() {
      await loadAllAdminData(true);
    }
    void init();

    const es = new EventSource("/api/admin/events");
    es.onopen = () => {
      if (!cancelled) setLiveConnected(true);
    };
    es.onerror = () => {
      if (!cancelled) setLiveConnected(false);
    };

    const onUpdate = () => {
      if (!cancelled) void loadAllAdminData(true);
    };
    es.addEventListener("update", onUpdate);

    const onOnline = () => {
      setLiveConnected(true);
      void loadAllAdminData(true);
    };
    const onOffline = () => setLiveConnected(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      cancelled = true;
      es.removeEventListener("update", onUpdate);
      es.close();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [authenticated, loadAllAdminData]);

  const handleLogout = useCallback(async (fromInactivity = false) => {
    try {
      await fetch("/api/admin/login", { method: "DELETE" });
    } catch {
      // ignore
    }
    setAuthenticated(false);
    setInactivityNotice(fromInactivity);
    setBookings([]);
    setClients([]);
    setBlocks([]);
  }, []);

  // Auto-logout after 30 mins of inactivity
  const inactivityTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!authenticated) return;

    const resetTimer = () => {
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      inactivityTimerRef.current = window.setTimeout(() => {
        void handleLogout(true);
      }, INACTIVITY_TIMEOUT_MS);
    };

    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"];
    for (const ev of events) {
      window.addEventListener(ev, resetTimer, { passive: true });
    }
    resetTimer();

    return () => {
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      for (const ev of events) {
        window.removeEventListener(ev, resetTimer);
      }
    };
  }, [authenticated, handleLogout]);

  const pendingCount = useMemo(
    () => bookings.filter((b) => b.status === "Pending").length,
    [bookings]
  );

  function navigateToAppointments(preset: AppointmentTabFilter) {
    setApptPreset(preset);
    setApptPresetVersion((v) => v + 1);
    setActiveSection("appointments");
  }

  if (!authenticated) {
    return (
      <AdminLogin
        adminConfigStatus={adminConfigStatus}
        inactivityNotice={inactivityNotice}
        onSuccess={() => {
          setInactivityNotice(false);
          setAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#291C14] flex flex-col lg:flex-row pb-24 lg:pb-0 overflow-x-hidden">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#FFFFFF] border-r border-[#E8E1D7] sticky top-0 h-screen shadow-[2px_0_12px_-8px_rgba(41,28,20,0.08)]">
        <div className="p-5 border-b border-[#E8E1D7] flex items-center gap-3">
          <VetriMonogram className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <span className="font-display text-lg font-medium text-[#291C14] block truncate">
              {settings.salonName}
            </span>
            <span className="text-xs font-semibold text-[#86531E] block">
              Owner Dashboard
            </span>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto" aria-label="Dashboard navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "appointments") {
                    setApptPreset("all");
                    setApptPresetVersion((v) => v + 1);
                  }
                  setActiveSection(item.id);
                }}
                className={`w-full flex items-center justify-between px-3.5 min-h-[48px] rounded-lg text-[15px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#291C14] text-[#FAF7F2] shadow-sm"
                    : "text-[#62564C] hover:bg-[#FAF7F2] hover:text-[#291C14]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === "appointments" && pendingCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                      active
                        ? "bg-[#B88636] text-[#FFFFFF]"
                        : "bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]"
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E8E1D7] text-xs text-[#62564C] space-y-1.5">
          <div className="flex items-center justify-between">
            <span>Storage</span>
            <span className="font-semibold text-[#291C14]">
              {storageMode === "supabase" ? "Supabase Live" : "Local Store"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Auto-lock</span>
            <span>30m idle</span>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Sticky Header */}
        <header className="bg-[#FFFFFF] border-b border-[#E8E1D7] sticky top-0 z-30">
          <div className="px-4 sm:px-6 min-h-[64px] py-2 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle dashboard menu"
                className="lg:hidden min-w-[48px] min-h-[48px] rounded-lg border border-[#E8E1D7] bg-[#FAF7F2] flex items-center justify-center text-[#291C14] shrink-0 cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <IconX className="w-5 h-5" />
                ) : (
                  <IconMenu className="w-5 h-5" />
                )}
              </button>
              <div className="min-w-0">
                <span className="font-display text-lg font-medium text-[#291C14] block truncate lg:hidden">
                  {settings.salonName}
                </span>
                <span className="text-sm font-medium text-[#62564C] block truncate">
                  {formatFullMonthDate(today)} · {getDayName(today)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center relative">
                <IconSearch className="w-4 h-4 text-[#62564C] absolute left-3.5 pointer-events-none" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search name or phone..."
                  className="pl-10 pr-3.5 min-h-[44px] rounded-lg border border-[#E8E1D7] bg-[#FAF7F2] text-[15px] text-[#291C14] placeholder:text-[#62564C] w-56 lg:w-64 focus:outline-none focus:border-[#B88636]"
                />
              </div>

              <button
                type="button"
                onClick={() => setAddModalState({ open: true, date: today })}
                className="inline-flex items-center gap-1.5 px-4 min-h-[48px] rounded-lg bg-[#86531E] text-[#FFFFFF] text-[15px] font-semibold hover:bg-[#6E4215] transition-colors cursor-pointer shrink-0 shadow-sm"
              >
                <IconPlus className="w-4 h-4" />
                <span className="hidden sm:inline">New Booking</span>
                <span className="sm:hidden">Book</span>
              </button>

              <div
                title={liveConnected ? "Live sync active" : "Offline"}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border text-xs font-semibold shrink-0 ${
                  liveConnected
                    ? "bg-[#DCFCE7] border-[#86EFAC] text-[#166534]"
                    : "bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    liveConnected ? "bg-[#16A34A]" : "bg-[#DC2626]"
                  }`}
                />
                <span className="hidden sm:inline">
                  {liveConnected ? "Live" : "Offline"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void handleLogout(false)}
                title="Logout"
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[48px] rounded-lg border border-[#E8E1D7] bg-[#FFFFFF] text-[15px] font-semibold text-[#291C14] hover:border-[#B88636] cursor-pointer shrink-0"
              >
                <IconLogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>

          {/* Mobile Drawer Menu */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-[#E8E1D7] bg-[#FFFFFF] px-4 py-3 grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`px-3.5 min-h-[48px] rounded-lg text-[15px] font-semibold text-left flex items-center justify-between border cursor-pointer ${
                      active
                        ? "bg-[#291C14] text-[#FAF7F2] border-[#291C14]"
                        : "bg-[#FAF7F2] text-[#291C14] border-[#E8E1D7]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === "appointments" && pendingCount > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                          active
                            ? "bg-[#B88636] text-[#FFFFFF]"
                            : "bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]"
                        }`}
                      >
                        {pendingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* Connection Lost Warning Banner */}
        {!liveConnected && (
          <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#991B1B]">
            <span>
              Live sync connection interrupted. Changes may be delayed until
              reconnected.
            </span>
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              className="underline font-medium cursor-pointer"
            >
              Retry sync
            </button>
          </div>
        )}

        {/* Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto space-y-6">
          {dataError && (
            <div className="p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] flex items-center justify-between gap-3">
              <span>{dataError}</span>
              <button
                type="button"
                onClick={() => void loadAllAdminData()}
                className="underline text-xs font-medium cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {loading && bookings.length === 0 ? (
            <div className="p-12 rounded-lg bg-[#FFFFFF] border border-[#E8DFDC] text-center text-base font-medium text-[#5C4D52]">
              Loading salon dashboard...
            </div>
          ) : (
            <>
              {activeSection === "overview" && (
                <OverviewSection
                  bookings={bookings}
                  clients={clients}
                  blocks={blocks}
                  availabilityConfig={availabilityConfig}
                  onNavigate={setActiveSection}
                  onNavigateAppointments={navigateToAppointments}
                  onEditBooking={(b) => setEditingBooking(b)}
                  onRejectBooking={(b) => setRejectingBooking(b)}
                  onChangeTimeBooking={(b) => setReschedulingBooking(b)}
                  onQuickAddAtSlot={(d, t) =>
                    setAddModalState({ open: true, date: d, time: t })
                  }
                  onRefresh={() => loadAllAdminData(true)}
                />
              )}

              {activeSection === "appointments" && (
                <AppointmentsSection
                  key={`${apptPreset}-${apptPresetVersion}`}
                  bookings={bookings}
                  blocks={blocks}
                  services={services}
                  availabilityConfig={availabilityConfig}
                  globalSearch={globalSearch}
                  initialTabFilter={apptPreset}
                  onEditBooking={(b) => setEditingBooking(b)}
                  onRejectBooking={(b) => setRejectingBooking(b)}
                  onChangeTimeBooking={(b) => setReschedulingBooking(b)}
                  onAddBookingAt={(d, t) =>
                    setAddModalState({ open: true, date: d, time: t })
                  }
                  onRefresh={() => loadAllAdminData(true)}
                />
              )}

              {activeSection === "clients" && (
                <ClientsSection
                  clients={clients}
                  bookings={bookings}
                  globalSearch={globalSearch}
                  onRefresh={() => loadAllAdminData(true)}
                  onEditBooking={(b) => setEditingBooking(b)}
                />
              )}

              {activeSection === "services" && (
                <ServicesSection
                  services={services}
                  onRefresh={() => loadAllAdminData(true)}
                />
              )}

              {activeSection === "availability" && (
                <AvailabilitySection
                  availabilityConfig={availabilityConfig}
                  blocks={blocks}
                  onRefresh={() => loadAllAdminData(true)}
                />
              )}

              {activeSection === "settings" && (
                <SettingsSection
                  settings={settings}
                  onRefresh={() => loadAllAdminData(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile dashboard navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFFFF] border-t border-[#E8E1D7] grid grid-cols-6 shadow-[0_-4px_16px_-6px_rgba(41,28,20,0.08)]"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeSection === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`min-h-[56px] py-2 px-1 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold relative cursor-pointer ${
                active ? "text-[#86531E]" : "text-[#62564C]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
              {item.id === "appointments" && pendingCount > 0 && (
                <span className="absolute top-1.5 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Modals & Bottom Sheets */}
      {rejectingBooking && (
        <RejectAppointmentModal
          booking={rejectingBooking}
          onClose={() => setRejectingBooking(null)}
          onRejected={() => loadAllAdminData(true)}
        />
      )}

      {reschedulingBooking && (
        <ChangeTimeModal
          booking={reschedulingBooking}
          onClose={() => setReschedulingBooking(null)}
          onRescheduled={() => loadAllAdminData(true)}
        />
      )}

      {editingBooking && (
        <EditAppointmentModal
          key={editingBooking.id}
          booking={editingBooking}
          services={services}
          onClose={() => setEditingBooking(null)}
          onSaved={() => loadAllAdminData(true)}
        />
      )}

      {addModalState.open && (
        <AddAppointmentModal
          key={`${addModalState.date || ""}-${addModalState.time || ""}`}
          open={addModalState.open}
          initialDate={addModalState.date}
          initialTime={addModalState.time}
          services={services}
          clients={clients}
          onClose={() => setAddModalState({ open: false })}
          onCreated={() => loadAllAdminData(true)}
        />
      )}
    </div>
  );
}
