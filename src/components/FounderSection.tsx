"use client";

import { Reveal } from "@/components/BrandMark";

const HIGHLIGHTS = [
  { metric: "07+ Years", label: "Hands-on Salon Experience" },
  { metric: "Certified", label: "Specialised Hair & Skin Training" },
  { metric: "Bespoke", label: "Hair & Skin Care Expertise" },
];

export function FounderSection() {
  return (
    <section
      id="founder"
      className="bg-surface border-t border-rule px-5 sm:px-8 lg:px-10 py-16 lg:py-[90px] overflow-x-hidden"
    >
      <div className="mx-auto max-w-[1200px] grid grid-cols-1 lg:grid-cols-[40%_1fr] items-center gap-10 lg:gap-[60px]">
        {/* Left: Founder Portrait */}
        <Reveal>
          <div className="flex flex-col items-center">
            <div className="relative w-full max-w-[300px] lg:max-w-[380px] mx-auto">
              {/* Decorative offset outline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-2.5 translate-x-2 translate-y-2 rounded-t-[200px] rounded-b-2xl border border-gold-soft/60"
              />
              <figure className="relative m-0 aspect-[4/5] w-full overflow-hidden rounded-t-[190px] rounded-b-2xl border border-gold-soft/80 bg-ivory shadow-[0_18px_45px_-18px_rgba(41,28,20,0.25)] dark:shadow-[0_18px_45px_-18px_rgba(0,0,0,0.65)]">
                <img
                  src="/images/founder-santhosh.jpeg"
                  alt="Santhosh Kumar — Founder & Hair and Skin Care Specialist at Vetri Signature Salon"
                  data-no-dim
                  className="h-full w-full object-cover object-top"
                />
              </figure>
            </div>

            <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-gold-soft/60 bg-ivory px-4 py-1.5 text-[length:var(--text-label)] font-medium uppercase tracking-[0.2em] text-gold">
              Founder
            </span>
          </div>
        </Reveal>

        {/* Right: Biography & Signature */}
        <Reveal delayMs={100}>
          <div className="space-y-6 text-left">
            <div className="space-y-3">
              <small className="bloom-eyebrow">The person behind Vetri</small>
              <h2 className="font-display font-medium text-section text-ink">
                The Vision <em className="italic text-gold">Behind Vetri.</em>
              </h2>
            </div>

            <div className="space-y-1">
              <h3 className="font-display italic font-normal text-founder text-gold">
                Santhosh Kumar
              </h3>
              <p className="text-[length:var(--text-label)] font-medium uppercase tracking-[0.14em] text-taupe">
                Founder &amp; Hair and Skin Care Specialist
              </p>
            </div>

            {/* Thin decorative gold divider */}
            <div className="flex items-center gap-3" aria-hidden="true">
              <span className="h-px w-20 bg-gold-soft" />
              <span className="h-1.5 w-1.5 rounded-full bg-gold-soft" />
              <span className="h-px w-8 bg-gold-soft/50" />
            </div>

            <div className="space-y-4 text-[length:var(--text-body)] leading-[1.75] text-taupe max-w-[65ch]">
              <p>
                With around seven years of hands-on experience in hair care and
                skin care, Santhosh Kumar brings passion, creativity and
                professional knowledge to Vetri Signature Salon.
              </p>
              <p>
                Having completed specialised courses in hair care and skin care,
                he combines practical experience with modern grooming techniques
                and personalised attention.
              </p>
              <p>
                His vision is to make premium salon services accessible and
                affordable while helping every customer feel confident,
                comfortable and valued.
              </p>
            </div>

            {/* Decorative Signature */}
            <div className="pt-1">
              <p
                className="font-signature text-4xl sm:text-[42px] leading-none text-gold select-none"
                aria-label="Santhosh Kumar signature"
              >
                Santhosh Kumar
              </p>
            </div>

            {/* Experience Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-rule">
              {HIGHLIGHTS.map((item) => (
                <div key={item.metric} className="pt-3 space-y-0.5">
                  <span className="block font-display text-xl sm:text-2xl font-medium text-gold tabular-nums">
                    {item.metric}
                  </span>
                  <span className="block text-[length:var(--text-label)] text-taupe leading-snug">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <a
                href="#book"
                className="inline-flex items-center gap-4 rounded-full bg-ink text-surface px-7 min-h-[52px] text-[16px] font-semibold hover:bg-gold hover:text-on-gold transition-colors"
              >
                <span>Book Appointment</span>
                <span aria-hidden="true" className="text-lg font-normal leading-none">
                  ↗
                </span>
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
