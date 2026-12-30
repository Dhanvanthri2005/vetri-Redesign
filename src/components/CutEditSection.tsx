"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { salonConfig } from "@/config/salon";
import { buildWhatsAppUrl } from "@/lib/format";
import { Reveal } from "@/components/BrandMark";

export interface CutEditItem {
  id: string;
  number: string;
  name: string;
  description: string;
  image: string;
  alt: string;
  style?: string;
  bestSuitedFor?: string;
}

export const CUT_EDIT_COLLECTION: CutEditItem[] = [
  {
    id: "textured-wavy-fade",
    number: "01",
    name: "Textured Wavy Fade",
    description:
      "A clean and contemporary fade with naturally textured waves, sharp sides and effortless volume. Perfect for a polished everyday look.",
    image: "/images/cut-edit/textured-wavy-fade.webp",
    alt: "Textured Wavy Fade — men's haircut with textured waves and clean fade",
  },
  {
    id: "modern-wavy-mullet",
    number: "02",
    name: "Modern Wavy Mullet",
    description:
      "A bold combination of textured waves, tapered temples and extended length at the back. Designed for those who love individuality.",
    image: "/images/cut-edit/modern-wavy-mullet.webp",
    alt: "Modern Wavy Mullet — men's haircut with tapered temples and wavy length at the back",
  },
  {
    id: "wavy-flow",
    number: "03",
    name: "Wavy Flow",
    description:
      "Natural movement, soft layers and effortless elegance. A versatile hairstyle that enhances your natural hair texture.",
    image: "/images/cut-edit/wavy-flow.webp",
    alt: "Wavy Flow — men's haircut with soft natural layers and movement",
  },
  {
    id: "wavy-quiff-with-taper",
    number: "04",
    name: "Wavy Quiff with Taper",
    description:
      "Defined volume at the front, smooth tapered sides and a sophisticated finish. A timeless balance of classic and modern styling.",
    image: "/images/cut-edit/wavy-quiff-taper.webp",
    alt: "Wavy Quiff with Taper — men's haircut with defined front volume and tapered sides",
  },
];

export const WOMEN_CUT_EDIT_COLLECTION: CutEditItem[] = [
  {
    id: "butterfly-layers",
    number: "01",
    name: "Butterfly Layers",
    description:
      "Soft, cascading layers with dramatic volume and beautifully feathered ends. Designed to frame the face while maintaining length and natural movement.",
    style: "Voluminous & Elegant",
    bestSuitedFor: "Medium to long hair",
    image: "/images/cut-edit/butterfly-layers.webp",
    alt: "Butterfly Layers — women's hairstyle with cascading layers and feathered ends",
  },
  {
    id: "hollywood-blowout",
    number: "02",
    name: "Hollywood Blowout",
    description:
      "A luxurious, salon-finished hairstyle featuring smooth layers, lifted roots and beautifully curved ends for a glamorous, timeless appearance.",
    style: "Glossy & Sophisticated",
    bestSuitedFor: "Medium to long hair",
    image: "/images/cut-edit/hollywood-blowout.webp",
    alt: "Hollywood Blowout — women's hairstyle with smooth layers and lifted roots",
  },
  {
    id: "feathered-curtain-layers",
    number: "03",
    name: "Feathered Curtain Layers",
    description:
      "Soft curtain-style face-framing layers blended with feathered lengths and outward-flipped ends. A modern, flowing hairstyle with effortless movement.",
    style: "Soft & Contemporary",
    bestSuitedFor: "Medium to long hair",
    image: "/images/cut-edit/feathered-curtain-layers.webp",
    alt: "Feathered Curtain Layers — women's hairstyle with face-framing layers and flipped ends",
  },
  {
    id: "bouncy-layered-blowout",
    number: "04",
    name: "Bouncy Layered Blowout",
    description:
      "A beautifully structured layered haircut with natural volume, soft curves and airy movement. Perfect for an elegant everyday appearance.",
    style: "Natural & Bouncy",
    bestSuitedFor: "Medium-length hair",
    image: "/images/cut-edit/bouncy-layered-blowout.webp",
    alt: "Bouncy Layered Blowout — women's medium-length layered haircut with airy volume",
  },
];

