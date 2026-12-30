import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { SALON_WHATSAPP_NUMBER, salonConfig } from "@/config/salon";
import { getDefaultOwnerEmail } from "@/lib/auth";
import { emitRealtimeEvent } from "@/lib/events";
import {
  addDays,
  generateSlotsForHours,
  getCurrentISTMinutes,
  getDayName,
  getTodayIST,
  intervalsOverlap,
  minutesToSlotTime,
  normalizeIndianPhone,
  timeToMinutes,
} from "@/lib/format";
import type {
  AvailabilityConfig,
  BlockedSlot,
  BookingHistoryEntry,
  BookingRecord,
  BookingStatus,
  ClientRecord,
  ClientWithStats,
  CreateBookingPayload,
  DayOfWeek,
  PublicAvailabilityResponse,
  PublicSlotInfo,
  SalonService,
  SalonSettings,
  SlotHold,
  SlotState,
  UpdateBookingPayload,
  WhatsAppDispatchStatus,
} from "@/types/booking";

export const ACTIVE_HOLDING_STATUSES: BookingStatus[] = [
  "Pending",
  "Confirmed",
  "In Service",
];

const HOLD_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface LocalStoreSchema {
  nextSequence: number;
  bookings: BookingRecord[];
  clients: ClientRecord[];
  services: SalonService[];
  blockedSlots: BlockedSlot[];
  holds: SlotHold[];
  availabilityConfig: AvailabilityConfig;
  settings: SalonSettings;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "vetri-db.json");

// Serialize local JSON mutations to eliminate race conditions / double bookings
let writeQueue: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function getStorageMode(): "supabase" | "local_file" {
  return isSupabaseConfigured() ? "supabase" : "local_file";
}

function getSupabaseHeaders() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

function supabaseUrl(tablePath: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/+$/, "");
  return `${base}/rest/v1/${tablePath}`;
}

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

export function createDefaultSettings(): SalonSettings {
  return {
    salonName: salonConfig.brand.name,
    whatsappNumber: process.env.OWNER_WHATSAPP_NUMBER || SALON_WHATSAPP_NUMBER,
    phoneDisplay: salonConfig.contact.phoneDisplay,
    email: salonConfig.contact.email,
    addressLine1: salonConfig.contact.addressLine1,
    addressLine2: salonConfig.contact.addressLine2,
    openingHoursSummary: salonConfig.hours
      .map((h) => `${h.days}: ${h.time}`)
      .join(" | "),
    pendingAutoReleaseMinutes: 0, // off by default
    ownerEmail: getDefaultOwnerEmail(),
  };
}

function createDefaultServices(): SalonService[] {
  return salonConfig.services.map((s) => ({
    ...s,
    active: s.active ?? true,
  }));
}

function createInitialSeed(): LocalStoreSchema {
  const today = getTodayIST();
  const tomorrow = addDays(today, 1);
  const nowIso = new Date().toISOString();

  const clients: ClientRecord[] = [
    {
      id: "cli-ananya",
      name: "Ananya Krishnan",
      phone: "+919840112233",
      email: "ananya.k@example.com",
      gender: "Woman",
      preferredStylist: "Kavya Rajendran",
      notes: "Prefers warm caramel tones; mild herbal shampoo only.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "cli-praveen",
      name: "Praveen Kumar",
      phone: "+919884055441",
      gender: "Man",
      preferredStylist: "Vetriselvan K.",
      notes: "Low skin fade on sides, sensitive neck skin.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const bookings: BookingRecord[] = [
    {
      id: "VSS-1023",
      clientId: "cli-ananya",
      customerName: "Ananya Krishnan",
      phone: "+919840112233",
      email: "ananya.k@example.com",
      gender: "Woman",
      preferredStylist: "Kavya Rajendran",
      notes: "Looking for warm caramel dimension without heavy bleach.",
      serviceIds: ["hair-balayage"],
      serviceNames: ["Hand-Painted Balayage & Gloss"],
      totalPrice: 5800,
      totalDurationMinutes: 150,
      date: today,
      day: getDayName(today),
      time: "11:30 AM",
      endTime: "02:00 PM",
      status: "Confirmed",
      whatsappDispatchStatus: "click_to_chat",
      seenByAdmin: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      history: [
        {
          timestamp: nowIso,
          actor: "website",
          summary: "Appointment created",
        },
      ],
    },
    {
      id: "VSS-1024",
      clientId: "cli-praveen",
      customerName: "Praveen Kumar",
      phone: "+919884055441",
      gender: "Man",
      preferredStylist: "Vetriselvan K.",
      notes: "Wedding reception tomorrow evening.",
      serviceIds: ["men-cut-beard-duo"],
      serviceNames: ["The Vetri Gentleman’s Duo"],
      totalPrice: 800,
      totalDurationMinutes: 60,
      date: tomorrow,
      day: getDayName(tomorrow),
      time: "05:00 PM",
      endTime: "06:00 PM",
      status: "Pending",
      whatsappDispatchStatus: "click_to_chat",
      seenByAdmin: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      history: [
        {
          timestamp: nowIso,
          actor: "website",
          summary: "Appointment requested on website",
        },
      ],
    },
  ];

  return {
    nextSequence: 1025,
    bookings,
    clients,
    services: createDefaultServices(),
    blockedSlots: [
      {
        id: "blk-lunch-today",
        date: today,
        startTime: "01:00 PM",
        endTime: "01:30 PM",
        reason: "Team lunch & chair sanitisation",
        createdAt: nowIso,
      },
    ],
    holds: [],
    availabilityConfig: createDefaultAvailabilityConfig(),
    settings: createDefaultSettings(),
  };
}

/**
 * Ensures older `.data/vetri-db.json` files migrate smoothly with clients,
 * services, availabilityConfig, settings, normalized blocks, and booking endTime.
 */
function normalizeStore(raw: Partial<LocalStoreSchema>): {
  store: LocalStoreSchema;
  dirty: boolean;
} {
  let dirty = false;
  const defaultAvail = createDefaultAvailabilityConfig();
  const defaultSettings = createDefaultSettings();

  const availabilityConfig: AvailabilityConfig = raw.availabilityConfig
    ? {
        slotLengthMinutes: raw.availabilityConfig.slotLengthMinutes || 30,
        maxBookingsPerSlot: raw.availabilityConfig.maxBookingsPerSlot || 1,
        weeklyHours: {
          ...defaultAvail.weeklyHours,
          ...(raw.availabilityConfig.weeklyHours || {}),
        },
      }
    : (dirty = true, defaultAvail);

  const settings: SalonSettings = raw.settings
    ? { ...defaultSettings, ...raw.settings }
    : (dirty = true, defaultSettings);

  const services: SalonService[] =
    Array.isArray(raw.services) && raw.services.length > 0
      ? raw.services.map((s) => ({ ...s, active: s.active ?? true }))
      : (dirty = true, createDefaultServices());

  const clients: ClientRecord[] = Array.isArray(raw.clients)
    ? [...raw.clients]
    : (dirty = true, []);

  const rawBookings = Array.isArray(raw.bookings) ? raw.bookings : [];
  const bookings: BookingRecord[] = rawBookings.map((b) => {
    const startMin = timeToMinutes(b.time);
    const computedEnd =
      b.endTime ||
      (startMin !== null
        ? minutesToSlotTime(startMin + (b.totalDurationMinutes || 30))
        : undefined);
    if (!b.endTime && computedEnd) dirty = true;

    let clientId = b.clientId;
    if (!clientId) {
      const normalized = normalizeIndianPhone(b.phone) || b.phone;
      let match = clients.find((c) => c.phone === normalized);
      if (!match) {
        match = {
          id: `cli-${crypto.randomBytes(4).toString("hex")}`,
          name: b.customerName,
          phone: normalized,
          email: b.email,
          gender: b.gender,
          preferredStylist: b.preferredStylist,
          notes: "",
          createdAt: b.createdAt || new Date().toISOString(),
          updatedAt: b.updatedAt || new Date().toISOString(),
        };
        clients.push(match);
      }
      clientId = match.id;
      dirty = true;
    }

    return {
      ...b,
      endTime: computedEnd,
      clientId,
      seenByAdmin: b.seenByAdmin ?? true,
      history:
        Array.isArray(b.history) && b.history.length > 0
          ? b.history
          : [
              {
                timestamp: b.createdAt || new Date().toISOString(),
                actor: "website",
                summary: "Appointment created",
              },
            ],
    };
  });

  const rawBlocks = (
    Array.isArray(raw.blockedSlots) ? raw.blockedSlots : []
  ) as Array<
    Partial<BlockedSlot> & {
      id: string;
      date: string;
      reason?: string;
      createdAt: string;
      time?: string | null;
    }
  >;
  const blockedSlots: BlockedSlot[] = rawBlocks.map((blk) => {
    if ("startTime" in blk && blk.startTime !== undefined) {
      return {
        id: blk.id,
        date: blk.date,
        startTime: blk.startTime,
        endTime: blk.endTime ?? null,
        reason: blk.reason || "Blocked slot",
        createdAt: blk.createdAt,
      };
    }
    dirty = true;
    const legacyTime = blk.time ?? null;
    if (!legacyTime) {
      return {
        id: blk.id,
        date: blk.date,
        startTime: null,
        endTime: null,
        reason: blk.reason || "Salon holiday",
        createdAt: blk.createdAt,
      };
    }
    const startMin = timeToMinutes(legacyTime);
    return {
      id: blk.id,
      date: blk.date,
      startTime: legacyTime,
      endTime:
        startMin !== null
          ? minutesToSlotTime(startMin + availabilityConfig.slotLengthMinutes)
          : legacyTime,
      reason: blk.reason || "Blocked slot",
      createdAt: blk.createdAt,
    };
  });

  // Prune expired holds
  const nowMs = Date.now();
  const rawHolds = Array.isArray(raw.holds) ? raw.holds : [];
  const holds = rawHolds.filter((h) => new Date(h.expiresAt).getTime() > nowMs);
  if (holds.length !== rawHolds.length) dirty = true;

  // Apply optional pending auto-release if configured (> 0)
  const autoReleaseMins = settings.pendingAutoReleaseMinutes || 0;
  if (autoReleaseMins > 0) {
    const cutoffMs = nowMs - autoReleaseMins * 60 * 1000;
    const nowIso = new Date().toISOString();
    for (const b of bookings) {
      if (
        b.status === "Pending" &&
        new Date(b.createdAt).getTime() < cutoffMs
      ) {
        b.status = "Cancelled";
        b.updatedAt = nowIso;
        b.history = [
          ...(b.history || []),
          {
            timestamp: nowIso,
            actor: "owner",
            summary: `Auto-released after ${autoReleaseMins} mins without confirmation`,
          },
        ];
        dirty = true;
      }
    }
  }

  return {
    store: {
      nextSequence: Math.max(1001, raw.nextSequence || 1001),
      bookings,
      clients,
      services,
      blockedSlots,
      holds,
      availabilityConfig,
      settings,
    },
    dirty,
  };
}

async function readLocalStore(): Promise<LocalStoreSchema> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const rawText = await fs.readFile(DATA_FILE, "utf8");
      const cleanText = rawText.replace(/^\uFEFF/, "");
      const parsed = JSON.parse(cleanText) as Partial<LocalStoreSchema>;
      const { store, dirty } = normalizeStore(parsed);
      if (dirty) {
        await writeLocalStore(store);
      }
      return store;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "ENOENT") {
        const seed = createInitialSeed();
        await fs.mkdir(DATA_DIR, { recursive: true });
        await writeLocalStore(seed);
        return seed;
      }
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 25));
        continue;
      }
      throw err;
    }
  }
  throw new Error("Unable to read local datastore.");
}

