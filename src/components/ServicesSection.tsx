"use client";

import { useEffect, useRef, useState } from "react";
import { salonConfig } from "@/config/salon";
import { Reveal } from "@/components/BrandMark";
import { formatDuration, formatINR } from "@/lib/format";
import type { SalonService, ServiceCategory } from "@/types/booking";

const CATEGORY_NOTES: Record<ServiceCategory | "All", string> = {
  All: "Browse our full unisex menu across hair, skin, spa, kids and bridal craft. Tap any service to add it to your booking.",
  Men: "Choose a signature cut for a fresh shape or a beard sculpt to tidy the cheeks and neckline. Book both if you’d like the sides of your haircut to blend into your beard.",
  Women:
    "Keep the length and add movement with layers, or choose a wash, cut and finish for a new shape. If you’re happy with your cut and have an evening out, try a blowout.",
  Kids: "A little trim keeps hair clear of curious eyes. Choose a wash and cut for a fuller refresh. For a first haircut, tell us what helps your child feel comfortable in the chair.",
  Bridal:
    "Planning a ceremony or reception? Share your outfit, jewellery and flowers so we can discuss hair and makeup together. For groom styling, let us know when the photographs begin.",
  Hair: "For new growth, ask about a root touch-up. For lighter ribbons of colour through the lengths, explore balayage. A daylight photo and details of past colour treatments will help us estimate your appointment time.",
  Skin: "Choose a clean-up for a shorter visit or a hydrating facial if you’d like more time in the chair. Tell us about any products or fragrances you prefer to avoid.",
  Spa: "A head massage fits into a short break. For a longer visit focused on conditioning your hair, ask about the hair spa and which treatment suits your texture.",
};

interface ServicesSectionProps {
  services?: SalonService[];
  selectedServiceIds: string[];
  onToggleService: (id: string) => void;
  activeCategory?: ServiceCategory | "All";
  onChangeCategory?: (category: ServiceCategory | "All") => void;
}

function ClockIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

type ServiceIconKind =
  | "scissors"
  | "scissors-star"
  | "beard"
  | "clipper"
  | "razor"
  | "brush"
  | "droplets"
  | "dryer"
  | "lotus"
  | "face"
  | "crown"
  | "hands";

function resolveServiceIconKind(svc: SalonService): ServiceIconKind {
  const key = `${svc.id} ${svc.name}`.toLowerCase();

  if (svc.category === "Kids" || key.includes("kids") || key.includes("junior") || key.includes("little")) {
    return key.includes("braid") || key.includes("floral") ? "dryer" : "scissors-star";
  }
  if (svc.category === "Bridal" || key.includes("bridal") || key.includes("muhurtham") || key.includes("reception")) {
    return "crown";
  }
  if (key.includes("fade")) return "clipper";
  if (key.includes("shav")) return "razor";
  if (key.includes("beard")) return "beard";
  if (key.includes("colour") || key.includes("color") || key.includes("balayage") || key.includes("grey") || key.includes("root")) {
    return "brush";
  }
  if (key.includes("massage") || key.includes("scalp") || key.includes("kansa")) {
    return "hands";
  }
  if (key.includes("spa") || key.includes("pedicure") || key.includes("mask")) {
    return "lotus";
  }
  if (key.includes("wash") || key.includes("bond") || key.includes("keratin") || key.includes("hydra")) {
    return key.includes("cut") ? "scissors" : "droplets";
  }
  if (key.includes("blowout") || key.includes("styling") || key.includes("drap") || key.includes("braid")) {
    return "dryer";
  }
  if (svc.category === "Skin" || key.includes("facial") || key.includes("brow") || key.includes("de-tan") || key.includes("clean-up")) {
    return "face";
  }
  return "scissors";
}