interface CutEditSectionProps {
  sectionId?: string;
  items?: CutEditItem[];
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  collectionAriaLabel?: string;
  buildMessage?: (haircutName: string) => string;
}

function defaultBuildMessage(haircutName: string): string {
  return `Hi Vetri Signature Salon, Im interested in the ${haircutName}. I would like to book an appointment. Please let me know the available timings.`;
}

export function CutEditSection({
  sectionId = "cut-edit",
  items = CUT_EDIT_COLLECTION,
  eyebrow = "MENS HAIR COLLECTION",
  title = "The Cut Edit",
  subtitle = "Discover your next signature look. Explore our curated collection of modern haircuts, tailored to your personality and style.",
  collectionAriaLabel = "Curated haircut collection",
  buildMessage = defaultBuildMessage,
}: CutEditSectionProps) {
  const headingId = `${sectionId}-heading`;
  const lightboxTitleId = `${sectionId}-lightbox-title`;
  const buildBookLookUrl = (haircutName: string) =>
    buildWhatsAppUrl(salonConfig.contact.whatsappDigits, buildMessage(haircutName));
  const carouselRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const [activeSlide, setActiveSlide] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [bgRevealed, setBgRevealed] = useState(false);

  // Subtle background fade-in when scrolling into view (used by #womens-edit)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setBgRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setBgRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
  }, []);

  const showPrevLightbox = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null ? null : (prev - 1 + items.length) % items.length
    );
  }, [items.length]);

  const showNextLightbox = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null ? null : (prev + 1) % items.length
    );
  }, [items.length]);

  // Keyboard navigation & body scroll lock for enlarged preview modal
  useEffect(() => {
    if (lightboxIndex === null) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") showPrevLightbox();
      else if (e.key === "ArrowRight") showNextLightbox();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, closeLightbox, showPrevLightbox, showNextLightbox]);

  // Track active slide on mobile horizontal scroll
  const handleCarouselScroll = useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    const cards = Array.from(el.children) as HTMLElement[];
    if (cards.length === 0) return;

    const scrollCenter = el.scrollLeft + el.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Infinity;

    cards.forEach((card, idx) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const dist = Math.abs(scrollCenter - cardCenter);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });

    setActiveSlide(closestIdx);
  }, []);

  const scrollToSlide = useCallback((index: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(items.length - 1, index));
    const card = el.children[clamped] as HTMLElement | undefined;
    if (card) {
      card.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
    setActiveSlide(clamped);
  }, [items.length]);

  const handleLightboxTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchStartY.current = e.touches[0]?.clientY ?? null;
  };

  const handleLightboxTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
    const dx = endX - touchStartX.current;
    const dy = endY - touchStartY.current;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) showNextLightbox();
      else showPrevLightbox();
    } else if (dy > 80 && Math.abs(dy) > Math.abs(dx)) {
      closeLightbox();
    }

    touchStartX.current = null;
    touchStartY.current = null;
  };

  const activeLightboxItem =
    lightboxIndex !== null ? items[lightboxIndex] ?? null : null;

  return (
    <section
      id={sectionId}
      ref={sectionRef}
      data-bg-revealed={bgRevealed ? "true" : "false"}
      aria-labelledby={headingId}
      className="cut-edit-section border-t border-rule px-5 sm:px-8 lg:px-10 py-16 lg:py-[92px] overflow-x-clip"
    >
      <div className="mx-auto max-w-[1280px]">
        {/* Editorial Section Header */}
        <Reveal>
          <div className="mx-auto max-w-[680px] text-center space-y-4">
            <small className="bloom-eyebrow justify-center">{eyebrow}</small>
            <h2
              id={headingId}
              className="font-display font-medium text-section text-ink"
            >
              {title}
            </h2>
            <p className="text-[16px] sm:text-[17px] leading-[1.7] text-taupe mx-auto max-w-[56ch]">
              {subtitle}
            </p>
          </div>
        </Reveal>

        {/* Responsive Grid (Tablet 2-col, Desktop 4-col) & Mobile Swipeable Carousel */}
        <div
          ref={carouselRef}
          onScroll={handleCarouselScroll}
          aria-label={collectionAriaLabel}
          className="cut-edit-track mt-12 md:mt-14 flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-7 lg:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory scroll-smooth pb-3 md:pb-0 -mx-5 px-5 md:mx-0 md:px-0"
        >
          {items.map((item, index) => (
            <Reveal
              key={item.id}
              delayMs={index * 90}
              className="snap-center shrink-0 w-[82%] sm:w-[68%] md:w-auto flex"
            >
              <article className="cut-edit-card group flex flex-col justify-between w-full">
                <div>
                  {/* Arch Image Frame with Champagne Gold Border */}
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    aria-label={`View enlarged preview of ${item.name}`}
                    className="cut-edit-frame relative block w-full aspect-[4/5] overflow-hidden cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    <img
                      src={item.image}
                      alt={item.alt}
                      loading="lazy"
                      decoding="async"
                      data-no-dim
                      className="cut-edit-img h-full w-full object-cover object-top"
                    />
                    <span
                      aria-hidden="true"
                      className="cut-edit-zoom-badge pointer-events-none"
                    >
                      View
                    </span>
                  </button>

                  {/* Editorial Number & Title */}
                  <div className="mt-5 flex items-baseline gap-3">
                    <span className="cut-edit-num shrink-0 font-display text-[13px] tracking-[0.18em] tabular-nums">
                      {item.number}
                    </span>
                    <h3 className="cut-edit-title font-display text-[22px] sm:text-[23px] font-medium leading-snug text-ink">
                      <span className="cut-edit-title-underline">
                        {item.name}
                      </span>
                    </h3>
                  </div>

                  {/* Readable Description (>= 16px) */}
                  <p className="mt-2.5 text-[16px] leading-[1.65] text-taupe">
                    {item.description}
                  </p>

                  {(item.style || item.bestSuitedFor) && (
                    <dl className="mt-3.5 pt-3 border-t border-[#C6A477]/35 space-y-1 text-[14px] leading-snug text-taupe">
                      {item.style && (
                        <div className="flex flex-wrap gap-x-1.5">
                          <dt className="font-medium text-ink">Style:</dt>
                          <dd>{item.style}</dd>
                        </div>
                      )}
                      {item.bestSuitedFor && (
                        <div className="flex flex-wrap gap-x-1.5">
                          <dt className="font-medium text-ink">Best suited for:</dt>
                          <dd>{item.bestSuitedFor}</dd>
                        </div>
                      )}
                    </dl>
                  )}
                </div>

                {/* Book This Look WhatsApp CTA */}
                <div className="mt-5 pt-1">
                  <a
                    href={buildBookLookUrl(item.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cut-edit-book-btn inline-flex items-center justify-center gap-2 rounded-full px-5 min-h-[44px] text-[15px] font-medium transition-all duration-300"
                  >
                    <span>Book This Look</span>
                    <span aria-hidden="true" className="text-base leading-none">
                      ↗
                    </span>
                  </a>
                </div>
              </article>
            </Reveal>
          ))}
        </div>

        {/* Mobile Carousel Navigation Indicators */}
        <div
          className="mt-6 flex md:hidden items-center justify-center gap-4"
          aria-label="Carousel navigation"
        >
          <button
            type="button"
            onClick={() => scrollToSlide(activeSlide - 1)}
            disabled={activeSlide === 0}
            aria-label="Previous hairstyle"
            className="cut-edit-nav-btn inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#C6A477]/60 text-ink disabled:opacity-35 transition-opacity"
          >
            <span aria-hidden="true">←</span>
          </button>

          <div className="flex items-center gap-2" role="tablist" aria-label="Select hairstyle slide">
            {items.map((item, idx) => {
              const isActive = idx === activeSlide;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Show ${item.number} ${item.name}`}
                  onClick={() => scrollToSlide(idx)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    isActive
                      ? "w-7 bg-[#C64F2D]"
                      : "w-2 bg-[#C6A477]/55 hover:bg-[#C6A477]"
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollToSlide(activeSlide + 1)}
            disabled={activeSlide === items.length - 1}
            aria-label="Next hairstyle"
            className="cut-edit-nav-btn inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#C6A477]/60 text-ink disabled:opacity-35 transition-opacity"
          >
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>

      {/* Enlarged Preview Lightbox Modal */}
      {activeLightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={lightboxTitleId}
          onClick={closeLightbox}
          onTouchStart={handleLightboxTouchStart}
          onTouchEnd={handleLightboxTouchEnd}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#301E14]/85 backdrop-blur-sm p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[520px] rounded-2xl border border-[#C6A477]/70 bg-[#FFFAF2] dark:bg-[#23140E] p-4 sm:p-6 shadow-2xl"
          >
            {/* Accessible Close Button */}
            <button
              type="button"
              onClick={closeLightbox}
              aria-label="Close enlarged hairstyle preview"
              className="absolute right-3 top-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#C6A477]/70 bg-[#FFFAF2]/95 dark:bg-[#301E14]/95 text-[#301E14] dark:text-[#FFFAF2] hover:border-[#C64F2D] hover:text-[#C64F2D] transition-colors"
            >
              <span aria-hidden="true" className="text-xl leading-none">
                ×
              </span>
            </button>

            <div className="mx-auto max-w-[360px]">
              <div className="aspect-[4/5] w-full overflow-hidden rounded-t-[180px] rounded-b-xl border border-[#C6A477] bg-[#F2E7CB]/40">
                <img
                  src={activeLightboxItem.image}
                  alt={activeLightboxItem.alt}
                  data-no-dim
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>

            <div className="mt-5 text-center space-y-2">
              <span className="block font-display text-xs tracking-[0.2em] text-[#C6A477] tabular-nums">
                {activeLightboxItem.number} / 0{items.length}
              </span>
              <h3
                id={lightboxTitleId}
                className="font-display text-2xl font-medium text-[#301E14] dark:text-[#FFFAF2]"
              >
                {activeLightboxItem.name}
              </h3>
              <p className="text-[16px] leading-relaxed text-[#523A2E] dark:text-[#E6D6B3]">
                {activeLightboxItem.description}
              </p>
              {(activeLightboxItem.style || activeLightboxItem.bestSuitedFor) && (
                <p className="text-[14px] text-[#523A2E] dark:text-[#E6D6B3]">
                  {activeLightboxItem.style && (
                    <>
                      <strong className="font-medium text-[#301E14] dark:text-[#FFFAF2]">
                        Style:
                      </strong>{" "}
                      {activeLightboxItem.style}
                    </>
                  )}
                  {activeLightboxItem.style && activeLightboxItem.bestSuitedFor && " · "}
                  {activeLightboxItem.bestSuitedFor && (
                    <>
                      <strong className="font-medium text-[#301E14] dark:text-[#FFFAF2]">
                        Best suited for:
                      </strong>{" "}
                      {activeLightboxItem.bestSuitedFor}
                    </>
                  )}
                </p>
              )}

              <div className="pt-3 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={showPrevLightbox}
                  aria-label="Previous hairstyle"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#C6A477]/70 text-[#301E14] dark:text-[#FFFAF2] hover:border-[#C64F2D] hover:text-[#C64F2D] transition-colors"
                >
                  ←
                </button>
                <a
                  href={buildBookLookUrl(activeLightboxItem.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#301E14] dark:bg-[#C64F2D] text-[#FFFAF2] px-6 min-h-[44px] text-[15px] font-medium hover:bg-[#C64F2D] dark:hover:bg-[#E07655] transition-colors"
                >
                  <span>Book This Look</span>
                  <span aria-hidden="true">↗</span>
                </a>
                <button
                  type="button"
                  onClick={showNextLightbox}
                  aria-label="Next hairstyle"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#C6A477]/70 text-[#301E14] dark:text-[#FFFAF2] hover:border-[#C64F2D] hover:text-[#C64F2D] transition-colors"
                >
                  →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
