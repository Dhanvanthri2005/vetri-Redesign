"use client";

import { useState } from "react";
import {
  formatFullMonthDate,
  formatTime12Hour,
  generateSlotsForHours,
  getTodayIST,
} from "@/lib/format";
import type {
  AvailabilityConfig,
  BlockedSlot,
  DayOfWeek,
} from "@/types/booking";

interface AvailabilitySectionProps {
  availabilityConfig: AvailabilityConfig;
  blocks: BlockedSlot[];
  onRefresh: () => Promise<void>;
}

const DAYS_ORDER: DayOfWeek[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const TIME_CHOICES = generateSlotsForHours("07:00 AM", "10:30 PM", 30);

export function AvailabilitySection({
  availabilityConfig,
  blocks,
  onRefresh,
}: AvailabilitySectionProps) {
  const today = getTodayIST();
  const [draftConfig, setDraftConfig] =
    useState<AvailabilityConfig>(availabilityConfig);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMsg, setConfigMsg] = useState<string | null>(null);

  const [blockDate, setBlockDate] = useState<string>(today);
  const [blockType, setBlockType] = useState<"range" | "full_day">("range");
  const [blockStartTime, setBlockStartTime] = useState<string>("01:00 PM");
  const [blockEndTime, setBlockEndTime] = useState<string>("02:00 PM");
  const [blockReason, setBlockReason] = useState<string>("");
  const [blockSubmitting, setBlockSubmitting] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    setConfigMsg(null);
    try {
      const res = await fetch("/api/admin/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availabilityConfig: draftConfig }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save hours.");
      setConfigMsg("Working hours & slot settings saved. Website updated.");
      await onRefresh();
    } catch (err) {
      setConfigMsg(
        err instanceof Error ? err.message : "Could not save availability."
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleAddBlock(e: React.FormEvent) {
    e.preventDefault();
    setBlockSubmitting(true);
    setBlockError(null);
    try {
      const res = await fetch("/api/admin/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: blockDate,
          startTime: blockType === "full_day" ? null : blockStartTime,
          endTime: blockType === "full_day" ? null : blockEndTime,
          reason: blockReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create block.");
      setBlockReason("");
      await onRefresh();
    } catch (err) {
      setBlockError(
        err instanceof Error ? err.message : "Could not block date/time."
      );
    } finally {
      setBlockSubmitting(false);
    }
  }

  async function handleRemoveBlock(id: string) {
    try {
      await fetch(`/api/admin/blocks?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await onRefresh();
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6">
      {/* Weekly Working Hours & Slot Configuration */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-surface border border-rule rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-rule">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink">
              Working Hours & Slot Rules
            </h2>
            <p className="text-xs text-taupe mt-0.5">
              Configure daily opening hours, slot intervals, and chair capacity.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingConfig}
            className="px-5 py-2.5 rounded-full bg-gold text-on-gold text-xs font-medium hover:bg-[var(--gold-hover)] disabled:opacity-60 cursor-pointer"
          >
            {savingConfig ? "Saving..." : "Save Hours & Rules"}
          </button>
        </div>

        {configMsg && (
          <div className="p-3.5 rounded-xl bg-linen border border-gold/45 text-xs text-ink">
            {configMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Slot Length
            </label>
            <select
              value={draftConfig.slotLengthMinutes}
              onChange={(e) =>
                setDraftConfig({
                  ...draftConfig,
                  slotLengthMinutes: Number(e.target.value),
                })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            >
              <option value={15} className="bg-surface text-ink">
                15 minutes
              </option>
              <option value={30} className="bg-surface text-ink">
                30 minutes (Recommended)
              </option>
              <option value={45} className="bg-surface text-ink">
                45 minutes
              </option>
              <option value={60} className="bg-surface text-ink">
                60 minutes
              </option>
            </select>
          </div>

          <div>
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Max Bookings Per Slot (Stylist Capacity)
            </label>
            <input
              type="number"
              min={1}
              max={15}
              value={draftConfig.maxBookingsPerSlot}
              onChange={(e) =>
                setDraftConfig({
                  ...draftConfig,
                  maxBookingsPerSlot: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>
        </div>

        <div className="divide-y divide-rule/70 border border-rule rounded-xl bg-ivory">
          {DAYS_ORDER.map((day) => {
            const hrs = draftConfig.weeklyHours[day];
            return (
              <div
                key={day}
                className="p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <label className="inline-flex items-center gap-3 min-w-[140px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hrs.enabled}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        weeklyHours: {
                          ...draftConfig.weeklyHours,
                          [day]: { ...hrs, enabled: e.target.checked },
                        },
                      })
                    }
                  />
                  <span className="text-sm font-medium text-ink">{day}</span>
                </label>

                {hrs.enabled ? (
                  <div className="flex items-center gap-2">
                    <select
                      value={hrs.openTime}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          weeklyHours: {
                            ...draftConfig.weeklyHours,
                            [day]: { ...hrs, openTime: e.target.value },
                          },
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-rule bg-surface text-xs font-mono text-ink"
                    >
                      {TIME_CHOICES.map((t) => (
                        <option key={t} value={t} className="bg-surface text-ink">
                          {formatTime12Hour(t)}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs text-muted">to</span>
                    <select
                      value={hrs.closeTime}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          weeklyHours: {
                            ...draftConfig.weeklyHours,
                            [day]: { ...hrs, closeTime: e.target.value },
                          },
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-rule bg-surface text-xs font-mono text-ink"
                    >
                      {TIME_CHOICES.map((t) => (
                        <option key={t} value={t} className="bg-surface text-ink">
                          {formatTime12Hour(t)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="font-mono text-xs text-terracotta">
                    Closed
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </form>

      {/* Block Holidays or Time Ranges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-surface border border-rule rounded-2xl p-6">
          <h3 className="font-display text-2xl font-medium text-ink">
            Block Dates or Time Ranges
          </h3>
          <p className="text-xs text-taupe mt-1">
            Close holidays or block lunch/break ranges so guests see them
            disabled immediately.
          </p>

          {blockError && (
            <div className="mt-3 p-3 rounded-xl bg-terracotta/10 border border-terracotta/40 text-xs text-terracotta">
              {blockError}
            </div>
          )}

          <form onSubmit={handleAddBlock} className="mt-5 space-y-4">
            <div>
              <label className="block font-mono text-xs text-taupe mb-1.5">
                Date
              </label>
              <input
                type="date"
                required
                min={today}
                value={blockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBlockType("range")}
                className={`py-2 px-3 rounded-xl border text-xs font-medium cursor-pointer ${
                  blockType === "range"
                    ? "bg-gold text-on-gold border-gold"
                    : "bg-ivory text-taupe border-rule"
                }`}
              >
                Time Range / Break
              </button>
              <button
                type="button"
                onClick={() => setBlockType("full_day")}
                className={`py-2 px-3 rounded-xl border text-xs font-medium cursor-pointer ${
                  blockType === "full_day"
                    ? "bg-gold text-on-gold border-gold"
                    : "bg-ivory text-taupe border-rule"
                }`}
              >
                Entire Day (Holiday)
              </button>
            </div>

            {blockType === "range" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-xs text-taupe mb-1">
                    From
                  </label>
                  <select
                    value={blockStartTime}
                    onChange={(e) => setBlockStartTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
                  >
                    {TIME_CHOICES.map((t) => (
                      <option key={t} value={t} className="bg-surface text-ink">
                        {formatTime12Hour(t)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-xs text-taupe mb-1">
                    To
                  </label>
                  <select
                    value={blockEndTime}
                    onChange={(e) => setBlockEndTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
                  >
                    {TIME_CHOICES.map((t) => (
                      <option key={t} value={t} className="bg-surface text-ink">
                        {formatTime12Hour(t)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block font-mono text-xs text-taupe mb-1.5">
                Reason
              </label>
              <input
                type="text"
                placeholder="e.g., Team Lunch or Pongal Holiday"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
              />
            </div>

            <button
              type="submit"
              disabled={blockSubmitting}
              className="w-full py-3 rounded-full bg-gold text-on-gold text-xs font-medium hover:bg-[var(--gold-hover)] disabled:opacity-60 cursor-pointer"
            >
              {blockSubmitting ? "Saving..." : "Block Selected Time / Day"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 bg-surface border border-rule rounded-2xl p-6">
          <h3 className="font-display text-2xl font-medium text-ink">
            Active Blocks ({blocks.length})
          </h3>
          <p className="text-xs text-taupe mt-1">
            Blocked slots immediately appear disabled on both website and
            calendar.
          </p>

          <div className="mt-5 space-y-2.5">
            {blocks.length === 0 ? (
              <p className="text-sm text-taupe py-6 text-center bg-ivory rounded-xl border border-rule">
                No dates or time ranges are currently blocked.
              </p>
            ) : (
              blocks.map((blk) => (
                <div
                  key={blk.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-ivory border border-rule"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-medium text-ink">
                        {formatFullMonthDate(blk.date)}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-surface border border-rule font-mono text-xs text-gold">
                        {blk.startTime
                          ? `${formatTime12Hour(blk.startTime)}${blk.endTime ? ` – ${formatTime12Hour(blk.endTime)}` : ""}`
                          : "Full Day Closed"}
                      </span>
                    </div>
                    <p className="text-xs text-taupe mt-1">{blk.reason}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleRemoveBlock(blk.id)}
                    className="px-3.5 py-1.5 rounded-full border border-rule bg-surface text-xs text-terracotta hover:border-terracotta cursor-pointer"
                  >
                    Unblock
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
