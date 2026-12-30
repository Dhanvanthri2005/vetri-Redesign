"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { salonConfig } from "@/config/salon";
import { Reveal } from "@/components/BrandMark";

const STORY_HIGHLIGHTS: {
  phrase: string;
  underline?: boolean;
  signature?: boolean;
}[] = [
  { phrase: "Vetri Signature Salon", underline: false },
  { phrase: "Vetri", underline: true, signature: true },
  { phrase: "triumph", underline: true, signature: true },
  { phrase: "honest consultations", underline: true },
  { phrase: "Indian hair textures", underline: false },
];

function renderHighlightedText(text: string, paraIdx: number) {
  const pattern = new RegExp(
    `(${STORY_HIGHLIGHTS.map((h) => h.phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "g"
  );
  const parts = text.split(pattern);

  return parts.map((part, idx) => {
    const match = STORY_HIGHLIGHTS.find((h) => h.phrase === part);
    if (!match) {
      return <Fragment key={`p${paraIdx}-${idx}`}>{part}</Fragment>;
    }
    return (
      <em
        key={`p${paraIdx}-${idx}`}
        className={`story-highlight italic font-medium not-italic-reset ${
          match.signature ? "story-signature" : ""
        } ${match.underline ? "story-hand-underline" : ""}`}
      >
        {part}
      </em>
    );
  });
}

export function AboutSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  const waAskUrl = `https://wa.me/${salonConfig.contact.whatsappDigits}?text=${encodeURIComponent(
    "Who is available today?"
  )}`;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Subtle 10px scroll-based background movement on desktop only (disabled on mobile & reduced-motion)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof window === "undefined") return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    if (motionQuery.matches || !desktopQuery.matches) {
      el.style.setProperty("--about-floral-y", "0px");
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
      const offset = (progress - 0.5) * 20; // -10px to +10px subtle shift
      el.style.setProperty("--about-floral-y", `${offset.toFixed(2)}px`);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="about"
      data-story-revealed={revealed ? "true" : "false"}
      className="relative overflow-hidden bg-[#FFFAF2] dark:bg-[#2C1A12] border-t border-rule px-5 sm:px-6 md:px-[6%] lg:px-[10%] py-14 lg:py-[6vw]"
    >
      <span id="story" className="absolute top-0" />
      <div className="relative z-10 mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-[40%_1fr] items-start lg:items-center gap-8 lg:gap-x-[8%] lg:gap-y-4">
        {/* Heading: First on mobile, Top-right on desktop */}
        <div className="order-1 lg:col-start-2 lg:row-start-1">
          <Reveal>
            <small className="bloom-eyebrow story-eyebrow">
              01 &nbsp;/&nbsp; About us
            </small>
            <h2 className="story-heading font-semibold text-[#301E14] dark:text-[#FFFCF6] mt-4 mb-2 lg:my-4">
              Where Every <em className="story-heading-em italic">Detail</em>{" "}
              Matters.
            </h2>
          </Reveal>
        </div>

        {/* Tilted Arched Photo: Second on mobile, Left column spanning rows on desktop */}
        <div className="order-2 lg:col-start-1 lg:row-start-1 lg:row-span-2">
          <Reveal>
            <div className="mx-auto w-[76%] max-w-[340px] lg:max-w-none lg:w-full">
              <img
                loading="lazy"
                src="/images/our-story-hair.jpg"
                alt="Natural wavy men's hairstyle with wooden comb at Vetri Signature Salon"
                className="w-full aspect-[0.8] object-cover object-center bloom-arch-tilt"
              />
            </div>
          </Reveal>
        </div>

        {/* Editorial Story & Pillars: Third on mobile, Bottom-right on desktop */}
        <div className="order-3 lg:col-start-2 lg:row-start-2">
          <Reveal>
            <div className="space-y-6 max-w-[65ch]">
              {salonConfig.brand.storyParagraphs.map((para, idx) => {
                const isOpening = idx === 0;
                const firstChar = isOpening ? para.slice(0, 1) : "";
                const restText = isOpening ? para.slice(1) : para;

                return (
                  <p
                    key={idx}
                    style={{ transitionDelay: `${idx * 110}ms` }}
                    className={`story-line-reveal ${
                      isOpening
                        ? "story-opening-statement text-[22px] sm:text-[26px] lg:text-[29px] leading-[1.65] text-[#301E14] dark:text-[#FFFCF6]"
                        : "story-body-paragraph text-[16px] sm:text-[18px] lg:text-[19px] font-medium leading-[1.72] text-[#49372D] dark:text-[#E8D8C3]"
                    }`}
                  >
                    {isOpening && (
                      <span className="story-drop-cap" aria-hidden="true">
                        {firstChar}
                      </span>
                    )}
                    {isOpening && (
                      <span className="sr-only">{firstChar}</span>
                    )}
                    {renderHighlightedText(restText, idx)}
                  </p>
                );
              })}
            </div>
          </Reveal>

          {/* Editorial Pillars */}
          <div className="mt-10 border-t border-rule">
            {salonConfig.pillars.map((pillar, idx) => (
              <div
                key={pillar.number}
                className="py-5 border-b border-rule grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-5 items-baseline"
              >
                <span
                  style={{ transitionDelay: `${120 + idx * 90}ms` }}
                  className="story-pillar-num sm:col-span-2 text-[22px] sm:text-[26px] font-semibold tracking-[0.04em] text-[#A83D20] dark:text-[#EA8262]"
                >
                  {pillar.number}
                </span>
                <h3
                  style={{ transitionDelay: `${160 + idx * 90}ms` }}
                  className="story-feature-heading sm:col-span-4 text-[22px] sm:text-[26px] lg:text-[29px] font-bold leading-[1.2] text-[#301E14] dark:text-[#FFFCF6]"
                >
                  {pillar.title}
                </h3>
                <p
                  style={{ transitionDelay: `${210 + idx * 90}ms` }}
                  className="story-feature-desc sm:col-span-6 text-[16px] sm:text-[17px] lg:text-[18px] font-medium leading-[1.68] text-[#49372D] dark:text-[#E8D8C3]"
                >
                  {pillar.body}
                </p>
              </div>
            ))}
          </div>

          {/* Expandable Details */}
          <div className="mt-5 story-body-paragraph">
            <details className="py-4 border-t border-rule group">
              <summary className="cursor-pointer text-[16px] sm:text-[17px] font-semibold text-[#301E14] dark:text-[#FFFCF6] hover:text-[#A83D20] dark:hover:text-[#EA8262] transition-colors">
                Who will style my hair?
              </summary>
              <div className="pt-3 space-y-2 text-[16px] leading-[1.68] text-[#49372D] dark:text-[#E8D8C3]">
                <p>
                  Have a favourite stylist? Mention their name when you book. If
                  it’s your first visit, tell us what you have in mind and we’ll
                  help you choose.
                </p>
                <a
                  href={waAskUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#A83D20] dark:text-[#EA8262] underline underline-offset-4 hover:text-[#301E14] dark:hover:text-[#FFFCF6]"
                >
                  Ask who’s in today ↗
                </a>
              </div>
            </details>

            <details className="py-4 border-t border-b border-rule group">
              <summary className="cursor-pointer text-[16px] sm:text-[17px] font-semibold text-[#301E14] dark:text-[#FFFCF6] hover:text-[#A83D20] dark:hover:text-[#EA8262] transition-colors">
                Customer reviews
              </summary>
              <div className="pt-3 text-[16px] leading-[1.68] text-[#49372D] dark:text-[#E8D8C3]">
                <a
                  href={salonConfig.contact.googleReviewsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#A83D20] dark:text-[#EA8262] underline underline-offset-4 hover:text-[#301E14] dark:hover:text-[#FFFCF6]"
                >
                  Read Google reviews ↗
                </a>
              </div>
            </details>
          </div>
        </div>
      </div>
    </section>
  );
}
