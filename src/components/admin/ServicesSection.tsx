"use client";

import { useState } from "react";
import { salonConfig } from "@/config/salon";
import { formatDuration, formatINR } from "@/lib/format";
import { ConfirmDialog } from "@/components/admin/adminShared";
import type { SalonService, ServiceCategory } from "@/types/booking";

interface ServicesSectionProps {
  services: SalonService[];
  onRefresh: () => Promise<void>;
}

const EMPTY_FORM: {
  id?: string;
  name: string;
  category: ServiceCategory;
  price: string;
  durationMinutes: string;
  description: string;
  active: boolean;
  featured: boolean;
} = {
  name: "",
  category: "Hair",
  price: "500",
  durationMinutes: "30",
  description: "",
  active: true,
  featured: false,
};

export function ServicesSection({ services, onRefresh }: ServicesSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | "All">(
    "All"
  );
  const [editingForm, setEditingForm] = useState<typeof EMPTY_FORM | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SalonService | null>(null);

  const filtered =
    categoryFilter === "All"
      ? services
      : services.filter((s) => s.category === categoryFilter);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editingForm) return;
    setSaving(true);
    setError(null);
    try {
      const method = editingForm.id ? "PATCH" : "POST";
      const res = await fetch("/api/admin/services", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingForm.id,
          name: editingForm.name,
          category: editingForm.category,
          price: Number(editingForm.price),
          durationMinutes: Number(editingForm.durationMinutes),
          description: editingForm.description,
          active: editingForm.active,
          featured: editingForm.featured,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save service.");
      setEditingForm(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save service.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(svc: SalonService) {
    setError(null);
    try {
      const res = await fetch("/api/admin/services", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: svc.id, active: svc.active === false }),
      });
      if (!res.ok) throw new Error("Failed to toggle service.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update.");
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/admin/services?id=${encodeURIComponent(confirmDelete.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete service.");
      setConfirmDelete(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-rule rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-rule">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink">
              Services & Prices ({services.length})
            </h2>
            <p className="text-xs text-taupe mt-0.5">
              Changes appear immediately on the public website menu and booking
              wizard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingForm({ ...EMPTY_FORM })}
            className="px-5 py-2.5 rounded-full bg-gold text-on-gold text-xs font-medium hover:bg-[var(--gold-hover)] transition-colors cursor-pointer"
          >
            + Add Service
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-terracotta/10 border border-terracotta/40 text-sm text-terracotta">
            {error}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter("All")}
            className={`px-3.5 py-1.5 rounded-full text-xs border cursor-pointer ${
              categoryFilter === "All"
                ? "bg-gold text-on-gold border-gold"
                : "bg-ivory text-taupe border-rule"
            }`}
          >
            All ({services.length})
          </button>
          {salonConfig.serviceCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs border cursor-pointer ${
                categoryFilter === cat
                  ? "bg-gold text-on-gold border-gold"
                  : "bg-ivory text-taupe border-rule"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((svc) => (
            <div
              key={svc.id}
              className={`p-5 rounded-xl border transition-colors ${
                svc.active === false
                  ? "bg-parchment/50 border-rule/60 opacity-75"
                  : "bg-ivory border-rule"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-surface border border-rule text-gold">
                      {svc.category}
                    </span>
                    <span
                      className={`font-mono text-xs px-2 py-0.5 rounded-full border ${
                        svc.active === false
                          ? "bg-parchment text-muted border-rule"
                          : "bg-[#1F5E3B]/12 text-[#184B2F] border-[#1F5E3B]/30 dark:text-[#9BE3B8]"
                      }`}
                    >
                      {svc.active === false ? "Inactive" : "Active"}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-medium text-ink mt-2">
                    {svc.name}
                  </h3>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-lg font-medium text-ink block">
                    {formatINR(svc.price)}
                  </span>
                  <span className="font-mono text-xs text-muted">
                    {formatDuration(svc.durationMinutes)}
                  </span>
                </div>
              </div>

              <p className="text-xs text-taupe mt-2 leading-relaxed">
                {svc.description || "No description"}
              </p>

              <div className="mt-4 pt-3 border-t border-rule/70 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleActive(svc)}
                  className="px-3 py-1 rounded-full border border-rule bg-surface text-xs text-ink hover:border-gold cursor-pointer"
                >
                  {svc.active === false ? "Activate" : "Deactivate"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditingForm({
                      id: svc.id,
                      name: svc.name,
                      category: svc.category,
                      price: String(svc.price),
                      durationMinutes: String(svc.durationMinutes),
                      description: svc.description,
                      active: svc.active !== false,
                      featured: Boolean(svc.featured),
                    })
                  }
                  className="px-3 py-1 rounded-full border border-rule bg-surface text-xs text-ink hover:border-gold cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(svc)}
                  className="px-3 py-1 rounded-full border border-rule bg-surface text-xs text-terracotta hover:border-terracotta cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Service Modal */}
      {editingForm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl bg-surface border border-rule p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-display text-2xl font-medium text-ink">
              {editingForm.id ? "Edit Service" : "Add New Service"}
            </h3>

            <div>
              <label className="block font-mono text-xs text-taupe mb-1">
                Service Name *
              </label>
              <input
                type="text"
                required
                value={editingForm.name}
                onChange={(e) =>
                  setEditingForm({ ...editingForm, name: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink focus:outline-none focus:border-gold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-mono text-xs text-taupe mb-1">
                  Category
                </label>
                <select
                  value={editingForm.category}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      category: e.target.value as ServiceCategory,
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink focus:outline-none focus:border-gold"
                >
                  {salonConfig.serviceCategories.map((c) => (
                    <option key={c} value={c} className="bg-surface text-ink">
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-xs text-taupe mb-1">
                  Price (₹) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingForm.price}
                  onChange={(e) =>
                    setEditingForm({ ...editingForm, price: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block font-mono text-xs text-taupe mb-1">
                  Duration (mins) *
                </label>
                <input
                  type="number"
                  min={15}
                  step={5}
                  required
                  value={editingForm.durationMinutes}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      durationMinutes: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-xs text-taupe mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={editingForm.description}
                onChange={(e) =>
                  setEditingForm({
                    ...editingForm,
                    description: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink focus:outline-none focus:border-gold"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={editingForm.active}
                onChange={(e) =>
                  setEditingForm({ ...editingForm, active: e.target.checked })
                }
              />
              Visible & bookable on website
            </label>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingForm(null)}
                className="px-4 py-2 rounded-full border border-rule bg-ivory text-xs text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-gold text-on-gold text-xs font-medium cursor-pointer disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Service"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Service?"
        description={`Remove "${confirmDelete?.name}" from the salon menu? Existing past bookings keep their service name and price.`}
        confirmLabel="Delete Service"
        danger
        busy={saving}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
