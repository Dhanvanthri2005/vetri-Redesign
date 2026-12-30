"use client";

import { useMemo, useState } from "react";
import { salonConfig } from "@/config/salon";
import {
  addDays,
  buildWhatsAppUrl,
  downloadCsvFile,
  formatFullMonthDate,
  formatINR,
  formatTime12Hour,
  getTodayIST,
  phoneToWhatsAppDigits,
} from "@/lib/format";
import {
  ConfirmDialog,
  STATUS_BADGE_CLASSES,
} from "@/components/admin/adminShared";
import type { BookingRecord, ClientWithStats } from "@/types/booking";

interface ClientsSectionProps {
  clients: ClientWithStats[];
  bookings: BookingRecord[];
  globalSearch: string;
  onRefresh: () => Promise<void>;
  onEditBooking: (booking: BookingRecord) => void;
}

type ClientFilterMode = "all" | "new" | "regular" | "inactive60";

const PAGE_SIZE = 12;

export function ClientsSection({
  clients,
  bookings,
  globalSearch,
  onRefresh,
  onEditBooking,
}: ClientsSectionProps) {
  const today = useMemo(() => getTodayIST(), []);
  const inactiveCutoff = useMemo(() => addDays(today, -60), [today]);
  const newCutoff = useMemo(() => addDays(today, -30), [today]);

  const [filterMode, setFilterMode] = useState<ClientFilterMode>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [selectedClient, setSelectedClient] = useState<ClientWithStats | null>(
    null
  );
  const [editingClient, setEditingClient] = useState<{
    id?: string;
    name: string;
    phone: string;
    email: string;
    gender: BookingRecord["gender"];
    preferredStylist: string;
    notes: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ClientWithStats | null>(
    null
  );

  const combinedSearch = (search || globalSearch).trim().toLowerCase();

  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      if (filterMode === "new") {
        const createdDate = c.createdAt.slice(0, 10);
        if (c.totalVisits > 1 && createdDate < newCutoff) return false;
      } else if (filterMode === "regular") {
        if (c.totalVisits < 2) return false;
      } else if (filterMode === "inactive60") {
        if (!c.lastVisit || c.lastVisit > inactiveCutoff) return false;
      }

      if (combinedSearch) {
        const hay =
          `${c.name} ${c.phone} ${c.email || ""} ${c.notes || ""} ${c.preferredStylist || ""}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [clients, combinedSearch, filterMode, inactiveCutoff, newCutoff]);

  const totalPages = Math.max(1, Math.ceil(filteredClients.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filteredClients.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const profileBookings = useMemo(() => {
    if (!selectedClient) return [];
    return bookings
      .filter(
        (b) =>
          b.clientId === selectedClient.id || b.phone === selectedClient.phone
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [bookings, selectedClient]);

  async function handleSaveClient(e: React.FormEvent) {
    e.preventDefault();
    if (!editingClient) return;
    setSaving(true);
    setError(null);
    try {
      const method = editingClient.id ? "PATCH" : "POST";
      const res = await fetch("/api/admin/clients", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingClient),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save client.");
      setEditingClient(null);
      await onRefresh();
      if (selectedClient && editingClient.id === selectedClient.id) {
        setSelectedClient(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save client.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteClient() {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/admin/clients?id=${encodeURIComponent(confirmDelete.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete client.");
      setConfirmDelete(null);
      if (selectedClient?.id === confirmDelete.id) {
        setSelectedClient(null);
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete client.");
    } finally {
      setSaving(false);
    }
  }

  function handleExportClients() {
    downloadCsvFile(
      `vetri-clients-${today}.csv`,
      [
        "Name",
        "Phone",
        "Email",
        "Gender",
        "First Visit",
        "Last Visit",
        "Total Visits",
        "Total Spent (INR)",
        "Preferred Stylist",
        "Private Notes",
      ],
      filteredClients.map((c) => [
        c.name,
        c.phone,
        c.email || "",
        c.gender,
        c.firstVisit ? formatFullMonthDate(c.firstVisit) : "—",
        c.lastVisit ? formatFullMonthDate(c.lastVisit) : "—",
        c.totalVisits,
        c.totalSpent,
        c.preferredStylist || "",
        c.notes || "",
      ])
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-surface border border-rule rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-rule">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink">
              Clients ({filteredClients.length})
            </h2>
            <p className="text-xs text-taupe mt-0.5">
              Clients are automatically matched by phone number. Completed
              visits update visit counts and total spent automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                setEditingClient({
                  name: "",
                  phone: "",
                  email: "",
                  gender: "Woman",
                  preferredStylist: "",
                  notes: "",
                })
              }
              className="px-4 py-2 rounded-full bg-gold text-on-gold text-xs font-medium hover:bg-[var(--gold-hover)] cursor-pointer"
            >
              + Add Client
            </button>
            <button
              type="button"
              onClick={handleExportClients}
              className="px-4 py-2 rounded-full border border-rule bg-ivory text-xs text-ink hover:border-gold cursor-pointer"
            >
              Export CSV ({filteredClients.length})
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-terracotta/10 border border-terracotta/40 text-sm text-terracotta">
            {error}
          </div>
        )}

        <div className="flex flex-col lg:flex-row justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "all", label: "All Clients" },
                { key: "new", label: "New Clients" },
                { key: "regular", label: "Regular (2+ Visits)" },
                { key: "inactive60", label: "Inactive 60+ Days" },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => {
                  setFilterMode(f.key);
                  setPage(1);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-medium border cursor-pointer ${
                  filterMode === f.key
                    ? "bg-gold text-on-gold border-gold"
                    : "bg-ivory text-taupe border-rule hover:border-gold/50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search client name, phone, email, notes..."
            className="px-4 py-2 rounded-full border border-rule bg-ivory text-sm text-ink w-full lg:w-72 focus:outline-none focus:border-gold"
          />
        </div>

        <div className="overflow-x-auto rounded-xl border border-rule bg-ivory">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="border-b border-rule bg-parchment/70 font-mono text-xs text-taupe">
                <th className="py-3.5 px-4">Name</th>
                <th className="py-3.5 px-4">Phone</th>
                <th className="py-3.5 px-4">Email</th>
                <th className="py-3.5 px-4">Gender</th>
                <th className="py-3.5 px-4">First Visit</th>
                <th className="py-3.5 px-4">Last Visit</th>
                <th className="py-3.5 px-4">Visits</th>
                <th className="py-3.5 px-4">Total Spent</th>
                <th className="py-3.5 px-4">Notes</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule/70 text-sm">
              {paginated.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="py-10 text-center font-display text-xl text-taupe"
                  >
                    No clients match your search or filter.
                  </td>
                </tr>
              ) : (
                paginated.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-surface/65 transition-colors align-top"
                  >
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedClient(c)}
                        className="font-medium text-ink hover:text-gold text-left cursor-pointer"
                      >
                        {c.name}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-ink whitespace-nowrap">
                      {c.phone}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-taupe">
                      {c.email || "—"}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-taupe whitespace-nowrap">
                      {c.gender}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink whitespace-nowrap">
                      {c.firstVisit ? formatFullMonthDate(c.firstVisit) : "—"}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink whitespace-nowrap">
                      {c.lastVisit ? formatFullMonthDate(c.lastVisit) : "—"}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-ink">
                      {c.totalVisits}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-medium text-ink whitespace-nowrap">
                      {formatINR(c.totalSpent)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-taupe max-w-[200px] truncate">
                      {c.notes || "—"}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedClient(c)}
                          className="px-3 py-1 rounded-full border border-rule bg-surface text-xs text-ink hover:border-gold cursor-pointer"
                        >
                          Profile
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingClient({
                              id: c.id,
                              name: c.name,
                              phone: c.phone,
                              email: c.email || "",
                              gender: c.gender,
                              preferredStylist: c.preferredStylist || "",
                              notes: c.notes || "",
                            })
                          }
                          className="px-3 py-1 rounded-full border border-rule bg-surface text-xs text-ink hover:border-gold cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs font-mono text-taupe">
            <span>
              Page {safePage} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-full border border-rule bg-ivory disabled:opacity-40 cursor-pointer"
              >
                ← Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-full border border-rule bg-ivory disabled:opacity-40 cursor-pointer"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Client Profile Modal */}
      {selectedClient && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-3xl rounded-2xl bg-surface border border-rule p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-rule">
              <div>
                <span className="font-mono text-xs text-gold">
                  Client Profile
                </span>
                <h3 className="font-display text-3xl font-medium text-ink mt-1">
                  {selectedClient.name}
                </h3>
                <p className="font-mono text-xs text-taupe mt-1">
                  {selectedClient.phone}
                  {selectedClient.email ? ` · ${selectedClient.email}` : ""} ·{" "}
                  {selectedClient.gender}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`tel:${selectedClient.phone}`}
                  className="px-3.5 py-2 rounded-full border border-rule bg-ivory text-xs text-ink hover:border-gold"
                >
                  Call
                </a>
                <a
                  href={buildWhatsAppUrl(
                    phoneToWhatsAppDigits(selectedClient.phone),
                    `Namaskaram ${selectedClient.name}, this is ${salonConfig.brand.name}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-full bg-gold text-on-gold text-xs font-medium"
                >
                  WhatsApp ↗
                </a>
                <button
                  type="button"
                  onClick={() =>
                    setEditingClient({
                      id: selectedClient.id,
                      name: selectedClient.name,
                      phone: selectedClient.phone,
                      email: selectedClient.email || "",
                      gender: selectedClient.gender,
                      preferredStylist: selectedClient.preferredStylist || "",
                      notes: selectedClient.notes || "",
                    })
                  }
                  className="px-3.5 py-2 rounded-full border border-rule bg-ivory text-xs text-ink hover:border-gold cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(selectedClient)}
                  className="px-3.5 py-2 rounded-full border border-rule bg-ivory text-xs text-terracotta hover:border-terracotta cursor-pointer"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedClient(null)}
                  className="px-3.5 py-2 rounded-full border border-rule bg-ivory text-xs text-taupe hover:text-ink cursor-pointer"
                >
                  Close ✕
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-ivory border border-rule">
                <span className="font-mono text-xs text-muted">
                  Total Visits
                </span>
                <p className="font-display text-2xl text-ink mt-0.5">
                  {selectedClient.totalVisits}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-ivory border border-rule">
                <span className="font-mono text-xs text-muted">
                  Total Spent
                </span>
                <p className="font-mono text-xl font-medium text-ink mt-1">
                  {formatINR(selectedClient.totalSpent)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-ivory border border-rule">
                <span className="font-mono text-xs text-muted">
                  First Visit
                </span>
                <p className="text-xs font-medium text-ink mt-1.5">
                  {selectedClient.firstVisit
                    ? formatFullMonthDate(selectedClient.firstVisit)
                    : "—"}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-ivory border border-rule">
                <span className="font-mono text-xs text-muted">
                  Last Visit
                </span>
                <p className="text-xs font-medium text-ink mt-1.5">
                  {selectedClient.lastVisit
                    ? formatFullMonthDate(selectedClient.lastVisit)
                    : "—"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-ivory border border-rule">
                <span className="font-mono text-xs text-gold">
                  Preferred Services & Stylist
                </span>
                <p className="text-sm text-ink mt-1.5">
                  <strong>Stylist:</strong>{" "}
                  {selectedClient.preferredStylist || "Any"}
                </p>
                <p className="text-xs text-taupe mt-1">
                  <strong>Top services:</strong>{" "}
                  {selectedClient.preferredServices.length > 0
                    ? selectedClient.preferredServices.join(", ")
                    : "No visits yet"}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-ivory border border-rule">
                <span className="font-mono text-xs text-gold">
                  Private Notes (Allergies, Hair Type, Preferences)
                </span>
                <p className="text-sm text-ink mt-1.5">
                  {selectedClient.notes || "No private notes recorded yet."}
                </p>
              </div>
            </div>

            <div>
              <h4 className="font-display text-xl font-medium text-ink mb-3">
                Appointment History ({profileBookings.length})
              </h4>
              <div className="divide-y divide-rule/70 border border-rule rounded-xl bg-ivory max-h-64 overflow-y-auto">
                {profileBookings.length === 0 ? (
                  <p className="p-5 text-sm text-taupe text-center">
                    No appointments on record.
                  </p>
                ) : (
                  profileBookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-medium text-ink">
                            {b.id}
                          </span>
                          <span className="text-xs text-ink">
                            {formatFullMonthDate(b.date)} ({b.day}) ·{" "}
                            {formatTime12Hour(b.time)}
                          </span>
                        </div>
                        <p className="text-xs text-taupe mt-0.5">
                          {b.serviceNames.join(", ")} · {formatINR(b.totalPrice)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[13px] font-medium ${STATUS_BADGE_CLASSES[b.status]}`}
                        >
                          {b.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClient(null);
                            onEditBooking(b);
                          }}
                          className="px-2.5 py-1 rounded-full border border-rule bg-surface text-xs text-ink hover:border-gold cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Client Modal */}
      {editingClient && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={handleSaveClient}
            className="w-full max-w-lg rounded-2xl bg-surface border border-rule p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-display text-2xl font-medium text-ink">
              {editingClient.id ? "Edit Client" : "Add New Client"}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-xs text-taupe mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={editingClient.name}
                  onChange={(e) =>
                    setEditingClient({ ...editingClient, name: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-xs text-taupe mb-1">
                  Mobile (+91) *
                </label>
                <input
                  type="tel"
                  required
                  value={editingClient.phone}
                  onChange={(e) =>
                    setEditingClient({
                      ...editingClient,
                      phone: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-xs text-taupe mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={editingClient.email}
                  onChange={(e) =>
                    setEditingClient({
                      ...editingClient,
                      email: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
                />
              </div>
              <div>
                <label className="block font-mono text-xs text-taupe mb-1">
                  Gender
                </label>
                <select
                  value={editingClient.gender}
                  onChange={(e) =>
                    setEditingClient({
                      ...editingClient,
                      gender: e.target.value as BookingRecord["gender"],
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
                >
                  <option value="Woman" className="bg-surface text-ink">
                    Woman
                  </option>
                  <option value="Man" className="bg-surface text-ink">
                    Man
                  </option>
                  <option value="Child / Kid" className="bg-surface text-ink">
                    Child / Kid
                  </option>
                  <option
                    value="Prefer not to say"
                    className="bg-surface text-ink"
                  >
                    Prefer not to say
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-mono text-xs text-taupe mb-1">
                Preferred Stylist
              </label>
              <select
                value={editingClient.preferredStylist}
                onChange={(e) =>
                  setEditingClient({
                    ...editingClient,
                    preferredStylist: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
              >
                <option value="" className="bg-surface text-ink">
                  Any stylist
                </option>
                {salonConfig.stylists.map((s) => (
                  <option
                    key={s.id}
                    value={s.name}
                    className="bg-surface text-ink"
                  >
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-xs text-taupe mb-1">
                Private Notes (Allergies, Hair Type, Preferences)
              </label>
              <textarea
                rows={3}
                value={editingClient.notes}
                onChange={(e) =>
                  setEditingClient({ ...editingClient, notes: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-rule bg-ivory text-sm text-ink"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="px-4 py-2 rounded-full border border-rule bg-ivory text-xs text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-gold text-on-gold text-xs font-medium cursor-pointer disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Client"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Client Record?"
        description={`Delete ${confirmDelete?.name} (${confirmDelete?.phone}) from the Clients directory? Past appointment history will remain on record.`}
        confirmLabel="Delete Client"
        danger
        busy={saving}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => void handleDeleteClient()}
      />
    </div>
  );
}
