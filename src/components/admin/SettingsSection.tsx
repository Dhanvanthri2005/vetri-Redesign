"use client";

import { useState } from "react";
import type { SalonSettings } from "@/types/booking";

interface SettingsSectionProps {
  settings: Omit<SalonSettings, "ownerPasswordHash">;
  onRefresh: () => Promise<void>;
}

export function SettingsSection({ settings, onRefresh }: SettingsSectionProps) {
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings.");
      setMessage("Salon settings saved.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update password.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage("Owner password updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update password."
      );
    } finally {
      setPwSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="p-4 rounded-xl bg-[#1F5E3B]/12 border border-[#1F5E3B]/35 text-sm text-[#184B2F] dark:text-[#9BE3B8]">
          {message}
        </div>
      )}
      {error && (
        <div className="p-4 rounded-xl bg-terracotta/10 border border-terracotta/40 text-sm text-terracotta">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSaveSettings}
        className="bg-surface border border-rule rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-rule">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink">
              Salon Settings
            </h2>
            <p className="text-xs text-taupe mt-0.5">
              Contact details, WhatsApp dispatch number, and booking automation
              rules.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-full bg-gold text-on-gold text-xs font-medium hover:bg-[var(--gold-hover)] disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Salon Name
            </label>
            <input
              type="text"
              required
              value={form.salonName}
              onChange={(e) => setForm({ ...form, salonName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>

          <div>
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Owner WhatsApp Number (digits, e.g. 917810092064)
            </label>
            <input
              type="text"
              required
              value={form.whatsappNumber}
              onChange={(e) =>
                setForm({ ...form, whatsappNumber: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm font-mono text-ink"
            />
          </div>

          <div>
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Display Phone
            </label>
            <input
              type="text"
              value={form.phoneDisplay}
              onChange={(e) =>
                setForm({ ...form, phoneDisplay: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>

          <div>
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Public Contact Email
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>

          <div>
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Address Line 1
            </label>
            <input
              type="text"
              value={form.addressLine1}
              onChange={(e) =>
                setForm({ ...form, addressLine1: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>

          <div>
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Address Line 2
            </label>
            <input
              type="text"
              value={form.addressLine2}
              onChange={(e) =>
                setForm({ ...form, addressLine2: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Opening Hours Summary
            </label>
            <input
              type="text"
              value={form.openingHoursSummary}
              onChange={(e) =>
                setForm({ ...form, openingHoursSummary: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>

          <div>
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Auto-Release Unconfirmed Pending Bookings (Minutes, 0 = Off)
            </label>
            <input
              type="number"
              min={0}
              step={5}
              value={form.pendingAutoReleaseMinutes}
              onChange={(e) =>
                setForm({
                  ...form,
                  pendingAutoReleaseMinutes: Math.max(
                    0,
                    Number(e.target.value) || 0
                  ),
                })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm font-mono text-ink"
            />
          </div>

          <div>
            <label className="block font-mono text-xs text-taupe mb-1.5">
              Owner Login Email
            </label>
            <input
              type="email"
              value={form.ownerEmail}
              onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>
        </div>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handleChangePassword}
        className="bg-surface border border-rule rounded-2xl p-5 sm:p-6 space-y-4 max-w-xl"
      >
        <h3 className="font-display text-2xl font-medium text-ink">
          Change Dashboard Password
        </h3>
        <div className="space-y-3">
          <div>
            <label className="block font-mono text-xs text-taupe mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>
          <div>
            <label className="block font-mono text-xs text-taupe mb-1">
              New Password (min 6 characters)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>
          <div>
            <label className="block font-mono text-xs text-taupe mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={pwSaving}
          className="px-5 py-2.5 rounded-full border border-gold bg-ivory text-xs font-medium text-ink hover:bg-gold hover:text-on-gold transition-colors cursor-pointer disabled:opacity-60"
        >
          {pwSaving ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}
