import { EventEmitter } from "events";

export type RealtimeEventType =
  | "availability_changed"
  | "booking_created"
  | "booking_updated"
  | "booking_deleted"
  | "client_updated"
  | "services_changed"
  | "settings_changed";

export interface RealtimeEventPayload {
  type: RealtimeEventType;
  date?: string;
  bookingId?: string;
  timestamp: string;
}

const GLOBAL_BUS_KEY = "__vetri_realtime_bus__";

function getBus(): EventEmitter {
  const g = globalThis as unknown as Record<string, EventEmitter | undefined>;
  if (!g[GLOBAL_BUS_KEY]) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    g[GLOBAL_BUS_KEY] = emitter;
  }
  return g[GLOBAL_BUS_KEY]!;
}

export function emitRealtimeEvent(
  event: Omit<RealtimeEventPayload, "timestamp">
): void {
  const payload: RealtimeEventPayload = {
    ...event,
    timestamp: new Date().toISOString(),
  };
  getBus().emit("change", payload);
}

export function subscribeRealtimeEvents(
  listener: (event: RealtimeEventPayload) => void
): () => void {
  const bus = getBus();
  bus.on("change", listener);
  return () => {
    bus.off("change", listener);
  };
}

/**
 * Strips any admin-only fields before sending events over the public SSE channel.
 */
export function toPublicRealtimeEvent(
  event: RealtimeEventPayload
): { type: "availability_changed" | "services_changed" | "settings_changed"; date?: string; timestamp: string } {
  if (
    event.type === "services_changed" ||
    event.type === "settings_changed"
  ) {
    return {
      type: event.type,
      timestamp: event.timestamp,
    };
  }
  return {
    type: "availability_changed",
    date: event.date,
    timestamp: event.timestamp,
  };
}