async function writeLocalStore(store: LocalStoreSchema): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DATA_FILE}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(store, null, 2), "utf8");
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await fs.rename(tmpFile, DATA_FILE);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if ((code === "EPERM" || code === "EBUSY") && attempt < 4) {
        await new Promise((r) => setTimeout(r, 20));
        continue;
      }
      await fs.unlink(tmpFile).catch(() => {});
      throw err;
    }
  }
}

// ---------- SHARED SLOT COMPUTATION ----------

function getCoveredSlotTimes(
  startTime: string,
  durationMinutes: number,
  slotLengthMinutes: number,
  daySlots: string[]
): string[] {
  const startMin = timeToMinutes(startTime);
  if (startMin === null) return [];
  const endMin = startMin + Math.max(slotLengthMinutes, durationMinutes);
  return daySlots.filter((slot) => {
    const sMin = timeToMinutes(slot);
    if (sMin === null) return false;
    return intervalsOverlap(sMin, sMin + slotLengthMinutes, startMin, endMin);
  });
}

function isBlockCoveringInterval(
  block: BlockedSlot,
  slotStartMin: number,
  slotEndMin: number,
  slotLengthMinutes: number
): boolean {
  if (!block.startTime) return true; // full day
  const bStart = timeToMinutes(block.startTime);
  if (bStart === null) return false;
  const bEndRaw = block.endTime ? timeToMinutes(block.endTime) : null;
  const bEnd =
    bEndRaw !== null && bEndRaw > bStart ? bEndRaw : bStart + slotLengthMinutes;
  return intervalsOverlap(slotStartMin, slotEndMin, bStart, bEnd);
}

function computeAvailability(params: {
  date: string;
  bookings: BookingRecord[];
  blockedSlots: BlockedSlot[];
  holds: SlotHold[];
  availabilityConfig: AvailabilityConfig;
  excludeBookingId?: string;
  excludeHoldToken?: string;
}): PublicAvailabilityResponse {
  const {
    date,
    bookings,
    blockedSlots,
    holds,
    availabilityConfig,
    excludeBookingId,
    excludeHoldToken,
  } = params;

  const day = getDayName(date) as DayOfWeek;
  const dayHours = availabilityConfig.weeklyHours[day] || {
    enabled: true,
    openTime: "10:00 AM",
    closeTime: "08:30 PM",
  };
  const slotLength = Math.max(15, availabilityConfig.slotLengthMinutes || 30);
  const capacity = Math.max(1, availabilityConfig.maxBookingsPerSlot || 1);

  const blocksForDate = blockedSlots.filter((b) => b.date === date);
  const fullDay = blocksForDate.find((b) => !b.startTime);

  const todayIST = getTodayIST();
  const currentISTMins = getCurrentISTMinutes();
  const isPastDay = date < todayIST;
  const isToday = date === todayIST;

  const slotStrings = dayHours.enabled
    ? generateSlotsForHours(dayHours.openTime, dayHours.closeTime, slotLength)
    : [];

  const activeBookings = bookings.filter(
    (b) =>
      b.date === date &&
      b.id !== excludeBookingId &&
      ACTIVE_HOLDING_STATUSES.includes(b.status)
  );

  const nowMs = Date.now();
  const activeHolds = holds.filter(
    (h) =>
      h.date === date &&
      h.token !== excludeHoldToken &&
      new Date(h.expiresAt).getTime() > nowMs
  );

  const slots: PublicSlotInfo[] = slotStrings.map((slotTime) => {
    const sStart = timeToMinutes(slotTime)!;
    const sEnd = sStart + slotLength;

    const overlappingBookings = activeBookings.filter((b) => {
      const bStart = timeToMinutes(b.time);
      if (bStart === null) return false;
      const bEnd = bStart + Math.max(slotLength, b.totalDurationMinutes || slotLength);
      return intervalsOverlap(sStart, sEnd, bStart, bEnd);
    });

    const overlappingHolds = activeHolds.filter((h) => {
      const hStart = timeToMinutes(h.time);
      if (hStart === null) return false;
      const hEnd = hStart + Math.max(slotLength, h.durationMinutes || slotLength);
      return intervalsOverlap(sStart, sEnd, hStart, hEnd);
    });

    const totalOccupancy = overlappingBookings.length + overlappingHolds.length;

    const blockingEntry = blocksForDate.find((blk) =>
      isBlockCoveringInterval(blk, sStart, sEnd, slotLength)
    );

    let state: SlotState = "available";
    let available = true;
    let reason: string | undefined;

    if (isPastDay || (isToday && sStart <= currentISTMins)) {
      state = "past";
      available = false;
      reason = "Time already passed";
    } else if (!dayHours.enabled || fullDay || blockingEntry) {
      state = "blocked";
      available = false;
      reason = fullDay?.reason || blockingEntry?.reason || "Blocked by salon";
    } else if (totalOccupancy >= capacity) {
      available = false;
      if (overlappingBookings.some((b) => b.status === "In Service")) {
        state = "in_service";
        reason = "In Service";
      } else if (
        overlappingBookings.length === 0 &&
        overlappingHolds.length > 0
      ) {
        state = "held";
        reason = "Temporarily held in checkout";
      } else {
        state = "booked";
        reason = "Booked";
      }
    }

    return {
      time: slotTime,
      state,
      available,
      bookedCount: totalOccupancy,
      capacity,
      reason,
    };
  });

  const bookedTimes = slots
    .filter(
      (s) =>
        s.state === "booked" ||
        s.state === "in_service" ||
        s.state === "held"
    )
    .map((s) => s.time);

  const blockedTimes = slots
    .filter((s) => s.state === "blocked")
    .map((s) => ({ time: s.time, reason: s.reason || "Blocked" }));

  return {
    date,
    day,
    isClosedDay: !dayHours.enabled,
    isFullDayBlocked: Boolean(fullDay),
    fullDayReason: fullDay?.reason,
    slotLengthMinutes: slotLength,
    maxBookingsPerSlot: capacity,
    openTime: dayHours.openTime,
    closeTime: dayHours.closeTime,
    slots,
    bookedTimes,
    blockedTimes,
  };
}

function validateBookingSlotFits(params: {
  date: string;
  startTime: string;
  durationMinutes: number;
  bookings: BookingRecord[];
  blockedSlots: BlockedSlot[];
  holds: SlotHold[];
  availabilityConfig: AvailabilityConfig;
  excludeBookingId?: string;
  excludeHoldToken?: string;
  allowPast?: boolean;
}): { endTime: string; coveredSlots: string[] } {
  const {
    date,
    startTime,
    durationMinutes,
    bookings,
    blockedSlots,
    holds,
    availabilityConfig,
    excludeBookingId,
    excludeHoldToken,
    allowPast = false,
  } = params;

  const day = getDayName(date) as DayOfWeek;
  const dayHours = availabilityConfig.weeklyHours[day];
  if (!dayHours || !dayHours.enabled) {
    throw new SlotConflictError(
      `The salon is closed on ${day}s. Please pick another date.`
    );
  }

  const openMin = timeToMinutes(dayHours.openTime);
  const closeMin = timeToMinutes(dayHours.closeTime);
  const startMin = timeToMinutes(startTime);
  const slotLength = Math.max(15, availabilityConfig.slotLengthMinutes || 30);

  if (openMin === null || closeMin === null || startMin === null) {
    throw new Error("Please select a valid appointment time.");
  }

  const totalDuration = Math.max(slotLength, durationMinutes || slotLength);
  const endMin = startMin + totalDuration;

  if (startMin < openMin || endMin > closeMin) {
    throw new SlotConflictError(
      `Selected service duration (${totalDuration} mins) extends past closing time (${dayHours.closeTime}). Please choose an earlier slot.`
    );
  }

  if (!allowPast) {
    const todayIST = getTodayIST();
    if (date < todayIST) {
      throw new SlotConflictError("Past dates cannot be booked.");
    }
    if (date === todayIST && startMin <= getCurrentISTMinutes()) {
      throw new SlotConflictError(
        "This time slot has already passed. Please choose an upcoming time."
      );
    }
  }

  const avail = computeAvailability({
    date,
    bookings,
    blockedSlots,
    holds,
    availabilityConfig,
    excludeBookingId,
    excludeHoldToken,
  });

  if (avail.isFullDayBlocked) {
    throw new SlotConflictError(
      avail.fullDayReason ||
        "This date is closed for appointments. Please choose another date."
    );
  }

  const daySlots = avail.slots.map((s) => s.time);
  const coveredSlots = getCoveredSlotTimes(
    startTime,
    totalDuration,
    slotLength,
    daySlots
  );

  if (coveredSlots.length === 0) {
    throw new SlotConflictError("Please choose a valid appointment time slot.");
  }

  for (const slotLabel of coveredSlots) {
    const slotInfo = avail.slots.find((s) => s.time === slotLabel);
    if (!slotInfo) continue;

    if (slotInfo.state === "blocked") {
      throw new SlotConflictError(
        slotInfo.reason ||
          "Part of this time range is blocked by the salon. Please choose another slot."
      );
    }
    if (slotInfo.state === "past" && !allowPast) {
      throw new SlotConflictError(
        "This time slot has already passed. Please choose an upcoming slot."
      );
    }
    if (slotInfo.bookedCount >= avail.maxBookingsPerSlot) {
      throw new SlotConflictError(
        "Sorry, this slot was just booked. Please choose another time."
      );
    }
  }

  return {
    endTime: minutesToSlotTime(endMin),
    coveredSlots,
  };
}

