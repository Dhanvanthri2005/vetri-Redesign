import type { ReactNode } from "react";
import Image from "next/image";

const GOLD = "var(--gold)";

interface OrganicShapeSpec {
  w: number;
  h: number;
  path: string;
}

/**
 * Generates an SVG path for the signature two-lobe staggered pill silhouette
 * seen on the CTA buttons and hero stat badge.
 */
function createStaggeredPillSpec(
  w: number,
  h: number,
  stepX: number,
  stepY: number,
  r: number
): OrganicShapeSpec {
  const x0 = 1.5;
  const y0 = 1.5;
  const xMax = w - 1.5;
  const yMax = h - 1.5;
  const topDipStart = xMax - stepX - 10;
  const topDipEnd = xMax - stepX + 4;
  const botDipStart = x0 + stepX + 10;
  const botDipEnd = x0 + stepX - 4;
  const topNotchY = y0 + stepY;
  const botNotchY = yMax - stepY;

  const path = [
    `M ${x0 + r} ${y0}`,
    `L ${topDipStart} ${y0}`,
    `C ${topDipStart + 7} ${y0}, ${topDipEnd - 5} ${topNotchY}, ${topDipEnd + 4} ${topNotchY}`,
    `L ${xMax - r * 0.75} ${topNotchY}`,
    `Q ${xMax} ${topNotchY} ${xMax} ${topNotchY + r * 0.85}`,
    `L ${xMax} ${yMax - r}`,
    `Q ${xMax} ${yMax} ${xMax - r} ${yMax}`,
    `L ${botDipStart} ${yMax}`,
    `C ${botDipStart - 7} ${yMax}, ${botDipEnd + 5} ${botNotchY}, ${botDipEnd - 4} ${botNotchY}`,
    `L ${x0 + r * 0.75} ${botNotchY}`,
    `Q ${x0} ${botNotchY} ${x0} ${botNotchY - r * 0.85}`,
    `L ${x0} ${y0 + r}`,
    `Q ${x0} ${y0} ${x0 + r} ${y0}`,
    "Z",
  ].join(" ");

  return { w, h, path };
}

const PILL_SPECS = {
  badge: createStaggeredPillSpec(74, 34, 10, 4.5, 11),
  sm: createStaggeredPillSpec(148, 46, 16, 6, 14),
  lg: createStaggeredPillSpec(224, 52, 18, 6.5, 16),
} as const;

interface OrganicPillProps {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: "solid" | "outline";
  size?: keyof typeof PILL_SPECS;
  className?: string;
}

/**
 * Signature staggered-pill button or link matching the mockup's organic CTA silhouette.
 */
export function OrganicPill({
  children,
  href,
  onClick,
  variant = "outline",
  size = "sm",
  className = "",
}: OrganicPillProps) {
  const spec = PILL_SPECS[size];
  const isSolid = variant === "solid";

  const content = (
    <span
      className={`relative inline-flex items-center justify-center font-medium transition-transform duration-200 hover:-translate-y-0.5 ${
        size === "badge"
          ? "px-4 py-1.5 text-xs text-gold"
          : size === "lg"
            ? "px-8 py-3.5 text-sm"
            : "px-7 py-2.5 text-sm"
      } ${
        isSolid
          ? "text-on-gold"
          : "text-gold group-hover:text-on-gold"
      } ${className}`}
    >
      <svg
        viewBox={`0 0 ${spec.w} ${spec.h}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <path
          d={spec.path}
          fill={isSolid ? GOLD : "transparent"}
          stroke={GOLD}
          strokeWidth="1.35"
          vectorEffect="non-scaling-stroke"
          className={
            isSolid
              ? "transition-colors duration-200 group-hover:fill-[var(--gold-hover)] group-hover:stroke-[var(--gold-hover)]"
              : "transition-colors duration-200 group-hover:fill-[var(--gold)]"
          }
        />
      </svg>
      <span className="relative z-10 whitespace-nowrap">{children}</span>
    </span>
  );

  if (href) {
    return (
      <a href={href} className="group inline-block focus:outline-none">
        {content}
      </a>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="group inline-block cursor-pointer focus:outline-none"
      >
        {content}
      </button>
    );
  }

  return content;
}

const HERO_FRAME_PATH =
  "M 0.14 0.02 H 0.75 C 0.80 0.02 0.83 0.05 0.83 0.10 V 0.11 Q 0.83 0.14 0.86 0.14 H 0.90 C 0.95 0.14 0.98 0.17 0.98 0.22 V 0.86 C 0.98 0.91 0.95 0.94 0.90 0.94 H 0.24 C 0.19 0.94 0.16 0.91 0.16 0.86 V 0.83 Q 0.16 0.80 0.13 0.80 H 0.10 C 0.05 0.80 0.02 0.77 0.02 0.72 V 0.10 C 0.02 0.05 0.05 0.02 0.14 0.02 Z";

interface HeroOrganicFrameProps {
  src: string;
  alt: string;
}

/**
 * Multi-lobed organic hero image frame with offset gold contour border.
 */
export function HeroOrganicFrame({ src, alt }: HeroOrganicFrameProps) {
  return (
    <div className="relative mx-auto w-full max-w-[460px] aspect-[460/480]">
      {/* Offset thin gold contour behind the image */}
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full -translate-x-2.5 translate-y-2.5"
      >
        <path
          d={HERO_FRAME_PATH}
          fill="none"
          stroke={GOLD}
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Clipped hero photograph */}
      <svg className="absolute h-0 w-0" aria-hidden="true">
        <defs>
          <clipPath id="hero-organic-clip" clipPathUnits="objectBoundingBox">
            <path d={HERO_FRAME_PATH} />
          </clipPath>
        </defs>
      </svg>

      <div
        className="relative h-full w-full overflow-hidden bg-linen"
        style={{ clipPath: "url(#hero-organic-clip)" }}
      >
        <Image
          src={src}
          alt={alt}
          fill
          sizes="(max-width: 1024px) 100vw, 460px"
          preload
          className="object-cover"
        />
      </div>
    </div>
  );
}
