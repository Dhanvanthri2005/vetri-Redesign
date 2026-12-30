"use client";

import Image from "next/image";
import { salonConfig } from "@/config/salon";
import { Reveal } from "@/components/BrandMark";

interface StylistsSectionProps {
  onSelectStylist: (stylistName: string) => void;
}

export function StylistsSection({ onSelectStylist }: StylistsSectionProps) {
  return (
    <section
      id="stylists"
      className="bg-ivory border-t border-rule px-[7%] lg:px-[12%] py-14 lg:py-[6vw]"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pb-10 border-b border-rule">
            <div className="lg:col-span-7">
              <small className="bloom-eyebrow">The Artisans</small>
              <h2 className="font-display font-normal text-[clamp(40px,5.2vw,76px)] leading-none tracking-[-0.04em] text-ink mt-5">
                Hands you’ll trust with your{" "}
                <em className="italic text-gold">next chapter.</em>
              </h2>
            </div>
            <p className="lg:col-span-5 text-sm sm:text-base text-taupe leading-relaxed lg:text-right max-w-md lg:ml-auto">
              Every stylist trains in texture-first cutting and calm
              communication—so you never leave wondering what happened in the
              chair.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12">
          {salonConfig.stylists.map((stylist, index) => {
            const firstName = stylist.name.split(" ")[0];
            return (
              <Reveal
                key={stylist.id}
                delayMs={index * 80}
                className={index === 1 ? "md:mt-10" : ""}
              >
                <article className="group flex flex-col">
                  <div className="rounded-t-full overflow-hidden border border-rule bg-surface p-2 shadow-sm">
                    <div className="overflow-hidden rounded-t-full bg-ivory aspect-[3/4] relative">
                      <Image
                        src={stylist.image}
                        alt={`${stylist.name}, ${stylist.role}`}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                      />
                    </div>
                  </div>

                  <div className="mt-6 flex items-baseline justify-between gap-2 border-b border-rule pb-3.5">
                    <div>
                      <h3 className="font-display text-2xl font-normal text-ink">
                        {stylist.name}
                      </h3>
                      <p className="text-xs text-taupe mt-1">{stylist.role}</p>
                    </div>
                    <span className="text-xs text-gold shrink-0">
                      {stylist.experience}
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-muted">
                    Specialty: {stylist.specialty}
                  </p>
                  <p className="mt-2 text-sm text-taupe leading-relaxed flex-1">
                    {stylist.bio}
                  </p>

                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => onSelectStylist(stylist.name)}
                      className="inline-flex items-center gap-2 text-sm font-medium text-gold underline decoration-[var(--gold-soft)] underline-offset-4 hover:text-ink transition-colors cursor-pointer"
                    >
                      Request {firstName} in Booking →
                    </button>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