// ---------- SUPABASE ROW MAPPING & HELPERS ----------

interface SupabaseBookingRow {
  id: string;
  client_id: string | null;
  customer_name: string;
  phone: string;
  email: string | null;
  gender: BookingRecord["gender"];
  preferred_stylist: string | null;
  notes: string | null;
  internal_notes: string | null;
  service_ids: string[];
  service_names: string[];
  total_price: number;
  total_duration_minutes: number;
  booking_date: string;
  booking_day: string;
  booking_time: string;
  end_time: string | null;
  status: BookingStatus;
  whatsapp_dispatch_status: WhatsAppDispatchStatus;
  seen_by_admin: boolean | null;
  history: BookingHistoryEntry[] | null;
  created_at: string;
  updated_at: string;
}

function mapSupabaseBooking(row: SupabaseBookingRow): BookingRecord {
  return {
    id: row.id,
    clientId: row.client_id || undefined,
    customerName: row.customer_name,
    phone: row.phone,
    email: row.email || undefined,
    gender: row.gender,
    preferredStylist: row.preferred_stylist || undefined,
    notes: row.notes || undefined,
    internalNotes: row.internal_notes || undefined,
    serviceIds: row.service_ids || [],
    serviceNames: row.service_names || [],
    totalPrice: row.total_price,
    totalDurationMinutes: row.total_duration_minutes,
    date: row.booking_date,
    day: row.booking_day,
    time: row.booking_time,
    endTime: row.end_time || undefined,
    status: row.status,
    whatsappDispatchStatus: row.whatsapp_dispatch_status,
    seenByAdmin: row.seen_by_admin ?? true,
    history: row.history || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface SupabaseBlockedRow {
  id: string;
  block_date: string;
  start_time: string | null;
  end_time: string | null;
  reason: string;
  created_at: string;
}

function mapSupabaseBlocked(row: SupabaseBlockedRow): BlockedSlot {
  return {
    id: row.id,
    date: row.block_date,
    startTime: row.start_time,
    endTime: row.end_time,
    reason: row.reason,
    createdAt: row.created_at,
  };
}

interface SupabaseClientRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  gender: BookingRecord["gender"];
  preferred_stylist: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

function mapSupabaseClient(row: SupabaseClientRow): ClientRecord {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email || undefined,
    gender: row.gender,
    preferredStylist: row.preferred_stylist || undefined,
    notes: row.notes || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface SupabaseServiceRow {
  id: string;
  name: string;
  category: SalonService["category"];
  price: number;
  duration_minutes: number;
  description: string;
  featured: boolean;
  active: boolean;
  sort_order: number;
}

function mapSupabaseService(row: SupabaseServiceRow): SalonService {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    price: row.price,
    durationMinutes: row.duration_minutes,
    description: row.description,
    featured: row.featured,
    active: row.active,
  };
}

async function getSupabaseAppState<T>(key: string, fallback: T): Promise<T> {
  const res = await fetch(
    supabaseUrl(`salon_app_state?key=eq.${encodeURIComponent(key)}&select=value`),
    { headers: getSupabaseHeaders(), cache: "no-store" }
  );
  if (!res.ok) return fallback;
  const rows = (await res.json()) as { value: T }[];
  return rows[0]?.value ?? fallback;
}

async function setSupabaseAppState<T>(key: string, value: T): Promise<void> {
  await fetch(supabaseUrl("salon_app_state"), {
    method: "POST",
    headers: {
      ...getSupabaseHeaders(),
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify({
      key,
      value,
      updated_at: new Date().toISOString(),
    }),
  });
}

async function loadSupabaseServices(): Promise<SalonService[]> {
  const res = await fetch(
    supabaseUrl("services?order=sort_order.asc,name.asc"),
    { headers: getSupabaseHeaders(), cache: "no-store" }
  );
  if (!res.ok) return createDefaultServices();
  const rows = (await res.json()) as SupabaseServiceRow[];
  if (rows.length === 0) {
    const defaults = createDefaultServices();
    await fetch(supabaseUrl("services"), {
      method: "POST",
      headers: getSupabaseHeaders(),
      body: JSON.stringify(
        defaults.map((s, idx) => ({
          id: s.id,
          name: s.name,
          category: s.category,
          price: s.price,
          duration_minutes: s.durationMinutes,
          description: s.description,
          featured: Boolean(s.featured),
          active: s.active ?? true,
          sort_order: idx,
        }))
      ),
    });
    return defaults;
  }
  return rows.map(mapSupabaseService);
}

// ---------- ERRORS ----------

export class SlotConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SlotConflictError";
  }
}

// ---------- PUBLIC QUERIES ----------

export async function getAvailabilityForDate(
  date: string,
  options?: { excludeBookingId?: string; excludeHoldToken?: string }
): Promise<PublicAvailabilityResponse> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Invalid date format. Expected YYYY-MM-DD.");
  }

  if (isSupabaseConfigured()) {
    const [bRes, blkRes, hRes, availCfg] = await Promise.all([
      fetch(
        supabaseUrl(
          `bookings?booking_date=eq.${encodeURIComponent(date)}&status=in.(Pending,Confirmed,"In Service")&select=*`
        ),
        { headers: getSupabaseHeaders(), cache: "no-store" }
      ),
      fetch(
        supabaseUrl(
          `blocked_slots?block_date=eq.${encodeURIComponent(date)}&select=*`
        ),
        { headers: getSupabaseHeaders(), cache: "no-store" }
      ),
      fetch(
        supabaseUrl(
          `slot_holds?hold_date=eq.${encodeURIComponent(date)}&select=*`
        ),
        { headers: getSupabaseHeaders(), cache: "no-store" }
      ),
      getSupabaseAppState<AvailabilityConfig>(
        "availability_config",
        createDefaultAvailabilityConfig()
      ),
    ]);
    if (!bRes.ok || !blkRes.ok) {
      throw new Error("Failed to fetch availability from Supabase.");
    }
    const bRows = (await bRes.json()) as SupabaseBookingRow[];
    const blkRows = (await blkRes.json()) as SupabaseBlockedRow[];
    const hRows = hRes.ok
      ? ((await hRes.json()) as {
          token: string;
          hold_date: string;
          hold_time: string;
          duration_minutes: number;
          expires_at: string;
          created_at: string;
        }[])
      : [];
    return computeAvailability({
      date,
      bookings: bRows.map(mapSupabaseBooking),
      blockedSlots: blkRows.map(mapSupabaseBlocked),
      holds: hRows.map((h) => ({
        token: h.token,
        date: h.hold_date,
        time: h.hold_time,
        durationMinutes: h.duration_minutes,
        expiresAt: h.expires_at,
        createdAt: h.created_at,
      })),
      availabilityConfig: availCfg,
      excludeBookingId: options?.excludeBookingId,
      excludeHoldToken: options?.excludeHoldToken,
    });
  }

  const store = await readLocalStore();
  return computeAvailability({
    date,
    bookings: store.bookings,
    blockedSlots: store.blockedSlots,
    holds: store.holds,
    availabilityConfig: store.availabilityConfig,
    excludeBookingId: options?.excludeBookingId,
    excludeHoldToken: options?.excludeHoldToken,
  });
}

export async function listPublicServicesAndInfo(): Promise<{
  services: SalonService[];
  settings: Omit<SalonSettings, "ownerPasswordHash" | "ownerEmail">;
  availabilityConfig: AvailabilityConfig;
}> {
  if (isSupabaseConfigured()) {
    const [services, settings, availabilityConfig] = await Promise.all([
      loadSupabaseServices(),
      getSupabaseAppState<SalonSettings>("salon_settings", createDefaultSettings()),
      getSupabaseAppState<AvailabilityConfig>(
        "availability_config",
        createDefaultAvailabilityConfig()
      ),
    ]);
    const { ownerPasswordHash: _ph, ownerEmail: _oe, ...publicSettings } =
      settings;
    void _ph;
    void _oe;
    return {
      services: services.filter((s) => s.active !== false),
      settings: publicSettings,
      availabilityConfig,
    };
  }

  const store = await readLocalStore();
  const { ownerPasswordHash: _ph, ownerEmail: _oe, ...publicSettings } =
    store.settings;
  void _ph;
  void _oe;
  return {
    services: store.services.filter((s) => s.active !== false),
    settings: publicSettings,
    availabilityConfig: store.availabilityConfig,
  };
}

// ---------- CHECKOUT HOLDS (OPTIONAL 5-MIN STEP 4 HOLD) ----------