function ServiceTypeIcon({
  service,
  className = "",
}: {
  service: SalonService;
  className?: string;
}) {
  const kind = resolveServiceIconKind(service);
  const svgProps = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  switch (kind) {
    case "scissors":
      return (
        <svg {...svgProps}>
          <circle cx="6.5" cy="6.5" r="2.5" />
          <circle cx="6.5" cy="17.5" r="2.5" />
          <path d="M8.5 8.5 19 19" />
          <path d="M8.5 15.5 19 5" />
        </svg>
      );
    case "scissors-star":
      return (
        <svg {...svgProps}>
          <circle cx="6" cy="7" r="2.2" />
          <circle cx="6" cy="17" r="2.2" />
          <path d="M7.8 8.8 16.5 17.5" />
          <path d="M7.8 15.2 16.5 6.5" />
          <path d="M19.5 4v3M18 5.5h3" />
        </svg>
      );
    case "beard":
      return (
        <svg {...svgProps}>
          <path d="M5 9.5c0 5.5 3 9.5 7 9.5s7-4 7-9.5" />
          <path d="M5 9.5c1.5 1.2 3 1.5 4.5 1 1-.3 1.7-.8 2.5-.8s1.5.5 2.5.8c1.5.5 3 .2 4.5-1" />
          <path d="M9.5 13.5c1 .6 4 .6 5 0" />
        </svg>
      );
    case "clipper":
      return (
        <svg {...svgProps}>
          <rect x="8" y="6" width="8" height="14" rx="2.5" />
          <path d="M9 6V3.5M12 6V3.5M15 6V3.5" />
          <path d="M12 11v4" />
        </svg>
      );
    case "razor":
      return (
        <svg {...svgProps}>
          <path d="M5 17 15.5 6.5a2 2 0 0 1 2.8 2.8L7.8 19.8z" />
          <path d="M14.5 7.5 17 10" />
          <path d="M4 18.5c1.5 1.5 3.5 1.5 5 0" />
        </svg>
      );
    case "brush":
      return (
        <svg {...svgProps}>
          <path d="M14.5 4.5 19.5 9.5 11 18c-1.4 1.4-3.6 1.4-5 0s-1.4-3.6 0-5z" />
          <path d="M12.5 6.5 17.5 11.5" />
          <path d="M6 18 4.5 19.5" />
        </svg>
      );
    case "droplets":
      return (
        <svg {...svgProps}>
          <path d="M12 3.5s5 5.6 5 9.2a5 5 0 0 1-10 0c0-3.6 5-9.2 5-9.2z" />
          <path d="M17.5 15.5a2.5 2.5 0 0 0 2.5-2.5" />
        </svg>
      );
    case "dryer":
      return (
        <svg {...svgProps}>
          <path d="M4 9.5h9.5l4.5-2v7l-4.5-2H4a2 2 0 0 1 0-4z" />
          <path d="M9.5 12.5 11 19h2.5l-1-6.5" />
          <path d="M20 9.5h1.5M20 12.5h1.5" />
        </svg>
      );
    case "lotus":
      return (
        <svg {...svgProps}>
          <path d="M12 5c2.2 2.8 2.2 6.8 0 10.5-2.2-3.7-2.2-7.7 0-10.5z" />
          <path d="M12 15.5C8.5 15.5 5.5 13 4.5 9c3.2.4 5.8 2.2 7.5 6.5z" />
          <path d="M12 15.5c3.5 0 6.5-2.5 7.5-6.5-3.2.4-5.8 2.2-7.5 6.5z" />
          <path d="M7 18.5h10" />
        </svg>
      );
    case "face":
      return (
        <svg {...svgProps}>
          <path d="M6.5 11a5.5 6.8 0 1 0 11 0 5.5 6.8 0 1 0-11 0z" />
          <path d="M9.5 10.2h1M13.5 10.2h1" />
          <path d="M10.5 14.2c1 .7 2 .7 3 0" />
        </svg>
      );
    case "crown":
      return (
        <svg {...svgProps}>
          <path d="M4.5 17.5 3.5 8l4.5 4 4-6 4 6 4.5-4-1 9.5z" />
          <path d="M5 20h14" />
        </svg>
      );
    case "hands":
      return (
        <svg {...svgProps}>
          <path d="M6.5 14.5c-1.5-1.5-2-3.8-1-6 1.2 1.2 2.5 2.5 3.5 4" />
          <path d="M17.5 14.5c1.5-1.5 2-3.8 1-6-1.2 1.2-2.5 2.5-3.5 4" />
          <path d="M8.5 17c1.8 1.5 5.2 1.5 7 0" />
          <path d="M12 6.5v3" />
        </svg>
      );
  }
}

