"use client";

import { useEffect, useRef, useState } from "react";
import { salonConfig } from "@/config/salon";
import type { ServiceCategory } from "@/types/booking";

export function VetriMonogram({
  className = "w-9 h-9",
  variant = "auto",
}: {
  className?: string;
  variant?: "auto" | "dark" | "light";
}) {
  if (salonConfig.images.customLogoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={salonConfig.images.customLogoUrl}
        alt={salonConfig.brand.name}
        className={`${className} object-contain dark:brightness-95`}
      />
    );
  }

  const stroke =
    variant === "light"
      ? "#F2EBDD"
      : variant === "dark"
        ? "#161412"
        : "var(--ink)";
  const accent = "var(--gold)";

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="24"
        cy="24"
        r="22.25"
        stroke={stroke}
        strokeOpacity="0.28"
        strokeWidth="1"
      />
      {/* Interlaced editorial V + subtle shear lines */}
      <path
        d="M14.5 14L24 35L33.5 14"
        stroke={stroke}
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.5 14L24 27.5L29.5 14"
        stroke={accent}
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 14H17.5M30.5 14H36"
        stroke={stroke}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <circle cx="24" cy="10.5" r="1.25" fill={accent} />
    </svg>
  );
}

export function CategoryIcon({
  category,
  className = "w-4 h-4",
}: {
  category: ServiceCategory;
  className?: string;
}) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.35,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  switch (category) {
    case "Men":
      // Barber comb
      return (
        <svg {...common}>
          <path d="M5 6h14a2 2 0 0 1 2 2v2H3V8a2 2 0 0 1 2-2Z" />
          <path d="M5 10v7M8.5 10v7M12 10v7M15.5 10v7M19 10v7" />
        </svg>
      );
    case "Women":
      // Hand mirror
      return (
        <svg {...common}>
          <ellipse cx="12" cy="9" rx="5.5" ry="6.5" />
          <path d="M12 15.5V21.5M9.5 19h5" />
        </svg>
      );
    case "Kids":
      // Gentle star sprout
      return (
        <svg {...common}>
          <path d="M12 3l1.9 5.3L19.5 9l-4.2 3.7L16.4 18 12 15.1 7.6 18l1.1-5.3L4.5 9l5.6-.7L12 3Z" />
        </svg>
      );
    case "Bridal":
      // Jasmine arch / tiara line
      return (
        <svg {...common}>
          <path d="M4 17c2.5-6 5.2-9 8-9s5.5 3 8 9" />
          <path d="M4 17h16" />
          <circle cx="12" cy="5.5" r="1.5" />
          <circle cx="7.5" cy="8.5" r="1" />
          <circle cx="16.5" cy="8.5" r="1" />
        </svg>
      );
    case "Skin":
      // Botanical droplet
      return (
        <svg {...common}>
          <path d="M12 3.5c-3.8 4.9-6 8.1-6 11a6 6 0 0 0 12 0c0-2.9-2.2-6.1-6-11Z" />
          <path d="M9.5 15.5a3 3 0 0 0 2.5 2.5" />
        </svg>
      );
    case "Hair":
      // Shears
      return (
        <svg {...common}>
          <circle cx="6.5" cy="17.5" r="2.5" />
          <circle cx="17.5" cy="17.5" r="2.5" />
          <path d="M8.3 15.7L17.5 4.5M15.7 15.7L6.5 4.5" />
        </svg>
      );
    case "Spa":
      // Warm oil / ritual bowl
      return (
        <svg {...common}>
          <path d="M4 13h16a7 7 0 0 1-16 0Z" />
          <path d="M9 9c0-1.5 1-2.5 0-4M15 9c0-1.5 1-2.5 0-4M12 8.5c0-1.5 1-2.5 0-4" />
        </svg>
      );
  }
}

export function Reveal({
  children,
  className = "",
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`reveal-up ${visible ? "is-visible" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