export async function createOrRefreshSlotHold(input: {
  token?: string;
  date: string;
  time: string;
  durationMinutes: number;
}): Promise<SlotHold> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error("Invalid date.");
  }
  const token = input.token || `hold-${crypto.randomBytes(8).toString("hex")}`;
  const now = Date.now();
  const expiresAt = new Date(now + HOLD_TTL_MS).toISOString();
  const createdAt = new Date(now).toISOString();

  if (isSupabaseConfigured()) {
    const avail = await getAvailabilityForDate(input.date, {
      excludeHoldToken: token,
    });
    const slots = getCoveredSlotTimes(
      input.time,
      input.durationMinutes,
      avail.slotLengthMinutes,
      avail.slots.map((s) => s.time)
    );
    for (const s of slots) {
      const info = avail.slots.find((item) => item.time === s);
      if (!info || !info.available) {
        throw new SlotConflictError(
          "Sorry, this slot was just booked. Please choose another time."
        );
      }
    }
    const hold: SlotHold = {
      token,
      date: input.date,
      time: input.time,
      durationMinutes: input.durationMinutes,
      expiresAt,
      createdAt,
    };
    await fetch(supabaseUrl("slot_holds"), {
      method: "POST",
      headers: {
        ...getSupabaseHeaders(),
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify({
        token: hold.token,
        hold_date: hold.date,
        hold_time: hold.time,
        duration_minutes: hold.durationMinutes,
        expires_at: hold.expiresAt,
        created_at: hold.createdAt,
      }),
    });
    emitRealtimeEvent({ type: "availability_changed", date: input.date });
    return hold;
  }

  return withLock(async () => {
    const store = await readLocalStore();
    validateBookingSlotFits({
      date: input.date,
      startTime: input.time,
      durationMinutes: input.durationMinutes,
      bookings: store.bookings,
      blockedSlots: store.blockedSlots,
      holds: store.holds,
      availabilityConfig: store.availabilityConfig,
      excludeHoldToken: token,
    });

    const hold: SlotHold = {
      token,
      date: input.date,
      time: input.time,
      durationMinutes: input.durationMinutes,
      expiresAt,
      createdAt,
    };
    store.holds = store.holds.filter((h) => h.token !== token);
    store.holds.push(hold);
    await writeLocalStore(store);
    emitRealtimeEvent({ type: "availability_changed", date: input.date });
    return hold;
  });
}

export async function releaseSlotHold(token: string): Promise<void> {
  if (!token) return;
  if (isSupabaseConfigured()) {
    const res = await fetch(
      supabaseUrl(`slot_holds?token=eq.${encodeURIComponent(token)}&select=hold_date`),
      { method: "DELETE", headers: { ...getSupabaseHeaders(), Prefer: "return=representation" } }
    );
    const rows = res.ok ? ((await res.json()) as { hold_date: string }[]) : [];
    emitRealtimeEvent({
      type: "availability_changed",
      date: rows[0]?.hold_date,
    });
    return;
  }

  await withLock(async () => {
    const store = await readLocalStore();
    const target = store.holds.find((h) => h.token === token);
    if (!target) return;
    store.holds = store.holds.filter((h) => h.token !== token);
    await writeLocalStore(store);
    emitRealtimeEvent({ type: "availability_changed", date: target.date });
  });
}

// ---------- CLIENT UPSERT HELPER ----------

function upsertClientInMemory(
  clients: ClientRecord[],
  input: {
    name: string;
    phone: string;
    email?: string;
    gender: BookingRecord["gender"];
    preferredStylist?: string;
  },
  nowIso: string
): ClientRecord {
  const existing = clients.find((c) => c.phone === input.phone);
  if (existing) {
    if (!existing.email && input.email) existing.email = input.email;
    if (!existing.preferredStylist && input.preferredStylist) {
      existing.preferredStylist = input.preferredStylist;
    }
    existing.updatedAt = nowIso;
    return existing;
  }
  const created: ClientRecord = {
    id: `cli-${crypto.randomBytes(5).toString("hex")}`,
    name: input.name,
    phone: input.phone,
    email: input.email,
    gender: input.gender,
    preferredStylist: input.preferredStylist,
    notes: "",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  clients.unshift(created);
  return created;
}

// ---------- BOOKINGS CRUD ----------

export async function createBooking(
  payload: CreateBookingPayload,
  options?: { actor?: "website" | "owner" }
): Promise<BookingRecord> {
  const actor = options?.actor || "website";
  const name = payload.customerName.trim();
  if (name.length < 2) {
    throw new Error("Please enter your full name.");
  }

  const normalizedPhone = normalizeIndianPhone(payload.phone);
  if (!normalizedPhone) {
    throw new Error(
      "Please enter a valid 10-digit Indian mobile number (+91)."
    );
  }

  if (payload.email && payload.email.trim().length > 0) {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email.trim());
    if (!emailOk) {
      throw new Error("Please enter a valid email address or leave it blank.");
    }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.date)) {
    throw new Error("Please pick a valid appointment date.");
  }
  if (actor === "website" && payload.date < getTodayIST()) {
    throw new SlotConflictError("Past dates cannot be booked.");
  }

  const normalizedTime =
    timeToMinutes(payload.time) !== null
      ? minutesToSlotTime(timeToMinutes(payload.time)!)
      : payload.time;

  const nowIso = new Date().toISOString();
  const day = getDayName(payload.date);
  const initialStatus: BookingStatus =
    actor === "owner" && payload.status ? payload.status : "Pending";

  if (isSupabaseConfigured()) {
    const [services, availCfg, bRes, blkRes, hRes] = await Promise.all([
      loadSupabaseServices(),
      getSupabaseAppState<AvailabilityConfig>(
        "availability_config",
        createDefaultAvailabilityConfig()
      ),
      fetch(
        supabaseUrl(
          `bookings?booking_date=eq.${encodeURIComponent(payload.date)}&status=in.(Pending,Confirmed,"In Service")&select=*`
        ),
        { headers: getSupabaseHeaders(), cache: "no-store" }
      ),
      fetch(
        supabaseUrl(
          `blocked_slots?block_date=eq.${encodeURIComponent(payload.date)}&select=*`
        ),
        { headers: getSupabaseHeaders(), cache: "no-store" }
      ),
      fetch(
        supabaseUrl(
          `slot_holds?hold_date=eq.${encodeURIComponent(payload.date)}&select=*`
        ),
        { headers: getSupabaseHeaders(), cache: "no-store" }
      ),
    ]);

    const selectedServices = services.filter(
      (s) =>
        payload.serviceIds.includes(s.id) &&
        (actor === "owner" || s.active !== false)
    );
    if (selectedServices.length === 0) {
      throw new Error("Please select at least one salon service.");
    }

    const totalPrice = selectedServices.reduce((sum, s) => sum + s.price, 0);
    const totalDurationMinutes = selectedServices.reduce(
      (sum, s) => sum + s.durationMinutes,
      0
    );

    const existingBookings = bRes.ok
      ? ((await bRes.json()) as SupabaseBookingRow[]).map(mapSupabaseBooking)
      : [];
    const existingBlocks = blkRes.ok
      ? ((await blkRes.json()) as SupabaseBlockedRow[]).map(mapSupabaseBlocked)
      : [];
    const existingHolds = hRes.ok
      ? ((await hRes.json()) as {
          token: string;
          hold_date: string;
          hold_time: string;
          duration_minutes: number;
          expires_at: string;
          created_at: string;
        }[]).map((h) => ({
          token: h.token,
          date: h.hold_date,
          time: h.hold_time,
          durationMinutes: h.duration_minutes,
          expiresAt: h.expires_at,
          createdAt: h.created_at,
        }))
      : [];

    const { endTime, coveredSlots } = validateBookingSlotFits({
      date: payload.date,
      startTime: normalizedTime,
      durationMinutes: totalDurationMinutes,
      bookings: existingBookings,
      blockedSlots: existingBlocks,
      holds: existingHolds,
      availabilityConfig: availCfg,
      excludeHoldToken: payload.holdToken,
      allowPast: actor === "owner",
    });

    // Upsert client matched by phone
    const cLookup = await fetch(
      supabaseUrl(`clients?phone=eq.${encodeURIComponent(normalizedPhone)}`),
      { headers: getSupabaseHeaders(), cache: "no-store" }
    );
    const foundClients = cLookup.ok
      ? ((await cLookup.json()) as SupabaseClientRow[])
      : [];
    let clientId: string;
    if (foundClients[0]) {
      clientId = foundClients[0].id;
    } else {
      clientId = `cli-${crypto.randomBytes(5).toString("hex")}`;
      await fetch(supabaseUrl("clients"), {
        method: "POST",
        headers: getSupabaseHeaders(),
        body: JSON.stringify({
          id: clientId,
          name,
          phone: normalizedPhone,
          email: payload.email?.trim() || null,
          gender: payload.gender,
          preferred_stylist: payload.preferredStylist?.trim() || null,
          notes: "",
          created_at: nowIso,
          updated_at: nowIso,
        }),
      });
    }

    const seq = await getSupabaseAppState<number>("next_sequence", 1001);
    const bookingId = `VSS-${seq}`;
    await setSupabaseAppState("next_sequence", seq + 1);

    const history: BookingHistoryEntry[] = [
      {
        timestamp: nowIso,
        actor,
        summary:
          actor === "owner"
            ? "Walk-in / phone booking created by owner"
            : "Booking requested on website",
      },
    ];

    const row: SupabaseBookingRow = {
      id: bookingId,
      client_id: clientId,
      customer_name: name,
      phone: normalizedPhone,
      email: payload.email?.trim() || null,
      gender: payload.gender,
      preferred_stylist: payload.preferredStylist?.trim() || null,
      notes: payload.notes?.trim() || null,
      internal_notes: payload.internalNotes?.trim() || null,
      service_ids: selectedServices.map((s) => s.id),
      service_names: selectedServices.map((s) => s.name),
      total_price: totalPrice,
      total_duration_minutes: totalDurationMinutes,
      booking_date: payload.date,
      booking_day: day,
      booking_time: normalizedTime,
      end_time: endTime,
      status: initialStatus,
      whatsapp_dispatch_status: "click_to_chat",
      seen_by_admin: actor === "owner",
      history,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const insertRes = await fetch(supabaseUrl("bookings"), {
      method: "POST",
      headers: { ...getSupabaseHeaders(), Prefer: "return=representation" },
      body: JSON.stringify(row),
    });

    if (!insertRes.ok) {
      throw new Error(`Unable to save booking (${insertRes.status}).`);
    }

    // Lock all covered slots atomically in booking_slots
    if (ACTIVE_HOLDING_STATUSES.includes(initialStatus)) {
      const slotRows: {
        booking_date: string;
        slot_time: string;
        seat_no: number;
        booking_id: string;
      }[] = [];
      for (const sTime of coveredSlots) {
        // Determine first available seat_no (1..maxBookingsPerSlot)
        const takenRes = await fetch(
          supabaseUrl(
            `booking_slots?booking_date=eq.${encodeURIComponent(payload.date)}&slot_time=eq.${encodeURIComponent(sTime)}&select=seat_no`
          ),
          { headers: getSupabaseHeaders(), cache: "no-store" }
        );
        const takenRows = takenRes.ok
          ? ((await takenRes.json()) as { seat_no: number }[])
          : [];
        const takenSet = new Set(takenRows.map((r) => r.seat_no));
        let chosenSeat = 0;
        for (let seat = 1; seat <= availCfg.maxBookingsPerSlot; seat++) {
          if (!takenSet.has(seat)) {
            chosenSeat = seat;
            break;
          }
        }
        if (chosenSeat === 0) {
          await fetch(supabaseUrl(`bookings?id=eq.${encodeURIComponent(bookingId)}`), {
            method: "DELETE",
            headers: getSupabaseHeaders(),
          });
          throw new SlotConflictError(
            "Sorry, this slot was just booked. Please choose another time."
          );
        }
        slotRows.push({
          booking_date: payload.date,
          slot_time: sTime,
          seat_no: chosenSeat,
          booking_id: bookingId,
        });
      }

      const lockRes = await fetch(supabaseUrl("booking_slots"), {
        method: "POST",
        headers: getSupabaseHeaders(),
        body: JSON.stringify(slotRows),
      });
      if (!lockRes.ok) {
        await fetch(supabaseUrl(`bookings?id=eq.${encodeURIComponent(bookingId)}`), {
          method: "DELETE",
          headers: getSupabaseHeaders(),
        });
        throw new SlotConflictError(
          "Sorry, this slot was just booked. Please choose another time."
        );
      }
    }

    if (payload.holdToken) {
      await fetch(
        supabaseUrl(`slot_holds?token=eq.${encodeURIComponent(payload.holdToken)}`),
        { method: "DELETE", headers: getSupabaseHeaders() }
      );
    }

    const inserted = (await insertRes.json()) as SupabaseBookingRow[];
    const created = mapSupabaseBooking(inserted[0]);
    emitRealtimeEvent({
      type: "booking_created",
      date: created.date,
      bookingId: created.id,
    });
    return created;
  }

  // Local JSON atomic lock
  return withLock(async () => {
    const store = await readLocalStore();

    const selectedServices = store.services.filter(
      (s) =>
        payload.serviceIds.includes(s.id) &&
        (actor === "owner" || s.active !== false)
    );
    if (selectedServices.length === 0) {
      throw new Error("Please select at least one salon service.");
    }

    const totalPrice = selectedServices.reduce((sum, s) => sum + s.price, 0);
    const totalDurationMinutes = selectedServices.reduce(
      (sum, s) => sum + s.durationMinutes,
      0
    );
    const serviceNames = selectedServices.map((s) => s.name);

    let endTime: string;
    if (ACTIVE_HOLDING_STATUSES.includes(initialStatus)) {
      const fit = validateBookingSlotFits({
        date: payload.date,
        startTime: normalizedTime,
        durationMinutes: totalDurationMinutes,
        bookings: store.bookings,
        blockedSlots: store.blockedSlots,
        holds: store.holds,
        availabilityConfig: store.availabilityConfig,
        excludeHoldToken: payload.holdToken,
        allowPast: actor === "owner",
      });
      endTime = fit.endTime;
    } else {
      const startMin = timeToMinutes(normalizedTime) ?? 600;
      endTime = minutesToSlotTime(startMin + totalDurationMinutes);
    }

    const client = upsertClientInMemory(
      store.clients,
      {
        name,
        phone: normalizedPhone,
        email: payload.email?.trim() || undefined,
        gender: payload.gender,
        preferredStylist: payload.preferredStylist?.trim() || undefined,
      },
      nowIso
    );

    const bookingId = `VSS-${store.nextSequence}`;
    store.nextSequence += 1;

    const record: BookingRecord = {
      id: bookingId,
      clientId: client.id,
      customerName: name,
      phone: normalizedPhone,
      email: payload.email?.trim() || undefined,
      gender: payload.gender,
      preferredStylist: payload.preferredStylist?.trim() || undefined,
      notes: payload.notes?.trim() || undefined,
      internalNotes: payload.internalNotes?.trim() || undefined,
      serviceIds: selectedServices.map((s) => s.id),
      serviceNames,
      totalPrice,
      totalDurationMinutes,
      date: payload.date,
      day,
      time: normalizedTime,
      endTime,
      status: initialStatus,
      whatsappDispatchStatus: "click_to_chat",
      seenByAdmin: actor === "owner",
      createdAt: nowIso,
      updatedAt: nowIso,
      history: [
        {
          timestamp: nowIso,
          actor,
          summary:
            actor === "owner"
              ? "Walk-in / phone booking created by owner"
              : "Booking requested on website",
        },
      ],
    };

    if (payload.holdToken) {
      store.holds = store.holds.filter((h) => h.token !== payload.holdToken);
    }

    store.bookings.unshift(record);
    await writeLocalStore(store);

    emitRealtimeEvent({
      type: "booking_created",
      date: record.date,
      bookingId: record.id,
    });
    return record;
  });
}