export function ServicesSection({
  services = salonConfig.services,
  selectedServiceIds,
  onToggleService,
  activeCategory: controlledCategory,
  onChangeCategory,
}: ServicesSectionProps) {
  const [internalCategory, setInternalCategory] = useState<
    ServiceCategory | "All"
  >(salonConfig.serviceCategories[0] || "Men");
  const [inView, setInView] = useState(false);
  const [mandalaRevealed, setMandalaRevealed] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{
    left: number;
    top: number;
    width: number;
    ready: boolean;
  }>({ left: 0, top: 0, width: 0, ready: false });

  const activeCategory = controlledCategory ?? internalCategory;
  const setActiveCategory = onChangeCategory ?? setInternalCategory;

  const visibleServices =
    activeCategory === "All"
      ? services
      : services.filter((s) => s.category === activeCategory);

  const selectedServices = services.filter((s) =>
    selectedServiceIds.includes(s.id)
  );
  const selectedTotal = selectedServices.reduce((sum, s) => sum + s.price, 0);
  const selectedDuration = selectedServices.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );

  const tabs: (ServiceCategory | "All")[] = [
    ...salonConfig.serviceCategories,
    "All",
  ];

  // Trigger word-by-word reveal when the service list scrolls into view
  useEffect(() => {
    const el = listRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.06 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Measure active category tab for the smooth sliding underline
  useEffect(() => {
    const updateIndicator = () => {
      const container = tabListRef.current;
      const activeBtn = tabRefs.current[activeCategory];
      if (!container || !activeBtn) return;
      setIndicator({
        left: activeBtn.offsetLeft,
        top: activeBtn.offsetTop + activeBtn.offsetHeight - 2,
        width: activeBtn.offsetWidth,
        ready: true,
      });
    };

    updateIndicator();
    window.addEventListener("resize", updateIndicator);
    return () => window.removeEventListener("resize", updateIndicator);
  }, [activeCategory]);

  // Gently reveal the mandala background when #services scrolls into view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setMandalaRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMandalaRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Subtle 10px vertical drift & 1.5deg rotation on desktop scroll (disabled on mobile & reduced-motion)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof window === "undefined") return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktopQuery = window.matchMedia("(min-width: 768px)");
    if (motionQuery.matches || !desktopQuery.matches) {
      el.style.setProperty("--services-mandala-y", "0px");
      el.style.setProperty("--services-mandala-rot", "0deg");
      return;
    }

    let rafId = 0;
    const updateParallax = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 1;
      const progress = Math.min(
        1,
        Math.max(0, (viewportH - rect.top) / (viewportH + rect.height))
      );
      const offsetY = (progress * 10).toFixed(2);
      const rot = (progress * 1.5).toFixed(2);
      el.style.setProperty("--services-mandala-y", `${offsetY}px`);
      el.style.setProperty("--services-mandala-rot", `${rot}deg`);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      id="services"
      ref={sectionRef}
      data-mandala-revealed={mandalaRevealed ? "true" : "false"}
      className="bg-ivory border-t border-rule px-5 sm:px-6 md:px-[6%] lg:px-[10%] py-14 lg:py-[6vw]"
    >
      <div id="plans" className="mx-auto max-w-6xl">
        <Reveal>
          <small className="bloom-eyebrow">02 &nbsp;/&nbsp; The salon menu</small>
          <h2 className="font-display font-medium text-section text-ink my-6">
            Crafted <em className="italic text-gold">Around You.</em>
          </h2>
        </Reveal>

        {/* Category Tabs */}
        <div
          ref={tabListRef}
          className="relative flex flex-nowrap sm:flex-wrap items-center gap-x-6 gap-y-1 sm:gap-x-9 overflow-x-auto sm:overflow-visible border-b border-rule font-[family-name:var(--font-service-sans),system-ui,sans-serif] pb-0.5"
          role="tablist"
          aria-label="Service categories"
        >
          {tabs.map((cat) => {
            const isSelected = activeCategory === cat;
            return (
              <button
                key={cat}
                ref={(el) => {
                  tabRefs.current[cat] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-pressed={isSelected}
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[46px] py-2.5 text-[17px] sm:text-[18px] font-semibold tracking-[-0.01em] transition-all duration-250 cursor-pointer active:scale-[0.98] ${
                  isSelected
                    ? "text-[#A83E20] dark:text-[#EA8262]"
                    : "text-[#301E14] dark:text-[#F2E7CB] hover:text-[#C64F2D] dark:hover:text-[#EA8262]"
                }`}
              >
                {cat}
              </button>
            );
          })}

          {indicator.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute h-[2.5px] rounded-full bg-[#C64F2D] dark:bg-[#EA8262] transition-all duration-300 ease-out"
              style={{
                left: `${indicator.left}px`,
                top: `${indicator.top}px`,
                width: `${indicator.width}px`,
              }}
            />
          )}
        </div>

        {/* Category Note */}
        <p
          aria-live="polite"
          className="max-w-[65ch] font-[family-name:var(--font-service-sans),system-ui,sans-serif] text-[16px] sm:text-[18px] font-medium text-[#49372D] dark:text-[#E8D8C3] leading-[1.6] my-6"
        >
          {CATEGORY_NOTES[activeCategory]}
        </p>

        {/* Dotted-Leader Menu Rows (Click to toggle selection for BookingWizard) */}
        <div
          ref={listRef}
          key={activeCategory}
          className="divide-y divide-rule/80"
        >
          {visibleServices.map((svc, idx) => {
            const isSelected = selectedServiceIds.includes(svc.id);
            const words = svc.name.split(" ");
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => onToggleService(svc.id)}
                aria-pressed={isSelected}
                style={{ animationDelay: `${Math.min(idx * 35, 210)}ms` }}
                className={`service-row-enter w-full text-left py-5 px-3 -mx-3 sm:px-4 sm:-mx-4 rounded-xl transition-all duration-250 cursor-pointer group ${
                  isSelected
                    ? "bg-[#F2E7CB]/55 dark:bg-[#3A2318] ring-1 ring-[#C64F2D]/60"
                    : "hover:bg-[#F2E7CB]/35 dark:hover:bg-[#352016]"
                }`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:gap-3.5 leading-snug text-[#301E14] dark:text-[#FFFCF6]">
                  <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
                    <span
                      className={`mt-1.5 sm:mt-2 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-250 ${
                        isSelected
                          ? "border-[#C64F2D] bg-[#C64F2D] text-[#FFFCF6] scale-100"
                          : "border-[#B8A583] dark:border-[#73503E] bg-transparent text-transparent group-hover:border-[#C64F2D] scale-95 group-hover:scale-100"
                      }`}
                      aria-hidden="true"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={`w-3.5 h-3.5 transition-all duration-250 ${
                          isSelected
                            ? "opacity-100 scale-100"
                            : "opacity-0 scale-50"
                        }`}
                      >
                        <path d="M3.5 8.5 6.5 11.5 12.5 5" />
                      </svg>
                    </span>

                    <span className="inline-flex items-start gap-2 min-w-0">
                      <ServiceTypeIcon
                        service={svc}
                        className={`mt-[5px] sm:mt-[6px] lg:mt-[6px] w-[19px] h-[19px] sm:w-[22px] sm:h-[22px] lg:w-6 lg:h-6 shrink-0 transition-all duration-200 ease-out motion-safe:group-hover:scale-110 ${
                          isSelected
                            ? "text-[#C64F2D] dark:text-[#EA8262]"
                            : "text-[#49372D] dark:text-[#F2E7CB] group-hover:text-[#C64F2D] dark:group-hover:text-[#EA8262]"
                        }`}
                      />

                      <span
                        className={`service-name-underline font-display text-[clamp(21px,2.2vw+10px,32px)] font-medium leading-[1.2] transition-colors duration-250 ${
                          isSelected
                            ? "text-[#A83E20] dark:text-[#EA8262]"
                            : "text-[#301E14] dark:text-[#FFFCF6] group-hover:text-[#A83E20] dark:group-hover:text-[#EA8262]"
                        }`}
                      >
                        {words.map((word, wIdx) => (
                          <span
                            key={`${svc.id}-w-${wIdx}`}
                            className={`service-word inline-block ${
                              inView ? "is-visible" : ""
                            }`}
                            style={{
                              transitionDelay: `${Math.min(wIdx * 32, 220)}ms`,
                            }}
                          >
                            {word}
                            {wIdx < words.length - 1 ? "\u00A0" : ""}
                          </span>
                        ))}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 pl-9 sm:pl-0 sm:contents font-[family-name:var(--font-service-sans),system-ui,sans-serif]">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2E7CB] dark:bg-[#3D271C] border border-[#E2D3B0] dark:border-[#5C3D2E] px-3 py-1 text-[15px] sm:text-[16px] font-semibold text-[#301E14] dark:text-[#F2E7CB] whitespace-nowrap tabular-nums shrink-0">
                      <ClockIcon className="w-4 h-4 text-[#A83E20] dark:text-[#EA8262] shrink-0" />
                      <span>{svc.durationMinutes} min</span>
                    </span>

                    <i className="hidden sm:block menu-leader" aria-hidden="true" />

                    <span
                      className={`text-[22px] sm:text-[24px] lg:text-[26px] font-bold tabular-nums whitespace-nowrap shrink-0 transition-colors duration-250 ${
                        isSelected
                          ? "text-[#A83E20] dark:text-[#EA8262]"
                          : "text-[#301E14] dark:text-[#FFFCF6]"
                      }`}
                    >
                      {formatINR(svc.price)}
                    </span>
                  </div>
                </div>

                {svc.description && (
                  <p className="mt-2.5 pl-9 font-[family-name:var(--font-service-sans),system-ui,sans-serif] text-[16px] sm:text-[18px] lg:text-[19px] font-medium leading-[1.6] text-[#49372D] dark:text-[#E8D8C3] max-w-[68ch]">
                    {svc.description}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Services Summary Bar -> #book */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rule bg-surface px-5 py-4 font-[family-name:var(--font-service-sans),system-ui,sans-serif]">
          <div className="space-y-1">
            <p className="text-[16px] font-semibold leading-[1.5] text-[#301E14] dark:text-[#FFFCF6]">
              {selectedServices.length === 0
                ? "Tap any service above to build your appointment"
                : `${selectedServices.length} service${selectedServices.length > 1 ? "s" : ""} selected · ${formatDuration(selectedDuration)}`}
            </p>
            {selectedServices.length > 0 && (
              <p className="text-[15px] sm:text-[16px] font-medium leading-[1.6] text-[#49372D] dark:text-[#E8D8C3]">
                {selectedServices.map((s) => s.name).join(" + ")} —{" "}
                <strong className="font-bold tabular-nums text-[#A83E20] dark:text-[#EA8262]">
                  {formatINR(selectedTotal)}
                </strong>
              </p>
            )}
          </div>
          <a
            href="#book"
            className="inline-flex items-center gap-3 rounded-full bg-ink text-surface px-6 min-h-[48px] text-[16px] font-semibold hover:bg-gold hover:text-on-gold transition-colors"
          >
            <span>Continue to Booking</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </section>
  );
}
