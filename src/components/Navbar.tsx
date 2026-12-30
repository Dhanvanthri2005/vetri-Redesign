"use client";

import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { salonConfig } from "@/config/salon";

const NAV_LINKS = [
  { label: "Services", href: "#services", id: "services" },
  { label: "Our story", href: "#about", id: "about" },
  { label: "Our Founder", href: "#founder", id: "founder" },
  { label: "Reviews", href: "#reviews", id: "reviews" },
  { label: "Contact", href: "#contact", id: "contact" },
];

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>("hero");

  useEffect(() => {
    const onScroll = () => {
      const offsets = NAV_LINKS.map((link) => {
        const el = document.getElementById(link.id);
        if (!el) return { id: link.id, top: Number.POSITIVE_INFINITY };
        return {
          id: link.id,
          top: Math.abs(el.getBoundingClientRect().top - 110),
        };
      });
      offsets.sort((a, b) => a.top - b.top);
      if (offsets[0] && offsets[0].top < 900) {
        setActiveId(offsets[0].id);
      } else {
        setActiveId("hero");
      }
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-ivory/95 backdrop-blur-md">
      <div className="mx-auto flex items-center justify-between gap-4 px-[5%] lg:px-[6%] py-3.5 text-sm">
        <a
          href="#hero"
          className="inline-flex items-center gap-3 mr-auto group focus:outline-none"
          aria-label={salonConfig.brand.name}
        >
          <svg
            viewBox="0 0 50 54"
            className="w-9 sm:w-11 text-ink transition-transform duration-500 group-hover:scale-105"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M0 4h21v1q-7 0-4 7l11 28L41 9q1-4-6-4V4h15v1q-5 0-8 6L25 52 7 10Q5 5 0 5Z" />
            <path
              fill="none"
              stroke="var(--gold-soft)"
              strokeWidth="2"
              d="M5 44Q38 32 34 1Q24 12 32 31"
            />
          </svg>
          <span className="font-display text-2xl sm:text-[30px] leading-[0.9] tracking-[0.12em] text-ink">
            VETRI
            <small className="block font-sans text-[7px] sm:text-[8px] uppercase tracking-[0.235em] text-muted mt-1">
              Signature Salon
            </small>
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 xl:gap-9"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeId === link.id;
            return (
              <a
                key={link.label}
                href={link.href}
                data-active={isActive}
                className={`nav-link-editorial transition-colors min-h-[44px] inline-flex items-center ${
                  isActive
                    ? "text-gold"
                    : "text-ink hover:text-gold"
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-4">
          <ThemeToggle className="rounded-full border-rule bg-surface" />

          <a
            href={`tel:${salonConfig.contact.phoneE164}`}
            className="hidden md:inline-flex items-center gap-2 min-h-[44px] text-ink hover:text-gold transition-colors"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4Q7 24 3 6Z" />
            </svg>
            <span>Call</span>
          </a>

          <a
            href="#book"
            className="inline-flex items-center gap-3 sm:gap-4 rounded-full bg-ink text-surface px-5 sm:px-6 min-h-[44px] text-[15px] sm:text-[16px] font-semibold hover:bg-gold hover:text-on-gold transition-colors"
          >
            <span>Book Now</span>
            <span aria-hidden="true">↗</span>
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-full border border-rule bg-surface text-ink hover:border-gold cursor-pointer"
            aria-expanded={menuOpen}
            aria-label="Menu"
          >
            {menuOpen ? (
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path d="M2 8h20M2 16h20" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="lg:hidden border-t border-rule bg-surface px-5 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`py-2.5 border-b border-rule font-display text-xl transition-colors ${
                  activeId === link.id
                    ? "text-gold italic"
                    : "text-ink hover:text-gold"
                }`}
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="flex gap-3 pt-1">
            <a
              href="#book"
              onClick={() => setMenuOpen(false)}
              className="flex-1 rounded-full bg-ink text-surface py-3 text-center text-sm font-medium hover:bg-gold hover:text-on-gold transition-colors"
            >
              Book Now ↗
            </a>
            <a
              href={`tel:${salonConfig.contact.phoneE164}`}
              className="flex-1 rounded-full border border-rule py-3 text-center text-sm font-medium text-ink hover:border-gold transition-colors"
            >
              Call Salon
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