export async function updateBookingDispatchStatus(
  id: string,
  whatsappDispatchStatus: WhatsAppDispatchStatus
): Promise<void> {
  const nowIso = new Date().toISOString();
  if (isSupabaseConfigured()) {
    await fetch(supabaseUrl(`bookings?id=eq.${encodeURIComponent(id)}`), {
      method: "PATCH",
      headers: getSupabaseHeaders(),
      body: JSON.stringify({
        whatsapp_dispatch_status: whatsappDispatchStatus,
        updated_at: nowIso,
      }),
    });
    return;
  }

  await withLock(async () => {
    const store = await readLocalStore();
    const target = store.bookings.find((b) => b.id === id);
    if (target) {
      target.whatsappDispatchStatus = whatsappDispatchStatus;
      target.updatedAt = nowIso;
      await writeLocalStore(store);
    }
  });
}

export async function listBookings(): Promise<BookingRecord[]> {
  if (isSupabaseConfigured()) {
    const res = await fetch(
      supabaseUrl("bookings?order=booking_date.asc,booking_time.asc,created_at.desc"),
      { headers: getSupabaseHeaders(), cache: "no-store" }
    );
    if (!res.ok) throw new Error("Failed to load bookings.");
    const rows = (await res.json()) as SupabaseBookingRow[];
    return rows.map(mapSupabaseBooking);
  }

  const store = await readLocalStore();
  return [...store.bookings].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const mA = timeToMinutes(a.time) ?? 0;
    const mB = timeToMinutes(b.time) ?? 0;
    if (mA !== mB) return mA - mB;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export async function updateBooking(
  payload: UpdateBookingPayload
): Promise<{ booking: BookingRecord; rescheduled: boolean } | null> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const existingRes = await fetch(
      supabaseUrl(`bookings?id=eq.${encodeURIComponent(payload.id)}`),
      { headers: getSupabaseHeaders(), cache: "no-store" }
    );
    if (!existingRes.ok) throw new Error("Failed to locate booking.");
    const existingRows = (await existingRes.json()) as SupabaseBookingRow[];
    if (!existingRows[0]) return null;
    const current = mapSupabaseBooking(existingRows[0]);

    const services = await loadSupabaseServices();
    const availCfg = await getSupabaseAppState<AvailabilityConfig>(
      "availability_config",
      createDefaultAvailabilityConfig()
    );

    const nextServiceIds = payload.serviceIds ?? current.serviceIds;
    const chosenServices = services.filter((s) =>
      nextServiceIds.includes(s.id)
    );
    if (chosenServices.length === 0) {
      throw new Error("Please select at least one service.");
    }

    const nextDate = payload.date ?? current.date;
    const nextTimeRaw = payload.time ?? current.time;
    const nextTime =
      timeToMinutes(nextTimeRaw) !== null
        ? minutesToSlotTime(timeToMinutes(nextTimeRaw)!)
        : nextTimeRaw;
    const nextStatus = payload.status ?? current.status;
    const nextDuration = chosenServices.reduce(
      (sum, s) => sum + s.durationMinutes,
      0
    );
    const nextPrice = chosenServices.reduce((sum, s) => sum + s.price, 0);

    const slotChanged =
      nextDate !== current.date ||
      nextTime !== current.time ||
      nextDuration !== current.totalDurationMinutes ||
      (!ACTIVE_HOLDING_STATUSES.includes(current.status) &&
        ACTIVE_HOLDING_STATUSES.includes(nextStatus));

    let nextEndTime = current.endTime;
    let coveredSlots: string[] = [];

    if (ACTIVE_HOLDING_STATUSES.includes(nextStatus) && slotChanged) {
      const [bRes, blkRes, hRes] = await Promise.all([
        fetch(
          supabaseUrl(
            `bookings?booking_date=eq.${encodeURIComponent(nextDate)}&status=in.(Pending,Confirmed,"In Service")&select=*`
          ),
          { headers: getSupabaseHeaders(), cache: "no-store" }
        ),
        fetch(
          supabaseUrl(
            `blocked_slots?block_date=eq.${encodeURIComponent(nextDate)}&select=*`
          ),
          { headers: getSupabaseHeaders(), cache: "no-store" }
        ),
        fetch(
          supabaseUrl(
            `slot_holds?hold_date=eq.${encodeURIComponent(nextDate)}&select=*`
          ),
          { headers: getSupabaseHeaders(), cache: "no-store" }
        ),
      ]);
      const fit = validateBookingSlotFits({
        date: nextDate,
        startTime: nextTime,
        durationMinutes: nextDuration,
        bookings: bRes.ok
          ? ((await bRes.json()) as SupabaseBookingRow[]).map(mapSupabaseBooking)
          : [],
        blockedSlots: blkRes.ok
          ? ((await blkRes.json()) as SupabaseBlockedRow[]).map(mapSupabaseBlocked)
          : [],
        holds: hRes.ok
          ? ((await hRes.json()) as {
              token: string;
              hold_date: string;
              hold_time: string;
              duration_minutes: number;
              expires_at: string;
              created_at: string;
            }[]).map((h) => ({
              token: h.token,
              date: h.hold_date,
              time: h.hold_time,
              durationMinutes: h.duration_minutes,
              expiresAt: h.expires_at,
              createdAt: h.created_at,
            }))
          : [],
        availabilityConfig: availCfg,
        excludeBookingId: current.id,
        allowPast: true,
      });
      nextEndTime = fit.endTime;
      coveredSlots = fit.coveredSlots;
    } else {
      const startMin = timeToMinutes(nextTime) ?? 600;
      nextEndTime = minutesToSlotTime(startMin + nextDuration);
    }

    const changes: string[] = [];
    if (nextDate !== current.date) {
      changes.push(`Date: ${current.date} → ${nextDate}`);
    }
    if (nextTime !== current.time) {
      changes.push(`Time: ${current.time} → ${nextTime}`);
    }
    if (nextStatus !== current.status) {
      changes.push(`Status: ${current.status} → ${nextStatus}`);
    }
    if (
      JSON.stringify(nextServiceIds) !== JSON.stringify(current.serviceIds)
    ) {
      changes.push(
        `Services: ${current.serviceNames.join(", ")} → ${chosenServices.map((s) => s.name).join(", ")}`
      );
    }
    if (
      payload.preferredStylist !== undefined &&
      payload.preferredStylist !== (current.preferredStylist || "")
    ) {
      changes.push(
        `Stylist: ${current.preferredStylist || "Any"} → ${payload.preferredStylist || "Any"}`
      );
    }
    if (payload.notes !== undefined && payload.notes !== (current.notes || "")) {
      changes.push("Customer notes updated");
    }
    if (
      payload.internalNotes !== undefined &&
      payload.internalNotes !== (current.internalNotes || "")
    ) {
      changes.push("Internal notes updated");
    }

    const history = [...(current.history || [])];
    if (changes.length > 0) {
      history.push({
        timestamp: nowIso,
        actor: "owner",
        summary: changes.join(" · "),
        changes,
      });
    }

    // Release old booking_slots if status released or slot changed
    if (!ACTIVE_HOLDING_STATUSES.includes(nextStatus) || slotChanged) {
      await fetch(
        supabaseUrl(`booking_slots?booking_id=eq.${encodeURIComponent(current.id)}`),
        { method: "DELETE", headers: getSupabaseHeaders() }
      );
    }

    if (ACTIVE_HOLDING_STATUSES.includes(nextStatus) && slotChanged) {
      for (const sTime of coveredSlots) {
        const takenRes = await fetch(
          supabaseUrl(
            `booking_slots?booking_date=eq.${encodeURIComponent(nextDate)}&slot_time=eq.${encodeURIComponent(sTime)}&select=seat_no`
          ),
          { headers: getSupabaseHeaders(), cache: "no-store" }
        );
        const takenRows = takenRes.ok
          ? ((await takenRes.json()) as { seat_no: number }[])
          : [];
        const takenSet = new Set(takenRows.map((r) => r.seat_no));
        let seat = 0;
        for (let i = 1; i <= availCfg.maxBookingsPerSlot; i++) {
          if (!takenSet.has(i)) {
            seat = i;
            break;
          }
        }
        if (seat === 0) {
          throw new SlotConflictError(
            "Sorry, this slot was just booked. Please choose another time."
          );
        }
        const ins = await fetch(supabaseUrl("booking_slots"), {
          method: "POST",
          headers: getSupabaseHeaders(),
          body: JSON.stringify({
            booking_date: nextDate,
            slot_time: sTime,
            seat_no: seat,
            booking_id: current.id,
          }),
        });
        if (!ins.ok) {
          throw new SlotConflictError(
            "Sorry, this slot was just booked. Please choose another time."
          );
        }
      }
    }

    const patchBody: Record<string, unknown> = {
      service_ids: chosenServices.map((s) => s.id),
      service_names: chosenServices.map((s) => s.name),
      total_price: nextPrice,
      total_duration_minutes: nextDuration,
      booking_date: nextDate,
      booking_day: getDayName(nextDate),
      booking_time: nextTime,
      end_time: nextEndTime,
      status: nextStatus,
      preferred_stylist:
        payload.preferredStylist !== undefined
          ? payload.preferredStylist || null
          : current.preferredStylist || null,
      notes:
        payload.notes !== undefined
          ? payload.notes || null
          : current.notes || null,
      internal_notes:
        payload.internalNotes !== undefined
          ? payload.internalNotes || null
          : current.internalNotes || null,
      seen_by_admin: payload.seenByAdmin ?? true,
      history,
      updated_at: nowIso,
    };

    const res = await fetch(
      supabaseUrl(`bookings?id=eq.${encodeURIComponent(current.id)}`),
      {
        method: "PATCH",
        headers: { ...getSupabaseHeaders(), Prefer: "return=representation" },
        body: JSON.stringify(patchBody),
      }
    );
    if (!res.ok) throw new Error("Failed to update booking.");
    const rows = (await res.json()) as SupabaseBookingRow[];
    const updated = mapSupabaseBooking(rows[0]);
    const rescheduled =
      nextDate !== current.date || nextTime !== current.time;

    emitRealtimeEvent({
      type: "booking_updated",
      date: updated.date,
      bookingId: updated.id,
    });
    if (current.date !== updated.date) {
      emitRealtimeEvent({
        type: "availability_changed",
        date: current.date,
      });
    }
    return { booking: updated, rescheduled };
  }

  // Local JSON atomic update
  return withLock(async () => {
    const store = await readLocalStore();
    const booking = store.bookings.find((b) => b.id === payload.id);
    if (!booking) return null;

    const prevDate = booking.date;
    const prevTime = booking.time;
    const prevStatus = booking.status;

    const nextServiceIds = payload.serviceIds ?? booking.serviceIds;
    const chosenServices = store.services.filter((s) =>
      nextServiceIds.includes(s.id)
    );
    if (chosenServices.length === 0) {
      throw new Error("Please select at least one service.");
    }

    const nextDate = payload.date ?? booking.date;
    const nextTimeRaw = payload.time ?? booking.time;
    const nextTime =
      timeToMinutes(nextTimeRaw) !== null
        ? minutesToSlotTime(timeToMinutes(nextTimeRaw)!)
        : nextTimeRaw;
    const nextStatus = payload.status ?? booking.status;
    const nextDuration = chosenServices.reduce(
      (sum, s) => sum + s.durationMinutes,
      0
    );
    const nextPrice = chosenServices.reduce((sum, s) => sum + s.price, 0);

    const slotOrActiveChanged =
      nextDate !== prevDate ||
      nextTime !== prevTime ||
      nextDuration !== booking.totalDurationMinutes ||
      (!ACTIVE_HOLDING_STATUSES.includes(prevStatus) &&
        ACTIVE_HOLDING_STATUSES.includes(nextStatus));

    let nextEndTime: string;
    if (ACTIVE_HOLDING_STATUSES.includes(nextStatus) && slotOrActiveChanged) {
      const fit = validateBookingSlotFits({
        date: nextDate,
        startTime: nextTime,
        durationMinutes: nextDuration,
        bookings: store.bookings,
        blockedSlots: store.blockedSlots,
        holds: store.holds,
        availabilityConfig: store.availabilityConfig,
        excludeBookingId: booking.id,
        allowPast: true,
      });
      nextEndTime = fit.endTime;
    } else {
      const startMin = timeToMinutes(nextTime) ?? 600;
      nextEndTime = minutesToSlotTime(startMin + nextDuration);
    }

    const changes: string[] = [];
    if (nextDate !== prevDate) changes.push(`Date: ${prevDate} → ${nextDate}`);
    if (nextTime !== prevTime) changes.push(`Time: ${prevTime} → ${nextTime}`);
    if (nextStatus !== prevStatus) {
      changes.push(`Status: ${prevStatus} → ${nextStatus}`);
    }
    if (
      JSON.stringify(nextServiceIds) !== JSON.stringify(booking.serviceIds)
    ) {
      changes.push(
        `Services: ${booking.serviceNames.join(", ")} → ${chosenServices.map((s) => s.name).join(", ")}`
      );
    }
    if (
      payload.preferredStylist !== undefined &&
      payload.preferredStylist !== (booking.preferredStylist || "")
    ) {
      changes.push(
        `Stylist: ${booking.preferredStylist || "Any"} → ${payload.preferredStylist || "Any"}`
      );
    }
    if (payload.notes !== undefined && payload.notes !== (booking.notes || "")) {
      changes.push("Customer notes updated");
    }
    if (
      payload.internalNotes !== undefined &&
      payload.internalNotes !== (booking.internalNotes || "")
    ) {
      changes.push("Internal notes updated");
    }

    if (payload.customerName && payload.customerName.trim() !== booking.customerName) {
      changes.push(`Name: ${booking.customerName} → ${payload.customerName.trim()}`);
      booking.customerName = payload.customerName.trim();
    }
    if (payload.phone) {
      const norm = normalizeIndianPhone(payload.phone);
      if (!norm) throw new Error("Invalid 10-digit Indian mobile number.");
      if (norm !== booking.phone) {
        changes.push(`Phone: ${booking.phone} → ${norm}`);
        booking.phone = norm;
      }
    }
    if (payload.email !== undefined) {
      booking.email = payload.email.trim() || undefined;
    }
    if (payload.gender !== undefined) {
      booking.gender = payload.gender;
    }

    booking.serviceIds = chosenServices.map((s) => s.id);
    booking.serviceNames = chosenServices.map((s) => s.name);
    booking.totalPrice = nextPrice;
    booking.totalDurationMinutes = nextDuration;
    booking.date = nextDate;
    booking.day = getDayName(nextDate);
    booking.time = nextTime;
    booking.endTime = nextEndTime;
    booking.status = nextStatus;
    if (payload.preferredStylist !== undefined) {
      booking.preferredStylist = payload.preferredStylist.trim() || undefined;
    }
    if (payload.notes !== undefined) {
      booking.notes = payload.notes.trim() || undefined;
    }
    if (payload.internalNotes !== undefined) {
      booking.internalNotes = payload.internalNotes.trim() || undefined;
    }
    booking.seenByAdmin = payload.seenByAdmin ?? true;
    booking.updatedAt = nowIso;

    if (changes.length > 0) {
      booking.history = [
        ...(booking.history || []),
        {
          timestamp: nowIso,
          actor: "owner",
          summary: changes.join(" · "),
          changes,
        },
      ];
    }

    await writeLocalStore(store);

    emitRealtimeEvent({
      type: "booking_updated",
      date: booking.date,
      bookingId: booking.id,
    });
    if (prevDate !== booking.date) {
      emitRealtimeEvent({ type: "availability_changed", date: prevDate });
    }

    const rescheduled = nextDate !== prevDate || nextTime !== prevTime;
    return { booking, rescheduled };
  });
}

