"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { salonConfig } from "@/config/salon";
import { CategoryIcon } from "@/components/BrandMark";
import {
  addDays,
  buildGoogleCalendarUrl,
  buildIcsContent,
  formatDisplayDate,
  formatDuration,
  formatFullMonthDate,
  formatINR,
  formatTime12Hour,
  getDayName,
  getTodayIST,
  intervalsOverlap,
  normalizeIndianPhone,
  timeToMinutes,
} from "@/lib/format";
import type {
  BookingRecord,
  PublicSlotInfo,
  SalonService,
  ServiceCategory,
  WhatsAppDispatchStatus,
} from "@/types/booking";

interface AvailabilityState {
  loading: boolean;
  error: string | null;
  isClosedDay: boolean;
  isFullDayBlocked: boolean;
  fullDayReason?: string;
  slotLengthMinutes: number;
  openTime: string;
  closeTime: string;
  slots: PublicSlotInfo[];
}

interface ConfirmedState {
  booking: BookingRecord;
  whatsappUrl: string;
  whatsappMessage: string;
  whatsappOpened: boolean;
  dispatch: {
    status: WhatsAppDispatchStatus;
    ownerNotified: boolean;
    customerNotified: boolean;
    provider: string;
  };
}

interface BookingWizardProps {
  services?: SalonService[];
  selectedServiceIds: string[];
  onToggleService: (id: string) => void;
  onClearServices: () => void;
  preferredStylist: string;
  onChangePreferredStylist: (stylist: string) => void;
}

const BOOKING_COMPLETED_SESSION_KEY = "vetri-booking-completed";

const STEPS = [
  { num: 1, label: "Service" },
  { num: 2, label: "Date & Time" },
  { num: 3, label: "Your Details" },
  { num: 4, label: "Review & Confirm" },
] as const;

