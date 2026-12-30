export type ServiceCategory =
  | "Men"
  | "Women"
  | "Kids"
  | "Bridal"
  | "Skin"
  | "Hair"
  | "Spa";

export interface SalonService {
  id: string;
  name: string;
  category: ServiceCategory;
  price: number;
  durationMinutes: number;
  description: string;
  featured?: boolean;
  active?: boolean;
}

export interface Stylist {
  id: string;
  name: string;
  role: string;
  experience: string;
  specialty: string;
  bio: string;
  image: string;
  photoNote: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: "Interior" | "Transformations";
  caption: string;
  image: string;
  beforeImage?: string;
  afterImage?: string;
  aspect: "portrait" | "landscape" | "tall";
  photoNote: string;
}

export interface CustomerReview {
  id: string;
  author: string;
  neighbourhood: string;
  service: string;
  rating: number;
  dateLabel: string;
  quote: string;
}

export type BookingStatus =
  | "Pending"
  | "Confirmed"
  | "In Service"
  | "Completed"
  | "Cancelled"
  | "No-show";

export type WhatsAppDispatchStatus =
  | "api_sent"
  | "click_to_chat"
  | "api_failed_fallback";

export interface BookingHistoryEntry {
  timestamp: string;
  actor: "website" | "owner";
  summary: string;
  changes?: string[];
}

export interface BookingRecord {
  id: string; // e.g. "VSS-1001"
  clientId?: string;
  customerName: string;
  phone: string; // normalized +91XXXXXXXXXX
  email?: string;
  gender: "Woman" | "Man" | "Child / Kid" | "Prefer not to say";
  preferredStylist?: string;
  notes?: string;
  internalNotes?: string;
  serviceIds: string[];
  serviceNames: string[];
  totalPrice: number;
  totalDurationMinutes: number;
  date: string; // YYYY-MM-DD
  day: string; // e.g. "Friday"
  time: string; // start time e.g. "02:00 PM"
  endTime?: string; // e.g. "03:30 PM"
  status: BookingStatus;
  whatsappDispatchStatus: WhatsAppDispatchStatus;
  seenByAdmin?: boolean;
  createdAt: string;
  updatedAt: string;
  history?: BookingHistoryEntry[];
}

export interface ClientRecord {
  id: string;
  name: string;
  phone: string; // normalized +91XXXXXXXXXX (unique)
  email?: string;
  gender: BookingRecord["gender"];
  preferredStylist?: string;
  notes?: string; // private notes: allergies, hair type, preferences
  createdAt: string;
  updatedAt: string;
}

export interface ClientWithStats extends ClientRecord {
  firstVisit: string | null;
  lastVisit: string | null;
  totalVisits: number;
  totalSpent: number;
  upcomingCount: number;
  preferredServices: string[];
}

export interface BlockedSlot {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string | null; // null = whole day blocked
  endTime: string | null; // inclusive-exclusive range end e.g. "02:00 PM"
  // Legacy alias kept optional for backward compatibility
  time?: string | null;
  reason: string;
  createdAt: string;
}

export type DayOfWeek =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export interface DayWorkingHours {
  enabled: boolean;
  openTime: string; // 12-hour e.g. "10:00 AM"
  closeTime: string; // 12-hour e.g. "08:30 PM"
}

export interface AvailabilityConfig {
  slotLengthMinutes: number; // default 30
  maxBookingsPerSlot: number; // default 1
  weeklyHours: Record<DayOfWeek, DayWorkingHours>;
}

export interface SalonSettings {
  salonName: string;
  whatsappNumber: string; // digits e.g. 917810092064
  phoneDisplay: string; // e.g. +91 78100 92064
  email: string;
  addressLine1: string;
  addressLine2: string;
  openingHoursSummary: string;
  pendingAutoReleaseMinutes: number; // 0 = disabled (off by default)
  ownerEmail: string;
  ownerPasswordHash?: string; // stored only server-side, never returned to client
}

export type SlotState =
  | "available"
  | "booked"
  | "in_service"
  | "blocked"
  | "past"
  | "held";

export interface PublicSlotInfo {
  time: string;
  state: SlotState;
  available: boolean;
  bookedCount: number;
  capacity: number;
  reason?: string;
}

export interface PublicAvailabilityResponse {
  date: string;
  day: string;
  isClosedDay: boolean;
  isFullDayBlocked: boolean;
  fullDayReason?: string;
  slotLengthMinutes: number;
  maxBookingsPerSlot: number;
  openTime: string;
  closeTime: string;
  slots: PublicSlotInfo[];
  // Backwards-compatible summary arrays
  bookedTimes: string[];
  blockedTimes: { time: string; reason: string }[];
}

export interface SlotHold {
  token: string;
  date: string;
  time: string;
  durationMinutes: number;
  expiresAt: string;
  createdAt: string;
}

export interface CreateBookingPayload {
  customerName: string;
  phone: string;
  email?: string;
  gender: BookingRecord["gender"];
  preferredStylist?: string;
  notes?: string;
  internalNotes?: string;
  serviceIds: string[];
  date: string;
  time: string;
  status?: BookingStatus;
  holdToken?: string;
}

export interface UpdateBookingPayload {
  id: string;
  serviceIds?: string[];
  date?: string;
  time?: string;
  preferredStylist?: string;
  status?: BookingStatus;
  notes?: string;
  internalNotes?: string;
  customerName?: string;
  phone?: string;
  email?: string;
  gender?: BookingRecord["gender"];
  seenByAdmin?: boolean;
}