export async function updateBookingStatus(
  id: string,
  status: BookingStatus
): Promise<BookingRecord | null> {
  const res = await updateBooking({ id, status, seenByAdmin: true });
  return res ? res.booking : null;
}

export async function deleteBooking(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const res = await fetch(
      supabaseUrl(`bookings?id=eq.${encodeURIComponent(id)}&select=booking_date`),
      {
        method: "DELETE",
        headers: { ...getSupabaseHeaders(), Prefer: "return=representation" },
      }
    );
    if (!res.ok) throw new Error("Failed to delete booking.");
    const rows = (await res.json()) as { booking_date: string }[];
    if (rows.length === 0) return false;
    emitRealtimeEvent({
      type: "booking_deleted",
      date: rows[0].booking_date,
      bookingId: id,
    });
    return true;
  }

  return withLock(async () => {
    const store = await readLocalStore();
    const target = store.bookings.find((b) => b.id === id);
    if (!target) return false;
    store.bookings = store.bookings.filter((b) => b.id !== id);
    await writeLocalStore(store);
    emitRealtimeEvent({
      type: "booking_deleted",
      date: target.date,
      bookingId: id,
    });
    return true;
  });
}

export async function markAllBookingsSeen(): Promise<void> {
  if (isSupabaseConfigured()) {
    await fetch(supabaseUrl("bookings?seen_by_admin=eq.false"), {
      method: "PATCH",
      headers: getSupabaseHeaders(),
      body: JSON.stringify({ seen_by_admin: true }),
    });
    emitRealtimeEvent({ type: "booking_updated" });
    return;
  }

  await withLock(async () => {
    const store = await readLocalStore();
    let changed = false;
    for (const b of store.bookings) {
      if (!b.seenByAdmin) {
        b.seenByAdmin = true;
        changed = true;
      }
    }
    if (changed) {
      await writeLocalStore(store);
      emitRealtimeEvent({ type: "booking_updated" });
    }
  });
}

