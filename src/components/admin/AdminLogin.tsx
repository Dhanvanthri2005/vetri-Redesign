"use client";

import { useState } from "react";
import Link from "next/link";
import { salonConfig } from "@/config/salon";
import { VetriMonogram } from "@/components/BrandMark";

interface AdminLoginProps {
  adminConfigStatus: {
    configured: boolean;
    usingDevFallback: boolean;
    defaultEmail: string;
  };
  inactivityNotice?: boolean;
  onSuccess: () => void;
}

export function AdminLogin({
  adminConfigStatus,
  inactivityNotice = false,
  onSuccess,
}: AdminLoginProps) {
  const [email, setEmail] = useState(
    adminConfigStatus.defaultEmail || "owner@vetrisignature.in"
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password: password.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Invalid email or password.");
        return;
      }
      setPassword("");
      onSuccess();
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setAuthLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#291C14] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E8E1D7] rounded-xl p-6 sm:p-8 shadow-[0_4px_24px_-8px_rgba(41,28,20,0.1)]">
        <div className="flex items-center gap-3 pb-5 border-b border-[#E8E1D7]">
          <VetriMonogram className="w-9 h-9 shrink-0" />
          <div>
            <h1 className="font-display text-2xl font-medium text-[#291C14]">
              {salonConfig.brand.name}
            </h1>
            <p className="text-xs font-semibold text-[#86531E]">
              Owner Dashboard
            </p>
          </div>
        </div>

        {inactivityNotice && (
          <div className="mt-4 p-3 rounded-md bg-[#E99C87]/20 border border-[#E99C87] text-xs text-[#251D20]">
            You were automatically signed out due to inactivity. Please sign in
            again.
          </div>
        )}

        {!adminConfigStatus.configured && (
          <div className="mt-4 p-3.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            <strong>Setup needed:</strong> Set <code>ADMIN_PASSWORD</code> in
            your environment variables to enable owner sign-in.
          </div>
        )}

        {adminConfigStatus.usingDevFallback && (
          <div className="mt-4 p-3 rounded-md bg-[#FAF7F5] border border-[#E8DFDC] text-xs text-[#5C4D52] space-y-1.5">
            <p>
              <strong className="text-[#251D20]">Development Mode:</strong>{" "}
              <code>ADMIN_PASSWORD</code> is not set in <code>.env.local</code>.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                Email:{" "}
                <code className="font-mono text-[#251D20]">
                  {adminConfigStatus.defaultEmail}
                </code>{" "}
                · Password:{" "}
                <code className="font-mono text-[#251D20]">vetri-admin-2026</code>
              </p>
              <button
                type="button"
                onClick={() => {
                  setEmail(adminConfigStatus.defaultEmail);
                  setPassword("vetri-admin-2026");
                  setAuthError(null);
                }}
                className="text-xs font-medium text-[#582438] underline underline-offset-2 hover:text-[#461B2C] cursor-pointer"
              >
                Fill dev credentials
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-medium text-[#5C4D52] mb-1.5"
            >
              Owner Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@vetrisignature.in"
              className="w-full px-3.5 py-2.5 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-[#251D20] placeholder:text-[#76656A] text-sm focus:outline-none focus:border-[#582438]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-medium text-[#5C4D52] mb-1.5"
            >
              Owner Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter dashboard password"
                className="w-full pl-3.5 pr-11 py-2.5 rounded-md border border-[#E8DFDC] bg-[#FAF7F5] text-[#251D20] placeholder:text-[#76656A] text-sm focus:outline-none focus:border-[#582438]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-[#5C4D52] hover:text-[#251D20] transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {authError && (
            <p className="text-xs text-[#991B1B] font-medium">{authError}</p>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full min-h-[48px] rounded-lg bg-[#291C14] text-[#FAF7F2] text-[16px] font-semibold hover:bg-[#3B2B20] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {authLoading ? "Verifying..." : "Sign In to Dashboard"}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#E8DFDC] text-center">
          <Link
            href="/"
            className="text-xs text-[#5C4D52] hover:text-[#582438] transition-colors"
          >
            ← Return to Salon Website
          </Link>
        </div>
      </div>
    </div>
  );
}
