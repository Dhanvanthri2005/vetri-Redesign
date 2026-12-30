"use client";

import { salonConfig } from "@/config/salon";
import type { ServiceCategory } from "@/types/booking";

interface HeroSectionProps {
  onSelectCategory?: (category: ServiceCategory) => void;
}

export function HeroSection({ onSelectCategory }: HeroSectionProps) {
  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-ivory"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 80% 50%, rgba(252, 149, 119, 0.22), transparent 55%)",
      }}
    >
      <div className="mx-auto grid grid-cols-1 lg:grid-cols-[51%_49%] items-center gap-10 lg:gap-8 px-[6%] py-10 lg:py-[4vw] pb-12 lg:pb-[5vw]">
        {/* Left Editorial Copy */}
        <div className="lg:pl-[2vw] space-y-6">
          <small className="bloom-eyebrow">Unisex salon &amp; bridal studio</small>

          <h1 className="font-display font-bold text-hero text-ink">
            Your Style.
            <br />
            <em className="bloom-underline-em font-semibold">Our Signature.</em>
          </h1>

          <p className="max-w-[62ch] text-[length:var(--text-body)] leading-[1.7] text-taupe">
            A tidy fade for Monday, a first haircut for your little one or a
            jasmine bun for your wedding. Visit {salonConfig.brand.name} in
            Chettipalayam for cuts, colour and styling for the whole family.
          </p>

          <div className="flex flex-wrap items-center gap-6 pt-1 text-[16px]">
            <a
              href="#book"
              className="inline-flex items-center gap-4 rounded-full bg-ink text-surface px-7 min-h-[54px] text-[16px] font-semibold hover:bg-gold hover:text-on-gold transition-colors"
            >
              <span>Book Appointment</span>
              <span aria-hidden="true" className="text-lg font-normal">↗</span>
            </a>
            <a
              href="#services"
              className="inline-flex items-center gap-2 min-h-[44px] text-[16px] font-medium text-ink hover:text-gold transition-colors"
            >
              View prices ↓
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-6 sm:gap-10 pt-4 text-[length:var(--text-label)] text-muted">
            <a
              href={salonConfig.contact.googleReviewsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="grid gap-1 hover:text-gold transition-colors"
            >
              <strong className="font-sans text-2xl sm:text-3xl font-semibold tabular-nums text-gold leading-none">
                4.5+ ★
              </strong>
              <span>Google rating ↗</span>
            </a>
            <div className="grid gap-1 border-l border-rule pl-6 sm:pl-10">
              <strong className="font-sans text-2xl sm:text-3xl font-semibold tabular-nums text-gold leading-none">
                60+
              </strong>
              <span>Walk-in clients</span>
            </div>
          </div>

          <div>
            <a
              href="#contact"
              className="inline-block text-sm text-ink underline decoration-[var(--gold-soft)] underline-offset-[5px] hover:text-gold transition-colors"
            >
              {salonConfig.contact.addressLine1} ↗
            </a>
          </div>
        </div>

        {/* Right Framed Promotional Poster */}
        <div className="relative w-full max-w-[540px] mx-auto lg:ml-auto lg:mr-0">
          <figure className="m-0 overflow-hidden border-[3px] border-[#d8d3cc] bg-[#eceae6] shadow-2xl">
            <img
              src="/images/hero-poster.jpg"
              alt="Vetri Signature Salon — Mens & Womens Affordable Salon featuring Haircut, Hair & Beauty, Beard, and Spa & Relax"
              data-no-dim
              className="block w-full aspect-square object-cover"
            />
          </figure>
        </div>
      </div>

      {/* Category Ribbon */}
      <div className="bloom-ribbon flex justify-start lg:justify-evenly gap-8 overflow-x-auto px-6 py-3.5">
        {salonConfig.serviceCategories.map((cat) => (
          <a
            key={cat}
            href="#services"
            onClick={() => onSelectCategory?.(cat)}
            className="font-display italic text-[20px] sm:text-[24px] tracking-wide whitespace-nowrap hover:text-[var(--gold-soft)] transition-colors"
          >
            {cat}
          </a>
        ))}
      </div>
    </section>
  );
}