// ---------- CLIENTS CRUD & STATS ----------

function enrichClientsWithStats(
  clients: ClientRecord[],
  bookings: BookingRecord[]
): ClientWithStats[] {
  const todayIST = getTodayIST();
  return clients
    .map((client) => {
      const clientBookings = bookings.filter(
        (b) => b.clientId === client.id || b.phone === client.phone
      );
      const completed = clientBookings.filter((b) => b.status === "Completed");
      const nonCancelled = clientBookings.filter(
        (b) => b.status !== "Cancelled" && b.status !== "No-show"
      );
      const visitDates = (completed.length > 0 ? completed : nonCancelled)
        .map((b) => b.date)
        .sort();
      const completedDates = completed.map((b) => b.date).sort();

      const totalVisits = completed.length;
      const totalSpent = completed.reduce((sum, b) => sum + b.totalPrice, 0);
      const upcomingCount = clientBookings.filter(
        (b) =>
          b.date >= todayIST && ACTIVE_HOLDING_STATUSES.includes(b.status)
      ).length;

      const serviceCounts = new Map<string, number>();
      for (const b of nonCancelled) {
        for (const sName of b.serviceNames) {
          serviceCounts.set(sName, (serviceCounts.get(sName) || 0) + 1);
        }
      }
      const preferredServices = Array.from(serviceCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name]) => name);

      return {
        ...client,
        firstVisit: visitDates[0] || null,
        lastVisit:
          completedDates.length > 0
            ? completedDates[completedDates.length - 1]
            : null,
        totalVisits,
        totalSpent,
        upcomingCount,
        preferredServices,
      };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listClients(): Promise<ClientWithStats[]> {
  if (isSupabaseConfigured()) {
    const [cRes, bRes] = await Promise.all([
      fetch(supabaseUrl("clients?order=updated_at.desc"), {
        headers: getSupabaseHeaders(),
        cache: "no-store",
      }),
      fetch(supabaseUrl("bookings"), {
        headers: getSupabaseHeaders(),
        cache: "no-store",
      }),
    ]);
    if (!cRes.ok) throw new Error("Failed to load clients.");
    const cRows = (await cRes.json()) as SupabaseClientRow[];
    const bRows = bRes.ok ? ((await bRes.json()) as SupabaseBookingRow[]) : [];
    return enrichClientsWithStats(
      cRows.map(mapSupabaseClient),
      bRows.map(mapSupabaseBooking)
    );
  }

  const store = await readLocalStore();
  return enrichClientsWithStats(store.clients, store.bookings);
}

export async function upsertClient(input: {
  id?: string;
  name: string;
  phone: string;
  email?: string;
  gender: BookingRecord["gender"];
  preferredStylist?: string;
  notes?: string;
}): Promise<ClientRecord> {
  const name = input.name.trim();
  if (name.length < 2) throw new Error("Client name is required.");
  const normalizedPhone = normalizeIndianPhone(input.phone);
  if (!normalizedPhone) {
    throw new Error("Please enter a valid 10-digit Indian mobile number.");
  }
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    if (input.id) {
      const res = await fetch(
        supabaseUrl(`clients?id=eq.${encodeURIComponent(input.id)}`),
        {
          method: "PATCH",
          headers: { ...getSupabaseHeaders(), Prefer: "return=representation" },
          body: JSON.stringify({
            name,
            phone: normalizedPhone,
            email: input.email?.trim() || null,
            gender: input.gender,
            preferred_stylist: input.preferredStylist?.trim() || null,
            notes: input.notes?.trim() || null,
            updated_at: nowIso,
          }),
        }
      );
      if (!res.ok) throw new Error("Failed to update client (phone may already exist).");
      const rows = (await res.json()) as SupabaseClientRow[];
      emitRealtimeEvent({ type: "client_updated" });
      return mapSupabaseClient(rows[0]);
    }

    const existingRes = await fetch(
      supabaseUrl(`clients?phone=eq.${encodeURIComponent(normalizedPhone)}`),
      { headers: getSupabaseHeaders(), cache: "no-store" }
    );
    const existingRows = existingRes.ok
      ? ((await existingRes.json()) as SupabaseClientRow[])
      : [];
    if (existingRows[0]) {
      throw new Error("A client with this phone number already exists.");
    }

    const clientId = `cli-${crypto.randomBytes(5).toString("hex")}`;
    const res = await fetch(supabaseUrl("clients"), {
      method: "POST",
      headers: { ...getSupabaseHeaders(), Prefer: "return=representation" },
      body: JSON.stringify({
        id: clientId,
        name,
        phone: normalizedPhone,
        email: input.email?.trim() || null,
        gender: input.gender,
        preferred_stylist: input.preferredStylist?.trim() || null,
        notes: input.notes?.trim() || null,
        created_at: nowIso,
        updated_at: nowIso,
      }),
    });
    if (!res.ok) throw new Error("Failed to create client.");
    const rows = (await res.json()) as SupabaseClientRow[];
    emitRealtimeEvent({ type: "client_updated" });
    return mapSupabaseClient(rows[0]);
  }

  return withLock(async () => {
    const store = await readLocalStore();
    const duplicate = store.clients.find(
      (c) => c.phone === normalizedPhone && c.id !== input.id
    );
    if (duplicate) {
      throw new Error(
        `A client (${duplicate.name}) already exists with phone ${normalizedPhone}.`
      );
    }

    if (input.id) {
      const existing = store.clients.find((c) => c.id === input.id);
      if (!existing) throw new Error("Client not found.");
      existing.name = name;
      existing.phone = normalizedPhone;
      existing.email = input.email?.trim() || undefined;
      existing.gender = input.gender;
      existing.preferredStylist = input.preferredStylist?.trim() || undefined;
      existing.notes = input.notes?.trim() || undefined;
      existing.updatedAt = nowIso;
      await writeLocalStore(store);
      emitRealtimeEvent({ type: "client_updated" });
      return existing;
    }

    const created: ClientRecord = {
      id: `cli-${crypto.randomBytes(5).toString("hex")}`,
      name,
      phone: normalizedPhone,
      email: input.email?.trim() || undefined,
      gender: input.gender,
      preferredStylist: input.preferredStylist?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.clients.unshift(created);
    await writeLocalStore(store);
    emitRealtimeEvent({ type: "client_updated" });
    return created;
  });
}

export async function deleteClient(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const res = await fetch(
      supabaseUrl(`clients?id=eq.${encodeURIComponent(id)}`),
      { method: "DELETE", headers: getSupabaseHeaders() }
    );
    if (!res.ok) throw new Error("Failed to delete client.");
    emitRealtimeEvent({ type: "client_updated" });
    return true;
  }

  return withLock(async () => {
    const store = await readLocalStore();
    const exists = store.clients.some((c) => c.id === id);
    if (!exists) return false;
    store.clients = store.clients.filter((c) => c.id !== id);
    await writeLocalStore(store);
    emitRealtimeEvent({ type: "client_updated" });
    return true;
  });
}