export function BookingWizard({
  services = salonConfig.services,
  selectedServiceIds,
  onToggleService,
  onClearServices,
  preferredStylist,
  onChangePreferredStylist,
}: BookingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [serviceTab, setServiceTab] = useState<ServiceCategory>("Men");

  const todayIST = useMemo(() => getTodayIST(), []);
  const quickDates = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = addDays(todayIST, i);
        return {
          date: d,
          dayShort: getDayName(d).slice(0, 3),
          label:
            i === 0
              ? "Today"
              : i === 1
                ? "Tomorrow"
                : formatDisplayDate(d).split(" ").slice(0, 2).join(" "),
        };
      }),
    [todayIST]
  );

  const [selectedDate, setSelectedDate] = useState<string>(todayIST);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [availability, setAvailability] = useState<AvailabilityState>({
    loading: false,
    error: null,
    isClosedDay: false,
    isFullDayBlocked: false,
    slotLengthMinutes: 30,
    openTime: "10:00 AM",
    closeTime: "08:30 PM",
    slots: [],
  });
  const [liveConnected, setLiveConnected] = useState<boolean>(true);

  // Checkout 5-minute hold state (Step 4)
  const holdTokenRef = useRef<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<number | null>(null);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState<number>(0);
  const availabilityReqIdRef = useRef(0);
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  const wasHiddenAfterBookingRef = useRef(false);
  const isRedirectingHomeRef = useRef(false);

  // Step 3 fields
  const [customerName, setCustomerName] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState<BookingRecord["gender"]>("Woman");
  const [notes, setNotes] = useState("");

  // Validation & Submission state
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedState | null>(null);

  const activeServices = useMemo(
    () => services.filter((s) => s.active !== false),
    [services]
  );

  const selectedServices = useMemo(
    () => activeServices.filter((s) => selectedServiceIds.includes(s.id)),
    [activeServices, selectedServiceIds]
  );

  const totalPrice = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.price, 0),
    [selectedServices]
  );

  const totalDuration = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0),
    [selectedServices]
  );

  const dayOfWeek = useMemo(() => getDayName(selectedDate), [selectedDate]);

  const releaseActiveHold = useCallback(async () => {
    const token = holdTokenRef.current;
    if (!token) return;
    holdTokenRef.current = null;
    setHoldExpiresAt(null);
    setHoldSecondsLeft(0);
    try {
      await fetch(`/api/holds?token=${encodeURIComponent(token)}`, {
        method: "DELETE",
        keepalive: true,
      });
    } catch {
      // best effort
    }
  }, []);

  const canSlotFitDuration = useCallback(
    (
      startSlotTime: string,
      slots: PublicSlotInfo[],
      slotLen: number,
      closeTimeStr: string,
      requiredDuration: number
    ): { fits: boolean; reason?: string } => {
      const startMin = timeToMinutes(startSlotTime);
      const closeMin = timeToMinutes(closeTimeStr);
      if (startMin === null || closeMin === null) {
        return { fits: false, reason: "Invalid slot time" };
      }
      const needed = Math.max(slotLen, requiredDuration || slotLen);
      const endMin = startMin + needed;
      if (endMin > closeMin) {
        return {
          fits: false,
          reason: `Requires ${formatDuration(needed)} before ${formatTime12Hour(closeTimeStr)} closing`,
        };
      }
      const covered = slots.filter((s) => {
        const sMin = timeToMinutes(s.time);
        if (sMin === null) return false;
        return intervalsOverlap(sMin, sMin + slotLen, startMin, endMin);
      });
      if (covered.length === 0) {
        return { fits: false, reason: "Unavailable" };
      }
      const blocking = covered.find((s) => !s.available);
      if (blocking) {
        return {
          fits: false,
          reason:
            blocking.reason ||
            `Overlaps ${blocking.state} slot at ${formatTime12Hour(blocking.time)}`,
        };
      }
      return { fits: true };
    },
    []
  );

  const fetchAvailability = useCallback(
    async (dateStr: string, silent = false) => {
      if (!dateStr) return;
      const reqId = ++availabilityReqIdRef.current;
      if (!silent) {
        setAvailability((prev) => ({ ...prev, loading: true, error: null }));
      }
      try {
        const holdQuery = holdTokenRef.current
          ? `&holdToken=${encodeURIComponent(holdTokenRef.current)}`
          : "";
        const res = await fetch(
          `/api/availability?date=${encodeURIComponent(dateStr)}${holdQuery}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (
          reqId !== availabilityReqIdRef.current ||
          dateStr !== selectedDateRef.current
        ) {
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || "Unable to fetch slot availability.");
        }
        const nextSlots: PublicSlotInfo[] = data.slots || [];
        const slotLen = data.slotLengthMinutes || 30;
        const closeTimeStr = data.closeTime || "08:30 PM";

        setAvailability({
          loading: false,
          error: null,
          isClosedDay: Boolean(data.isClosedDay),
          isFullDayBlocked: Boolean(data.isFullDayBlocked),
          fullDayReason: data.fullDayReason,
          slotLengthMinutes: slotLen,
          openTime: data.openTime || "10:00 AM",
          closeTime: closeTimeStr,
          slots: nextSlots,
        });

        setSelectedTime((prev) => {
          if (!prev) return prev;
          if (data.isClosedDay || data.isFullDayBlocked) return "";
          const slotInfo = nextSlots.find((s) => s.time === prev);
          if (!slotInfo || !slotInfo.available) return "";
          const fit = canSlotFitDuration(
            prev,
            nextSlots,
            slotLen,
            closeTimeStr,
            totalDuration
          );
          return fit.fits ? prev : "";
        });
      } catch (err) {
        if (
          reqId !== availabilityReqIdRef.current ||
          dateStr !== selectedDateRef.current
        ) {
          return;
        }
        setAvailability((prev) => ({
          ...prev,
          loading: false,
          error:
            err instanceof Error ? err.message : "Could not load time slots.",
        }));
      }
    },
    [canSlotFitDuration, totalDuration]
  );

  // Initial load & when date changes
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!cancelled) {
        await fetchAvailability(selectedDate, true);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedDate, fetchAvailability]);

  // Real-time SSE listener for instant slot & service sync across browsers/admin
  useEffect(() => {
    const es = new EventSource("/api/events");
    es.onopen = () => setLiveConnected(true);
    es.onerror = () => setLiveConnected(false);

    const onUpdate = (ev: MessageEvent) => {
      try {
        const parsed = JSON.parse(ev.data) as { type?: string; date?: string };
        if (
          parsed.type === "availability_changed" &&
          (!parsed.date || parsed.date === selectedDate)
        ) {
          void fetchAvailability(selectedDate, true);
        }
      } catch {
        // ignore
      }
    };
    es.addEventListener("update", onUpdate);

    const onFocus = () => void fetchAvailability(selectedDate, true);
    window.addEventListener("focus", onFocus);

    return () => {
      es.removeEventListener("update", onUpdate);
      es.close();
      window.removeEventListener("focus", onFocus);
    };
  }, [selectedDate, fetchAvailability]);

  // Countdown timer for Step 4 checkout hold
  useEffect(() => {
    if (!holdExpiresAt) return;
    const interval = window.setInterval(() => {
      const secs = Math.max(0, Math.ceil((holdExpiresAt - Date.now()) / 1000));
      setHoldSecondsLeft(secs);
      if (secs === 0) {
        setHoldExpiresAt(null);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [holdExpiresAt]);

  // Release hold if user leaves page
  useEffect(() => {
    const handleUnload = () => {
      const token = holdTokenRef.current;
      if (token) {
        navigator.sendBeacon?.(
          `/api/holds?token=${encodeURIComponent(token)}&release=1`
        );
      }
    };
    window.addEventListener("pagehide", handleUnload);
    return () => {
      window.removeEventListener("pagehide", handleUnload);
      void releaseActiveHold();
    };
  }, [releaseActiveHold]);

  function validateStepFields(targetStep: 1 | 2 | 3): string | null {
    if (targetStep === 1 && selectedServices.length === 0) {
      return "Please choose at least one service to continue.";
    }
    if (targetStep === 2) {
      if (!selectedDate || selectedDate < todayIST) {
        return "Please select today or a future date.";
      }
      if (availability.isClosedDay) {
        return `We are closed on ${dayOfWeek}s. Please select another day.`;
      }
      if (availability.isFullDayBlocked) {
        return (
          availability.fullDayReason ||
          "This date is closed for bookings. Please pick another date."
        );
      }
      if (!selectedTime) {
        return "Please pick an available appointment time.";
      }
      const fit = canSlotFitDuration(
        selectedTime,
        availability.slots,
        availability.slotLengthMinutes,
        availability.closeTime,
        totalDuration
      );
      if (!fit.fits) {
        return fit.reason || "Selected time cannot fit the full service duration.";
      }
    }
    if (targetStep === 3) {
      if (customerName.trim().length < 2) {
        return "Please enter your full name.";
      }
      if (!normalizeIndianPhone(phoneInput)) {
        return "Please enter a valid 10-digit Indian mobile number (+91).";
      }
      if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return "Please enter a valid email address or leave it blank.";
      }
    }
    return null;
  }

  async function handleNextStep() {
    setStepError(null);
    const err = validateStepFields(step as 1 | 2 | 3);
    if (err) {
      setStepError(err);
      return;
    }

    // Moving to Step 4: acquire optional 5-minute checkout hold
    if (step === 3) {
      // Assign token before POST /api/holds so any SSE availability_changed event
      // triggered during the request already passes our holdToken and does not
      // treat our own hold as unavailable.
      const hadExistingHold = Boolean(holdTokenRef.current);
      const clientToken =
        holdTokenRef.current ||
        (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? `hold-${crypto.randomUUID()}`
          : `hold-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      holdTokenRef.current = clientToken;

      try {
        const res = await fetch("/api/holds", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: clientToken,
            date: selectedDate,
            time: selectedTime,
            durationMinutes: totalDuration,
          }),
        });
        const data = await res.json();
        if (res.status === 409) {
          holdTokenRef.current = null;
          setHoldExpiresAt(null);
          setHoldSecondsLeft(0);
          await fetchAvailability(selectedDate);
          setStep(2);
          setStepError(
            data.error ||
              "Sorry, this slot was just booked. Please choose another time."
          );
          return;
        }
        if (res.ok && data.hold) {
          holdTokenRef.current = data.hold.token;
          const expMs = new Date(data.hold.expiresAt).getTime();
          setHoldExpiresAt(expMs);
          setHoldSecondsLeft(Math.max(0, Math.ceil((expMs - Date.now()) / 1000)));
        } else if (!hadExistingHold) {
          holdTokenRef.current = null;
        }
      } catch {
        if (!hadExistingHold) {
          holdTokenRef.current = null;
        }
        // Non-blocking: booking endpoint still enforces atomic lock
      }
    }

    if (step < 4) {
      setStep((step + 1) as 2 | 3 | 4);
    }
  }

  async function handleBackStep() {
    setStepError(null);
    if (step === 4) {
      await releaseActiveHold();
    }
    setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
  }

  async function handleConfirmBooking() {
    setStepError(null);

    const step1Err = validateStepFields(1);
    if (step1Err) {
      setStep(1);
      setStepError(step1Err);
      return;
    }
    const step2Err = validateStepFields(2);
    if (step2Err) {
      await releaseActiveHold();
      await fetchAvailability(selectedDate);
      setStep(2);
      setStepError(step2Err);
      return;
    }
    const step3Err = validateStepFields(3);
    if (step3Err) {
      setStep(3);
      setStepError(step3Err);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          phone: phoneInput.trim(),
          email: email.trim() || undefined,
          gender,
          preferredStylist: preferredStylist || undefined,
          notes: notes.trim() || undefined,
          serviceIds: selectedServices.map((s) => s.id),
          date: selectedDate,
          time: selectedTime,
          holdToken: holdTokenRef.current || undefined,
        }),
      });
      const data = await res.json();
      if (res.status === 409) {
        await releaseActiveHold();
        await fetchAvailability(selectedDate);
        setStep(2);
        setStepError(
          data.error ||
            "Sorry, this slot was just booked. Please choose another time."
        );
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || "Could not complete your booking.");
      }

      holdTokenRef.current = null;
      setHoldExpiresAt(null);
      setHoldSecondsLeft(0);

      // Mark booking as completed in sessionStorage only after DB confirmation
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(
            BOOKING_COMPLETED_SESSION_KEY,
            JSON.stringify({
              bookingId: data.booking.id,
              completedAt: Date.now(),
            })
          );
        } catch {
          // Ignore storage quota / privacy mode errors
        }
      }

      const isAutomaticApiSent = data.whatsapp.dispatch?.status === "api_sent";
      let opened = false;
      if (!isAutomaticApiSent && typeof window !== "undefined") {
        const popup = window.open(
          data.whatsapp.url,
          "_blank",
          "noopener,noreferrer"
        );
        opened = Boolean(popup);
      }

      setConfirmed({
        booking: data.booking,
        whatsappUrl: data.whatsapp.url,
        whatsappMessage: data.whatsapp.message,
        whatsappOpened: opened,
        dispatch: data.whatsapp.dispatch,
      });
      void fetchAvailability(selectedDate, true);
    } catch (err) {
      setStepError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again or call us."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleDownloadIcs() {
    if (!confirmed) return;
    const content = buildIcsContent(confirmed.booking);
    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Vetri-Salon-${confirmed.booking.id.replace("#", "")}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const resetBookingState = useCallback(() => {
    setConfirmed(null);
    setStep(1);
    setSelectedDate(todayIST);
    setSelectedTime("");
    setCustomerName("");
    setPhoneInput("");
    setEmail("");
    setGender("Woman");
    setNotes("");
    setStepError(null);
    onClearServices();
    onChangePreferredStylist("");
    void releaseActiveHold();
    void fetchAvailability(todayIST, true);
  }, [
    fetchAvailability,
    onChangePreferredStylist,
    onClearServices,
    releaseActiveHold,
    todayIST,
  ]);

  const returnToRefreshedHome = useCallback(() => {
    if (isRedirectingHomeRef.current) return;
    isRedirectingHomeRef.current = true;

    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(BOOKING_COMPLETED_SESSION_KEY);
      } catch {
        // Ignore storage errors
      }
    }

    resetBookingState();

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "auto" });
      window.location.replace("/");
    }
  }, [resetBookingState]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const hasCompletedFlag = () => {
      try {
        return Boolean(
          window.sessionStorage.getItem(BOOKING_COMPLETED_SESSION_KEY)
        );
      } catch {
        return false;
      }
    };

    const handleVisibilityChange = () => {
      if (!hasCompletedFlag()) return;
      if (document.visibilityState === "hidden") {
        wasHiddenAfterBookingRef.current = true;
        return;
      }
      if (
        document.visibilityState === "visible" &&
        wasHiddenAfterBookingRef.current
      ) {
        returnToRefreshedHome();
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!hasCompletedFlag()) return;
      if (event.persisted || wasHiddenAfterBookingRef.current) {
        returnToRefreshedHome();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [returnToRefreshedHome]);

  function handleBookAnother() {
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(BOOKING_COMPLETED_SESSION_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    wasHiddenAfterBookingRef.current = false;
    resetBookingState();
  }

  const normalizedPhonePreview = normalizeIndianPhone(phoneInput);
  const holdFormatted = `${Math.floor(holdSecondsLeft / 60)}:${String(
    holdSecondsLeft % 60
  ).padStart(2, "0")}`;

  return (
    <section
      id="book"
      className="border-t border-[#593740] text-[#fff0e8]"
      style={{
        background:
          "radial-gradient(ellipse at top right, #492331, transparent 60%), #241219",
        padding: "clamp(48px, 6vw, 90px) 5%",
        scrollMarginTop: "88px",
      }}
    >
      <div className="mx-auto max-w-[1210px]">
        {/* Eyebrow & Heading */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[length:var(--text-label)] font-medium uppercase tracking-[0.2em] text-[#ffb498] mb-3.5">
              Vetri Signature Salon &nbsp;/&nbsp; Book a visit
            </div>
            <h2
              tabIndex={-1}
              className="font-display font-medium text-section text-[#fff0e8] focus:outline-none"
            >
              Make Time <em className="italic text-[#ffb498]">for Yourself.</em>
            </h2>
          </div>

          <a
            href={`tel:${salonConfig.contact.phoneE164}`}
            className="inline-flex items-center gap-2 rounded-full border border-[#593740] px-5 py-2.5 text-[15px] font-medium tabular-nums text-[#d9bbc0] hover:border-[#ffb498] hover:text-[#fff0e8] hover:bg-[#522936] transition-colors"
          >
            Call to Book · {salonConfig.contact.phoneDisplay}
          </a>
        </div>

        {confirmed ? (
          /* -------------------- SUCCESS CONFIRMATION SCREEN -------------------- */
          <div className="mt-10 rounded-[23px] border border-[#704450] bg-[#371e29] p-6 sm:p-10 max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-dashed border-[#855460]">
              <div>
                <span className="text-[11px] uppercase tracking-[0.2em] text-[#ffb498] block">
                  Appointment Reserved
                </span>
                <h3 className="font-display text-3xl sm:text-4xl font-normal text-[#fff0e8] mt-1">
                  Thank you, {confirmed.booking.customerName}.
                </h3>
              </div>
              <div className="px-4 py-2.5 rounded-2xl bg-[#ffb498] text-[#33141d] text-right">
                <span className="text-[11px] uppercase tracking-wider opacity-80 block">
                  Booking ID
                </span>
                <span className="text-lg font-semibold">
                  {confirmed.booking.id}
                </span>
              </div>
            </div>

            {/* Phase 1 / Phase 2 WhatsApp Status Banner */}
            <div className="mt-6 p-5 rounded-2xl bg-[#24131a] border border-[#593740]">
              {confirmed.dispatch.status === "api_sent" ? (
                <p className="text-sm text-[#fff0e8] leading-relaxed">
                  <strong className="font-semibold text-[#ffb498]">
                    Automatic WhatsApp Sent:
                  </strong>{" "}
                  Your booking details have been delivered to{" "}
                  {salonConfig.brand.name} and a confirmation message was sent
                  to {confirmed.booking.phone}. You can also open the chat
                  directly below.
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-[#fff0e8] leading-relaxed">
                    <strong className="font-semibold text-[#ffb498]">
                      Please press Send in WhatsApp to complete your booking
                      request.
                    </strong>{" "}
                    Your slot is saved with status{" "}
                    <span className="text-[#ffb498]">
                      {confirmed.booking.status}
                    </span>{" "}
                    under Booking ID{" "}
                    <span className="text-[#ffb498]">
                      {confirmed.booking.id}
                    </span>
                    .
                  </p>
                  {!confirmed.whatsappOpened && (
                    <p className="text-xs text-[#d9bbc0]">
                      If WhatsApp did not open automatically, tap the
                      &ldquo;Send on WhatsApp&rdquo; button below.
                    </p>
                  )}
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href={confirmed.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-[#ffb498] text-[#33141d] text-sm font-semibold hover:bg-[#ffd0b8] transition-colors"
                >
                  Send on WhatsApp ↗
                </a>

                <a
                  href={buildGoogleCalendarUrl(confirmed.booking)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full border border-[#593740] text-[#fff0e8] text-sm hover:border-[#ffb498] hover:bg-[#522936] transition-colors"
                >
                  + Add to Google Calendar
                </a>

                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full border border-[#593740] text-[#fff0e8] text-sm hover:border-[#ffb498] hover:bg-[#522936] transition-colors cursor-pointer"
                >
                  Download .ICS Calendar
                </button>
              </div>
            </div>

            {/* Summary Details */}
            <div className="mt-6 divide-y divide-dashed divide-[#855460]">
              <div className="py-3.5 flex flex-wrap justify-between gap-2">
                <span className="text-sm text-[#d9bbc0]">Service(s)</span>
                <span className="text-sm font-medium text-[#fff0e8]">
                  {confirmed.booking.serviceNames.join(", ")}
                </span>
              </div>
              <div className="py-3.5 flex flex-wrap justify-between gap-2">
                <span className="text-sm text-[#d9bbc0]">
                  Estimated Total &amp; Duration
                </span>
                <span className="text-sm font-medium text-[#ffb498]">
                  {formatINR(confirmed.booking.totalPrice)} ·{" "}
                  {formatDuration(confirmed.booking.totalDurationMinutes)}
                </span>
              </div>
              <div className="py-3.5 flex flex-wrap justify-between gap-2">
                <span className="text-sm text-[#d9bbc0]">Date &amp; Day</span>
                <span className="text-sm font-medium text-[#fff0e8]">
                  {formatFullMonthDate(confirmed.booking.date)} (
                  {confirmed.booking.day})
                </span>
              </div>
              <div className="py-3.5 flex flex-wrap justify-between gap-2">
                <span className="text-sm text-[#d9bbc0]">
                  Time &amp; Stylist
                </span>
                <span className="text-sm font-medium text-[#fff0e8]">
                  {formatTime12Hour(confirmed.booking.time)}
                  {confirmed.booking.endTime
                    ? ` – ${formatTime12Hour(confirmed.booking.endTime)}`
                    : ""}
                  {confirmed.booking.preferredStylist
                    ? ` · ${confirmed.booking.preferredStylist}`
                    : " · Any available stylist"}
                </span>
              </div>
            </div>

            <details className="mt-5 text-xs text-[#d9bbc0]">
              <summary className="cursor-pointer hover:text-[#ffb498]">
                Preview WhatsApp message payload
              </summary>
              <pre className="mt-2 p-4 rounded-xl bg-[#24131a] border border-[#593740] text-xs whitespace-pre-wrap text-[#fff0e8]">
                {confirmed.whatsappMessage}
              </pre>
            </details>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#593740]">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={returnToRefreshedHome}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#ffb498] text-[#33141d] text-sm font-semibold hover:bg-[#ffd0b8] transition-colors cursor-pointer"
                >
                  Back to Home
                </button>
                <button
                  type="button"
                  onClick={handleBookAnother}
                  className="text-sm text-[#ffb498] hover:underline cursor-pointer"
                >
                  ← Book Another Appointment
                </button>
              </div>
              <a
                href={`tel:${salonConfig.contact.phoneE164}`}
                className="text-xs text-[#d9bbc0] hover:text-[#fff0e8]"
              >
                Need urgent changes? Call {salonConfig.contact.phoneDisplay}
              </a>
            </div>
          </div>
        ) : (
          /* -------------------- 4-STEP BOOKING WIZARD -------------------- */
          <div>
            {/* 4-Step Horizontal Progress Stepper */}
            <div className="flex items-center my-7 sm:my-9">
              {STEPS.map((s, idx) => {
                const isCurrent = step === s.num;
                const isDone = step > s.num;
                const canJump = s.num < step;
                return (
                  <div
                    key={s.num}
                    className={`flex items-center ${idx > 0 ? "flex-1" : ""}`}
                  >
                    {idx > 0 && (
                      <i
                        className={`h-[1px] flex-1 mx-2 sm:mx-4 ${
                          s.num <= step ? "bg-[#ffb498]" : "bg-[#593740]"
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      disabled={!canJump}
                      aria-current={isCurrent ? "step" : undefined}
                      onClick={() => {
                        if (!canJump) return;
                        setStepError(null);
                        if (step === 4) void releaseActiveHold();
                        setStep(s.num);
                      }}
                      className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5 text-xs sm:text-[15px] whitespace-nowrap transition-colors ${
                        isCurrent
                          ? "text-[#ffb498] font-medium"
                          : isDone
                            ? "text-[#fff0e8] hover:text-[#ffb498] cursor-pointer"
                            : "text-[#d9bbc0]/50 cursor-default"
                      }`}
                    >
                      <b
                        className={`grid place-items-center w-[34px] h-[34px] rounded-full border text-sm font-normal ${
                          isCurrent || isDone
                            ? "bg-[#ffb498] text-[#361621] border-[#ffb498]"
                            : "border-[#593740] text-[#d9bbc0]"
                        }`}
                      >
                        {isDone ? "✓" : `0${s.num}`}
                      </b>
                      <span>{s.label}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Error Alert */}
            {stepError && (
              <div
                role="alert"
                className="mb-6 p-4 rounded-[14px] bg-[#62323c] border border-[#ffb498] text-[#fff0e8] text-sm font-medium"
              >
                {stepError}
              </div>
            )}

            {/* 2-Column Main Layout + Sticky Receipt Aside */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] gap-6 lg:gap-[clamp(20px,3vw,48px)] items-start">
              {/* LEFT PANEL */}
              <div className="min-w-0">
                {/* STEP 1: SERVICES */}
                {step === 1 && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display font-normal text-[27px] sm:text-[32px] leading-tight text-[#fff0e8]">
                        Choose your services
                      </h3>
                      {selectedServices.length > 0 && (
                        <button
                          type="button"
                          onClick={onClearServices}
                          className="text-sm text-[#ffb498] hover:underline cursor-pointer"
                        >
                          Clear all ({selectedServices.length})
                        </button>
                      )}
                    </div>

                    {/* Category Tabs */}
                    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 my-5">
                      {salonConfig.serviceCategories.map((cat) => {
                        const active = serviceTab === cat;
                        const countInCat = selectedServices.filter(
                          (s) => s.category === cat
                        ).length;
                        return (
                          <button
                            key={cat}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setServiceTab(cat)}
                            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2.5 text-sm transition-colors cursor-pointer ${
                              active
                                ? "bg-[#ffb498] text-[#361621] border-[#ffb498] font-medium hover:bg-[#ffd0b8]"
                                : "border-[#593740] text-[#fff0e8] hover:border-[#ffb498] hover:bg-[#522936]"
                            }`}
                          >
                            <CategoryIcon
                              category={cat}
                              className="w-[18px] h-[18px]"
                            />
                            <span>
                              {cat}
                              {countInCat > 0 ? ` · ${countInCat}` : ""}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* 2-Column Service Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {activeServices
                        .filter((s) => s.category === serviceTab)
                        .map((service) => {
                          const checked = selectedServiceIds.includes(
                            service.id
                          );
                          return (
                            <button
                              key={service.id}
                              type="button"
                              onClick={() => onToggleService(service.id)}
                              aria-pressed={checked}
                              style={{
                                background: checked
                                  ? "linear-gradient(130deg, #62323c, #39212c)"
                                  : "linear-gradient(120deg, #3d222c, #301922)",
                              }}
                              className={`flex flex-col items-stretch text-left rounded-[20px] border p-4 sm:p-[21px] gap-2.5 transition-all cursor-pointer ${
                                checked
                                  ? "border-[#ffb498]"
                                  : "border-[#593740] hover:border-[#ffb498]"
                              }`}
                            >
                              <span className="flex items-start justify-between gap-2.5">
                                <span className="font-display text-[23px] sm:text-[25px] leading-[1.15] tracking-[-0.015em] text-[#fff0e8]">
                                  {service.name}
                                </span>
                                <span
                                  className={`grid place-items-center w-[26px] h-[26px] rounded-full border shrink-0 text-lg leading-none ${
                                    checked
                                      ? "bg-[#ffb498] text-[#361621] border-[#ffb498]"
                                      : "border-[#593740] text-[#ffb498]"
                                  }`}
                                >
                                  {checked ? "✓" : "+"}
                                </span>
                              </span>
                              <small className="text-[13px] sm:text-sm text-[#d9bbc0] leading-relaxed">
                                {service.description}
                              </small>
                              <span className="mt-auto pt-3.5 border-t border-white/12 flex items-center justify-between text-[#ffb498] text-[19px]">
                                <span>{formatINR(service.price)}</span>
                                <small className="text-xs sm:text-sm text-[#d9bbc0]">
                                  ◷&nbsp;&nbsp;
                                  {formatDuration(service.durationMinutes)}
                                </small>
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* STEP 2: DATE & TIME */}
                {step === 2 && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display font-normal text-[27px] sm:text-[32px] leading-tight text-[#fff0e8]">
                          Pick a preferred time
                        </h3>
                        <p className="text-sm text-[#d9bbc0] mt-1">
                          Showing slots that fit your{" "}
                          <strong className="text-[#ffb498] font-medium">
                            {formatDuration(totalDuration)}
                          </strong>{" "}
                          visit.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#593740] text-xs text-[#d9bbc0]">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            liveConnected
                              ? "bg-[#7FC8A0] animate-pulse"
                              : "bg-[#ffb498]"
                          }`}
                        />
                        {liveConnected ? "Live availability" : "Reconnecting..."}
                      </span>
                    </div>

                    <label className="grid gap-2 text-sm text-[#d9bbc0]">
                      <span>Date · India time</span>
                      <input
                        id="booking-date"
                        type="date"
                        min={todayIST}
                        value={selectedDate}
                        onChange={(e) => {
                          if (e.target.value) {
                            setSelectedDate(e.target.value);
                            setSelectedTime("");
                            setStepError(null);
                          }
                        }}
                        className="w-full rounded-[14px] border border-[#593740] bg-[#24131a] px-3.5 py-3 text-[#fff0e8] [color-scheme:dark] focus:border-[#ffb498] focus:outline-none"
                      />
                    </label>

                    {/* 7-Day Quick Date Selector */}
                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                      {quickDates.map((d) => {
                        const active = selectedDate === d.date;
                        return (
                          <button
                            key={d.date}
                            type="button"
                            onClick={() => {
                              setSelectedDate(d.date);
                              setSelectedTime("");
                              setStepError(null);
                            }}
                            className={`rounded-[14px] border py-3 px-1 text-center text-[11px] sm:text-[13px] transition-colors cursor-pointer ${
                              active
                                ? "bg-[#ffb498] text-[#361621] border-[#ffb498] font-medium hover:bg-[#ffd0b8]"
                                : "border-[#593740] text-[#fff0e8] hover:border-[#ffb498] hover:bg-[#522936]"
                            }`}
                          >
                            {d.dayShort}
                            <span className="block font-display text-2xl sm:text-[30px] leading-none mt-1">
                              {d.date.slice(-2)}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between text-sm text-[#d9bbc0]">
                      <span>
                        {formatFullMonthDate(selectedDate)} ({dayOfWeek})
                      </span>
                      {availability.loading && (
                        <span className="text-[#ffb498]">
                          Checking live chairs...
                        </span>
                      )}
                    </div>

                    {/* Time Slots */}
                    {availability.error ? (
                      <div className="p-4 rounded-[14px] border border-[#ffb498] bg-[#62323c] text-sm text-[#fff0e8]">
                        {availability.error}
                      </div>
                    ) : availability.isClosedDay ? (
                      <div className="p-6 rounded-[18px] border border-[#593740] bg-[#301922] text-center">
                        <p className="font-display text-2xl text-[#fff0e8]">
                          Closed on {dayOfWeek}s
                        </p>
                        <p className="text-sm text-[#d9bbc0] mt-1">
                          Please select another day of the week.
                        </p>
                      </div>
                    ) : availability.isFullDayBlocked ? (
                      <div className="p-6 rounded-[18px] border border-[#593740] bg-[#301922] text-center">
                        <p className="font-display text-2xl text-[#fff0e8]">
                          Salon Closed on {formatFullMonthDate(selectedDate)}
                        </p>
                        <p className="text-sm text-[#d9bbc0] mt-1">
                          {availability.fullDayReason ||
                            "This date is marked unavailable. Please select another day."}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2.5">
                        {availability.slots.map((slot) => {
                          const durationCheck = slot.available
                            ? canSlotFitDuration(
                                slot.time,
                                availability.slots,
                                availability.slotLengthMinutes,
                                availability.closeTime,
                                totalDuration
                              )
                            : { fits: false, reason: slot.reason };

                          const disabled =
                            !slot.available || !durationCheck.fits;
                          const isSelected = selectedTime === slot.time;

                          let stateLabel = "";
                          if (slot.state === "booked") stateLabel = "Booked";
                          else if (slot.state === "in_service")
                            stateLabel = "In Service";
                          else if (slot.state === "held") stateLabel = "Held";
                          else if (slot.state === "blocked")
                            stateLabel = "Blocked";
                          else if (slot.state === "past") stateLabel = "Past";
                          else if (!durationCheck.fits)
                            stateLabel = "Too short";

                          return (
                            <button
                              key={slot.time}
                              type="button"
                              disabled={disabled || availability.loading}
                              onClick={() => {
                                setSelectedTime(slot.time);
                                setStepError(null);
                              }}
                              title={
                                durationCheck.reason ||
                                slot.reason ||
                                `Select ${formatTime12Hour(slot.time)}`
                              }
                              className={`flex-1 basis-[104px] rounded-[14px] border px-3 py-3 text-center text-sm transition-colors ${
                                isSelected
                                  ? "bg-[#ffb498] text-[#361621] border-[#ffb498] font-semibold hover:bg-[#ffd0b8] cursor-pointer"
                                  : disabled
                                    ? "border-[#593740] text-[#d9bbc0]/45 opacity-50 cursor-not-allowed"
                                    : "border-[#593740] text-[#fff0e8] hover:border-[#ffb498] hover:bg-[#522936] cursor-pointer"
                              }`}
                            >
                              <span
                                className={
                                  slot.state === "booked" ||
                                  slot.state === "past"
                                    ? "line-through"
                                    : ""
                                }
                              >
                                {formatTime12Hour(slot.time)}
                              </span>
                              {disabled && stateLabel && (
                                <span className="block text-[11px] mt-0.5">
                                  {stateLabel}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* STEP 3: YOUR DETAILS */}
                {step === 3 && (
                  <div className="space-y-4">
                    <h3 className="font-display font-normal text-[27px] sm:text-[32px] leading-tight text-[#fff0e8]">
                      Who’s visiting?
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="grid gap-2 text-sm text-[#d9bbc0]">
                        <span>Your name *</span>
                        <input
                          id="guest-name"
                          type="text"
                          required
                          placeholder="e.g., Priya Natarajan"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          className="w-full rounded-[14px] border border-[#593740] bg-[#24131a] px-3.5 py-3 text-[#fff0e8] placeholder:text-[#d9bbc0]/50 focus:border-[#ffb498] focus:outline-none"
                        />
                      </label>

                      <div className="grid gap-2 text-sm text-[#d9bbc0]">
                        <label htmlFor="guest-phone">
                          Mobile number · India (+91) *
                        </label>
                        <input
                          id="guest-phone"
                          type="tel"
                          inputMode="numeric"
                          required
                          placeholder="10-digit mobile number"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          className="w-full rounded-[14px] border border-[#593740] bg-[#24131a] px-3.5 py-3 text-[#fff0e8] placeholder:text-[#d9bbc0]/50 focus:border-[#ffb498] focus:outline-none"
                        />
                        {phoneInput.trim().length > 0 && (
                          <span
                            className={`text-xs ${
                              normalizedPhonePreview
                                ? "text-[#ffb498]"
                                : "text-[#ff9c8e]"
                            }`}
                          >
                            {normalizedPhonePreview
                              ? `Validated: ${normalizedPhonePreview}`
                              : "Enter a 10-digit Indian mobile number starting with 6–9."}
                          </span>
                        )}
                      </div>

                      <label className="grid gap-2 text-sm text-[#d9bbc0]">
                        <span>Email (optional)</span>
                        <input
                          id="guest-email"
                          type="email"
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full rounded-[14px] border border-[#593740] bg-[#24131a] px-3.5 py-3 text-[#fff0e8] placeholder:text-[#d9bbc0]/50 focus:border-[#ffb498] focus:outline-none"
                        />
                      </label>

                      <label className="grid gap-2 text-sm text-[#d9bbc0]">
                        <span>Guest category *</span>
                        <select
                          id="guest-gender"
                          value={gender}
                          onChange={(e) =>
                            setGender(e.target.value as BookingRecord["gender"])
                          }
                          className="w-full rounded-[14px] border border-[#593740] bg-[#24131a] px-3.5 py-3 text-[#fff0e8] focus:border-[#ffb498] focus:outline-none"
                        >
                          <option value="Woman">Woman</option>
                          <option value="Man">Man</option>
                          <option value="Child / Kid">Child / Kid</option>
                          <option value="Prefer not to say">
                            Prefer not to say
                          </option>
                        </select>
                      </label>

                      <label className="grid gap-2 text-sm text-[#d9bbc0] sm:col-span-2">
                        <span>Preferred stylist (optional)</span>
                        <select
                          id="guest-stylist"
                          value={preferredStylist}
                          onChange={(e) =>
                            onChangePreferredStylist(e.target.value)
                          }
                          className="w-full rounded-[14px] border border-[#593740] bg-[#24131a] px-3.5 py-3 text-[#fff0e8] focus:border-[#ffb498] focus:outline-none"
                        >
                          <option value="">Any available senior stylist</option>
                          {salonConfig.stylists.map((st) => (
                            <option key={st.id} value={st.name}>
                              {st.name} ({st.role})
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="grid gap-2 text-sm text-[#d9bbc0] sm:col-span-2">
                        <span>Anything we should know? (optional)</span>
                        <textarea
                          id="guest-notes"
                          rows={3}
                          maxLength={300}
                          placeholder="Hair history, bridal saree timing, allergies, or child's comfort preferences..."
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="w-full rounded-[14px] border border-[#593740] bg-[#24131a] px-3.5 py-3 text-[#fff0e8] placeholder:text-[#d9bbc0]/50 focus:border-[#ffb498] focus:outline-none resize-none"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* STEP 4: REVIEW & CONFIRM */}
                {step === 4 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display font-normal text-[27px] sm:text-[32px] leading-tight text-[#fff0e8]">
                        Review your request
                      </h3>
                      {holdSecondsLeft > 0 && (
                        <span className="px-3.5 py-1.5 rounded-full border border-[#ffb498]/60 bg-[#371e29] text-xs text-[#ffb498]">
                          Slot held · {holdFormatted}
                        </span>
                      )}
                    </div>

                    <div className="divide-y divide-dashed divide-[#855460]">
                      {[
                        ["Date", `${formatFullMonthDate(selectedDate)} (${dayOfWeek})`],
                        ["Time", formatTime12Hour(selectedTime)],
                        ["Name", customerName],
                        ["Mobile", normalizedPhonePreview || phoneInput],
                        [
                          "Stylist & Guest",
                          `${preferredStylist || "Any senior stylist"} · ${gender}`,
                        ],
                        ["Notes", notes.trim() || "—"],
                      ].map(([k, v]) => (
                        <div
                          key={k}
                          className="py-3.5 flex items-center justify-between gap-4"
                        >
                          <small className="text-sm text-[#d9bbc0]">{k}</small>
                          <div className="text-sm sm:text-base text-[#fff0e8] text-right">
                            {v}
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="pt-2 text-sm text-[#d9bbc0]">
                      Confirming locks this chair immediately and opens your
                      WhatsApp booking summary.
                    </p>
                  </div>
                )}
              </div>

              {/* RIGHT STICKY RECEIPT CARD */}
              <aside className="rounded-[23px] overflow-hidden border border-[#704450] bg-[#371e29] lg:sticky lg:top-28">
                <div className="relative h-[105px] lg:h-[145px] flex items-end p-5 bg-[#49232f]">
                  <img
                    src="/look2.webp"
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover object-[50%_36%]"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(0deg, #371e29, transparent 105%)",
                    }}
                  />
                  <h3 className="relative z-10 font-display font-normal text-[27px] sm:text-[32px] text-[#fff0e8]">
                    Your visit
                  </h3>
                </div>

                <div className="px-[22px] pb-[22px]">
                  {selectedServices.length > 0 ? (
                    selectedServices.map((s) => (
                      <div
                        key={s.id}
                        className="py-3.5 border-b border-dashed border-[#855460] flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-sm sm:text-[15px] text-[#fff0e8]">
                            {s.name}
                          </div>
                          <small className="text-xs text-[#d9bbc0]">
                            {formatDuration(s.durationMinutes)}
                          </small>
                        </div>
                        <span className="whitespace-nowrap text-sm sm:text-[15px] text-[#fff0e8] flex items-center gap-1">
                          {formatINR(s.price)}
                          <button
                            type="button"
                            aria-label={`Remove ${s.name}`}
                            onClick={() => onToggleService(s.id)}
                            className="p-1 text-[#ffb498] hover:text-white cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="py-4 text-sm text-[#d9bbc0] border-b border-dashed border-[#855460]">
                      Select one or more services to start planning your visit.
                    </p>
                  )}

                  <div
                    aria-live="polite"
                    className="py-3.5 border-b border-dashed border-[#855460] flex items-center justify-between gap-2.5"
                  >
                    <small className="text-xs sm:text-sm text-[#d9bbc0]">
                      Estimated total
                      <br />
                      {formatDuration(totalDuration)}
                    </small>
                    <span className="font-display text-2xl sm:text-[28px] text-[#fff0e8]">
                      {formatINR(totalPrice)}
                    </span>
                  </div>

                  {step < 4 ? (
                    <button
                      type="button"
                      disabled={
                        selectedServices.length === 0 ||
                        (step === 2 && !selectedTime)
                      }
                      onClick={() => void handleNextStep()}
                      className="mt-[18px] mb-2.5 w-full rounded-full bg-[#ffb498] text-[#33141d] font-semibold px-5 py-[15px] flex items-center justify-between hover:bg-[#ffd0b8] disabled:opacity-45 disabled:cursor-default transition-colors cursor-pointer"
                    >
                      <span>
                        {step === 1
                          ? "Choose date & time"
                          : step === 2
                            ? "Add your details"
                            : "Review request"}
                      </span>
                      <span>→</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleConfirmBooking()}
                      className="mt-[18px] mb-2.5 w-full rounded-full bg-[#ffb498] text-[#33141d] font-semibold px-5 py-[15px] flex items-center justify-between hover:bg-[#ffd0b8] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <span>
                        {submitting
                          ? "Confirming Booking..."
                          : "Confirm Booking"}
                      </span>
                      <span>↗</span>
                    </button>
                  )}

                  {step > 1 ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleBackStep()}
                      className="p-1 text-sm text-[#ffb498] hover:underline cursor-pointer"
                    >
                      ← Back
                    </button>
                  ) : (
                    <small className="block text-xs text-[#d9bbc0]">
                      Prices and times are subject to confirmation.
                    </small>
                  )}
                </div>
              </aside>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
