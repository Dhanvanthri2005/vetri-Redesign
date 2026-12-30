import type { Metadata } from "next";
import {
  Bodoni_Moda,
  Cormorant_Garamond,
  Manrope,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";

import { salonConfig } from "@/config/salon";
import "./globals.css";

import "./vetri-ui.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-service-sans",
  display: "swap",
});

const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-story-heading",
  display: "swap",
});

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-story-italic",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-story-body",
  display: "swap",
});

const bodoniModa = Bodoni_Moda({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-story-num",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(salonConfig.contact.siteUrl),
  title: {
    default: `${salonConfig.brand.name} — Where Beauty Meets Artistry.`,
    template: `%s | ${salonConfig.brand.name}`,
  },
  description:
    "Vetri Signature Salon in Vel Nagar, Chettipalayam, Coimbatore: unisex precision haircuts, bridal hair & makeup, botanical skin rituals, and calm children's cuts. Book your appointment online with instant WhatsApp confirmation.",
  keywords: [
    "Vetri Signature Salon",
    "unisex salon Coimbatore",
    "Chettipalayam salon",
    "bridal makeup Coimbatore",
    "balayage Coimbatore",
    "kids haircut Chettipalayam",
    "men grooming salon",
  ],
  openGraph: {
    title: `${salonConfig.brand.name} — ${salonConfig.brand.tagline}`,
    description: salonConfig.brand.heroSubheadline,
    url: salonConfig.contact.siteUrl,
    siteName: salonConfig.brand.name,
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: salonConfig.images.heroInterior,
        width: 1200,
        height: 1600,
        alt: `${salonConfig.brand.name} interior`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: salonConfig.brand.name,
    description: salonConfig.brand.heroSubheadline,
    images: [salonConfig.images.heroInterior],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var k='vetri-theme';var s=localStorage.getItem(k);var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const localBusinessSchema = {
    "@context": "https://schema.org",
    "@type": "HairSalon",
    name: salonConfig.brand.name,
    description: salonConfig.brand.heroSubheadline,
    url: salonConfig.contact.siteUrl,
    telephone: salonConfig.contact.phoneE164,
    email: salonConfig.contact.email,
    priceRange: "₹₹",
    image: `${salonConfig.contact.siteUrl}${salonConfig.images.heroInterior}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: salonConfig.contact.addressLine1,
      addressLocality: "Coimbatore",
      addressRegion: "TN",
      postalCode: "641201",
      addressCountry: "IN",
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "10:00",
        closes: "20:30",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Saturday", "Sunday"],
        opens: "09:30",
        closes: "21:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday"],
        opens: "11:00",
        closes: "19:00",
      },
    ],
    sameAs: [salonConfig.contact.instagramUrl],
  };

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${manrope.variable} ${cormorantGaramond.variable} ${playfairDisplay.variable} ${plusJakartaSans.variable} ${bodoniModa.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-ivory text-ink transition-colors duration-300 selection:bg-gold/25 selection:text-ink">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(localBusinessSchema),
          }}
        />
        {children}
      </body>
    </html>
  );
}