// ---------- SERVICES CRUD ----------

export async function listAllServices(): Promise<SalonService[]> {
  if (isSupabaseConfigured()) {
    return loadSupabaseServices();
  }
  const store = await readLocalStore();
  return [...store.services];
}

export async function upsertService(input: {
  id?: string;
  name: string;
  category: SalonService["category"];
  price: number;
  durationMinutes: number;
  description: string;
  active?: boolean;
  featured?: boolean;
}): Promise<SalonService> {
  const name = input.name.trim();
  if (name.length < 2) throw new Error("Service name is required.");
  const price = Math.max(0, Math.round(Number(input.price) || 0));
  const durationMinutes = Math.max(
    15,
    Math.round(Number(input.durationMinutes) || 30)
  );

  if (isSupabaseConfigured()) {
    const id =
      input.id ||
      `svc-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}-${crypto.randomBytes(2).toString("hex")}`;
    const res = await fetch(supabaseUrl("services"), {
      method: "POST",
      headers: {
        ...getSupabaseHeaders(),
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify({
        id,
        name,
        category: input.category,
        price,
        duration_minutes: durationMinutes,
        description: input.description.trim(),
        featured: Boolean(input.featured),
        active: input.active ?? true,
      }),
    });
    if (!res.ok) throw new Error("Failed to save service.");
    const rows = (await res.json()) as SupabaseServiceRow[];
    emitRealtimeEvent({ type: "services_changed" });
    return mapSupabaseService(rows[0]);
  }

  return withLock(async () => {
    const store = await readLocalStore();
    if (input.id) {
      const target = store.services.find((s) => s.id === input.id);
      if (!target) throw new Error("Service not found.");
      target.name = name;
      target.category = input.category;
      target.price = price;
      target.durationMinutes = durationMinutes;
      target.description = input.description.trim();
      if (input.active !== undefined) target.active = input.active;
      if (input.featured !== undefined) target.featured = input.featured;
      await writeLocalStore(store);
      emitRealtimeEvent({ type: "services_changed" });
      return target;
    }

    const created: SalonService = {
      id: `svc-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}-${crypto.randomBytes(2).toString("hex")}`,
      name,
      category: input.category,
      price,
      durationMinutes,
      description: input.description.trim(),
      featured: Boolean(input.featured),
      active: input.active ?? true,
    };
    store.services.push(created);
    await writeLocalStore(store);
    emitRealtimeEvent({ type: "services_changed" });
    return created;
  });
}

export async function deleteService(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const res = await fetch(
      supabaseUrl(`services?id=eq.${encodeURIComponent(id)}`),
      { method: "DELETE", headers: getSupabaseHeaders() }
    );
    if (!res.ok) throw new Error("Failed to delete service.");
    emitRealtimeEvent({ type: "services_changed" });
    return true;
  }

  return withLock(async () => {
    const store = await readLocalStore();
    const exists = store.services.some((s) => s.id === id);
    if (!exists) return false;
    store.services = store.services.filter((s) => s.id !== id);
    await writeLocalStore(store);
    emitRealtimeEvent({ type: "services_changed" });
    return true;
  });
}

// ---------- BLOCKED SLOTS & AVAILABILITY CONFIG ----------

export async function listBlockedSlots(): Promise<BlockedSlot[]> {
  if (isSupabaseConfigured()) {
    const res = await fetch(
      supabaseUrl("blocked_slots?order=block_date.asc,start_time.asc"),
      { headers: getSupabaseHeaders(), cache: "no-store" }
    );
    if (!res.ok) throw new Error("Failed to load blocked slots.");
    const rows = (await res.json()) as SupabaseBlockedRow[];
    return rows.map(mapSupabaseBlocked);
  }

  const store = await readLocalStore();
  return [...store.blockedSlots].sort((a, b) => a.date.localeCompare(b.date));
}

export async function createBlockedSlot(input: {
  date: string;
  startTime: string | null;
  endTime?: string | null;
  reason: string;
}): Promise<BlockedSlot> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error("Invalid date format.");
  }

  let normalizedStart: string | null = null;
  let normalizedEnd: string | null = null;

  if (input.startTime) {
    const sMin = timeToMinutes(input.startTime);
    if (sMin === null) throw new Error("Invalid start time.");
    normalizedStart = minutesToSlotTime(sMin);
    const eMin = input.endTime ? timeToMinutes(input.endTime) : sMin + 30;
    if (eMin === null || eMin <= sMin) {
      throw new Error("End time must be after start time.");
    }
    normalizedEnd = minutesToSlotTime(eMin);
  }

  const block: BlockedSlot = {
    id: `blk-${crypto.randomBytes(5).toString("hex")}`,
    date: input.date,
    startTime: normalizedStart,
    endTime: normalizedEnd,
    reason:
      input.reason.trim() ||
      (normalizedStart ? "Break / Unavailable" : "Salon Holiday"),
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const res = await fetch(supabaseUrl("blocked_slots"), {
      method: "POST",
      headers: { ...getSupabaseHeaders(), Prefer: "return=representation" },
      body: JSON.stringify({
        id: block.id,
        block_date: block.date,
        start_time: block.startTime,
        end_time: block.endTime,
        reason: block.reason,
        created_at: block.createdAt,
      }),
    });
    if (!res.ok) throw new Error("Failed to block slot.");
    const rows = (await res.json()) as SupabaseBlockedRow[];
    emitRealtimeEvent({ type: "availability_changed", date: block.date });
    return mapSupabaseBlocked(rows[0]);
  }

  return withLock(async () => {
    const store = await readLocalStore();
    store.blockedSlots.push(block);
    await writeLocalStore(store);
    emitRealtimeEvent({ type: "availability_changed", date: block.date });
    return block;
  });
}

export async function removeBlockedSlot(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const res = await fetch(
      supabaseUrl(`blocked_slots?id=eq.${encodeURIComponent(id)}&select=block_date`),
      {
        method: "DELETE",
        headers: { ...getSupabaseHeaders(), Prefer: "return=representation" },
      }
    );
    if (!res.ok) throw new Error("Failed to remove blocked slot.");
    const rows = (await res.json()) as { block_date: string }[];
    emitRealtimeEvent({
      type: "availability_changed",
      date: rows[0]?.block_date,
    });
    return;
  }

  await withLock(async () => {
    const store = await readLocalStore();
    const target = store.blockedSlots.find((b) => b.id === id);
    store.blockedSlots = store.blockedSlots.filter((b) => b.id !== id);
    await writeLocalStore(store);
    emitRealtimeEvent({ type: "availability_changed", date: target?.date });
  });
}

export async function getAvailabilityConfig(): Promise<AvailabilityConfig> {
  if (isSupabaseConfigured()) {
    return getSupabaseAppState<AvailabilityConfig>(
      "availability_config",
      createDefaultAvailabilityConfig()
    );
  }
  const store = await readLocalStore();
  return store.availabilityConfig;
}

export async function updateAvailabilityConfig(
  nextConfig: AvailabilityConfig
): Promise<AvailabilityConfig> {
  const sanitized: AvailabilityConfig = {
    slotLengthMinutes: Math.max(
      15,
      Math.min(120, Math.round(nextConfig.slotLengthMinutes || 30))
    ),
    maxBookingsPerSlot: Math.max(
      1,
      Math.min(20, Math.round(nextConfig.maxBookingsPerSlot || 1))
    ),
    weeklyHours: nextConfig.weeklyHours,
  };

  if (isSupabaseConfigured()) {
    await setSupabaseAppState("availability_config", sanitized);
    emitRealtimeEvent({ type: "availability_changed" });
    return sanitized;
  }

  return withLock(async () => {
    const store = await readLocalStore();
    store.availabilityConfig = sanitized;
    await writeLocalStore(store);
    emitRealtimeEvent({ type: "availability_changed" });
    return sanitized;
  });
}

// ---------- SETTINGS ----------

export async function getSalonSettingsInternal(): Promise<SalonSettings> {
  if (isSupabaseConfigured()) {
    return getSupabaseAppState<SalonSettings>(
      "salon_settings",
      createDefaultSettings()
    );
  }
  const store = await readLocalStore();
  return store.settings;
}

export async function getSalonSettingsPublic(): Promise<
  Omit<SalonSettings, "ownerPasswordHash">
> {
  const settings = await getSalonSettingsInternal();
  const { ownerPasswordHash: _ph, ...rest } = settings;
  void _ph;
  return rest;
}

export async function updateSalonSettings(
  updates: Partial<SalonSettings>
): Promise<Omit<SalonSettings, "ownerPasswordHash">> {
  if (isSupabaseConfigured()) {
    const current = await getSalonSettingsInternal();
    const merged: SalonSettings = {
      ...current,
      ...updates,
      ownerPasswordHash:
        updates.ownerPasswordHash !== undefined
          ? updates.ownerPasswordHash
          : current.ownerPasswordHash,
    };
    await setSupabaseAppState("salon_settings", merged);
    emitRealtimeEvent({ type: "settings_changed" });
    const { ownerPasswordHash: _ph, ...rest } = merged;
    void _ph;
    return rest;
  }

  return withLock(async () => {
    const store = await readLocalStore();
    store.settings = {
      ...store.settings,
      ...updates,
      ownerPasswordHash:
        updates.ownerPasswordHash !== undefined
          ? updates.ownerPasswordHash
          : store.settings.ownerPasswordHash,
    };
    await writeLocalStore(store);
    emitRealtimeEvent({ type: "settings_changed" });
    const { ownerPasswordHash: _ph, ...rest } = store.settings;
    void _ph;
    return rest;
  });
}
