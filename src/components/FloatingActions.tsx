"use client";

import { ThemeToggle } from "@/components/ThemeToggle";
import { SALON_WHATSAPP_NUMBER, salonConfig } from "@/config/salon";

export function FloatingActions() {
  const waUrl = `https://wa.me/${SALON_WHATSAPP_NUMBER}`;

  return (
    <aside
      className="fixed bottom-4 right-3 sm:bottom-5 sm:right-4 z-30 grid gap-2"
      aria-label="Quick contact actions"
    >
      <div className="md:hidden">
        <ThemeToggle className="w-11 h-11 rounded-full border-[var(--gold-soft)] bg-ink text-surface shadow-lg" />
      </div>

      <a
        href={`tel:${salonConfig.contact.phoneE164}`}
        aria-label={`Call salon ${salonConfig.brand.name}`}
        title="Call salon"
        className="w-11 h-11 rounded-full bg-ink text-surface border border-[var(--gold-soft)] shadow-lg flex items-center justify-center hover:bg-gold hover:text-on-gold transition-colors"
      >
        <svg
          width="19"
          height="19"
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
      </a>

      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`WhatsApp ${salonConfig.brand.name}`}
        title="WhatsApp"
        className="w-11 h-11 rounded-full bg-ink text-surface border border-[var(--gold-soft)] shadow-lg flex items-center justify-center hover:bg-gold hover:text-on-gold transition-colors"
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 17a10 10 0 111 2l-3 2zM8 8q0 7 8 8l1-2-3-1-1 1-3-3 1-1-1-3z" />
        </svg>
      </a>
    </aside>
  );
}
