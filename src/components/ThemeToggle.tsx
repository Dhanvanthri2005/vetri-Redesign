"use client";

import { useSyncExternalStore } from "react";

const THEME_KEY = "vetri-theme";
const THEME_EVENT = "vetri-theme-change";

function subscribeTheme(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getThemeSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

function getServerSnapshot(): boolean {
  return true;
}

export function toggleSiteTheme() {
  const root = document.documentElement;
  const nextDark = !root.classList.contains("dark");
  const nextTheme = nextDark ? "dark" : "light";

  root.classList.add("theme-transitioning");
  root.classList.toggle("dark", nextDark);
  root.style.colorScheme = nextTheme;

  try {
    localStorage.setItem(THEME_KEY, nextTheme);
  } catch {
    // Ignore storage write errors in restricted privacy modes
  }

  window.dispatchEvent(new Event(THEME_EVENT));

  window.setTimeout(() => {
    root.classList.remove("theme-transitioning");
  }, 320);
}

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
}

/**
 * Accessible dark / bright mode toggle with 300ms rotating SVG line icons.
 */
export function ThemeToggle({
  className = "",
  showLabel = false,
}: ThemeToggleProps) {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerSnapshot
  );

  const label = isDark ? "Switch to bright mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggleSiteTheme}
      aria-label={label}
      title={label}
      aria-pressed={isDark}
      className={`group inline-flex items-center justify-center gap-2 rounded-sm border border-rule bg-surface text-ink transition-colors duration-300 hover:border-gold hover:text-gold focus:outline-none focus-visible:ring-2 focus-visible:ring-gold cursor-pointer ${
        showLabel ? "px-3.5 py-2 text-xs font-medium" : "h-9 w-9"
      } ${className}`}
    >
      <span className="relative flex h-4 w-4 items-center justify-center">
        {/* Sun icon (bright mode) */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="absolute h-4 w-4 transition-all duration-300 ease-out rotate-0 scale-100 opacity-100 dark:rotate-90 dark:scale-0 dark:opacity-0"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>

        {/* Moon icon (dark mode) */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="absolute h-4 w-4 transition-all duration-300 ease-out -rotate-90 scale-0 opacity-0 dark:rotate-0 dark:scale-100 dark:opacity-100"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
        </svg>
      </span>

      {showLabel && (
        <span>
          <span className="dark:hidden">Bright</span>
          <span className="hidden dark:inline">Dark</span>
        </span>
      )}
    </button>
  );
}
