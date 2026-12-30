"use client";

import { useState } from "react";
import Image from "next/image";
import { salonConfig } from "@/config/salon";
import { Reveal } from "@/components/BrandMark";

const STYLE_NOTES = [
  { src: "/look0.webp", label: "Soft layers" },
  { src: "/look1.webp", label: "Textured fade" },
  { src: "/look2.webp", label: "Jasmine bridal bun" },
];

function BeforeAfterComparison({
  beforeSrc,
  afterSrc,
  title,
}: {
  beforeSrc: string;
  afterSrc: string;
  title: string;
}) {
  const [sliderPos, setSliderPos] = useState(55);

  return (
    <div className="space-y-3">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-rule bg-surface select-none">
        <Image
          src={afterSrc}
          alt={`${title} – After`}
          fill
          sizes="(max-width: 1024px) 100vw, 35vw"
          className="object-cover"
        />

        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
        >
          <Image
            src={beforeSrc}
            alt={`${title} – Before`}
            fill
            sizes="(max-width: 1024px) 100vw, 35vw"
            className="object-cover"
          />
        </div>

        <div
          className="absolute top-0 bottom-0 w-[1.5px] bg-surface shadow-[0_0_10px_rgba(22,20,18,0.35)] pointer-events-none"
          style={{ left: `${sliderPos}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-gold text-on-gold border border-surface flex items-center justify-center text-xs shadow-md">
            ↔
          </div>
        </div>

        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#251219]/85 text-[#ffece3] text-xs">
          Before
        </span>
        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-surface/90 text-ink text-xs border border-rule">
          After
        </span>

        <input
          type="range"
          min={5}
          max={95}
          value={sliderPos}
          onChange={(e) => setSliderPos(Number(e.target.value))}
          aria-label={`Compare before and after for ${title}`}
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
        />
      </div>

      <div className="flex items-center justify-between text-xs text-muted">
        <button
          type="button"
          onClick={() => setSliderPos(88)}
          className="hover:text-gold underline underline-offset-4 cursor-pointer"
        >
          Show Before
        </button>
        <span>Drag slider</span>
        <button
          type="button"
          onClick={() => setSliderPos(12)}
          className="hover:text-gold underline underline-offset-4 cursor-pointer"
        >
          Show After
        </button>
      </div>
    </div>
  );
}

export function GallerySection() {
  const [filter, setFilter] = useState<"All" | "Transformations" | "Interior">(
    "All"
  );

  const items =
    filter === "All"
      ? salonConfig.gallery
      : salonConfig.gallery.filter((item) => item.category === filter);

  const transformItem = salonConfig.gallery.find(
    (g) => g.beforeImage && g.afterImage
  );

  return (
    <section
      id="gallery"
      className="bg-surface border-t border-rule px-[7%] lg:px-[12%] py-14 lg:py-[6vw]"
    >
      <div className="mx-auto max-w-6xl space-y-12">
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <small className="bloom-eyebrow">03 &nbsp;/&nbsp; Gallery</small>
              <h2 className="font-display font-normal text-[clamp(44px,6vw,96px)] leading-none tracking-[-0.04em] text-ink my-6">
                Style <em className="italic text-gold">notes</em>
              </h2>
              <p className="max-w-[49ch] text-sm sm:text-base text-taupe leading-[1.65]">
                Look closely at the soft layers around the face, the clean edge
                of the fade and the jasmine tucked around the bun. Tap a look to
                book your visit.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-rule pb-1">
              {(["All", "Transformations", "Interior"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  aria-pressed={filter === tab}
                  className={`px-3 py-2 text-sm transition-colors cursor-pointer border-b-2 -mb-[5px] ${
                    filter === tab
                      ? "border-gold text-gold font-medium"
                      : "border-transparent text-taupe hover:text-ink"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        {/* Staggered 3-Column Editorial Photos */}
        <div className="grid grid-cols-2 lg:grid-cols-[1.2fr_0.9fr_1fr] gap-3 sm:gap-[2vw] items-start">
          {STYLE_NOTES.map((look, idx) => (
            <a
              key={look.label}
              href="#book"
              className={`group block overflow-hidden leading-[3] text-sm sm:text-base text-ink hover:text-gold transition-colors ${
                idx === 0 ? "col-span-2 lg:col-span-1" : ""
              } ${idx === 1 ? "lg:mt-[5vw]" : ""}`}
            >
              <div
                className={`overflow-hidden ${
                  idx === 1 ? "rounded-t-full" : "rounded-sm"
                }`}
              >
                <img
                  loading="lazy"
                  src={look.src}
                  alt={look.label}
                  className="w-full aspect-[4/5] object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>
              <span className="inline-block mt-1">{look.label} ↗</span>
            </a>
          ))}
        </div>

        {/* Before / After + Salon Space Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6 border-t border-rule items-start">
          {transformItem && transformItem.beforeImage && transformItem.afterImage && (
            <div className="lg:col-span-4 space-y-3">
              <p className="text-xs uppercase tracking-[0.18em] text-gold font-medium">
                Before &amp; After
              </p>
              <BeforeAfterComparison
                beforeSrc={transformItem.beforeImage}
                afterSrc={transformItem.afterImage}
                title={transformItem.title}
              />
            </div>
          )}

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {items.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="group overflow-hidden rounded-2xl border border-rule bg-ivory p-3"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
                  <Image
                    src={item.image}
                    alt={item.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="pt-3 px-1">
                  <p className="text-xs uppercase tracking-wider text-gold">
                    {item.category}
                  </p>
                  <h3 className="font-display text-xl text-ink mt-0.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-taupe mt-1">{item.caption}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
