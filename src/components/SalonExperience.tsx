"use client";

import { useEffect, useState } from "react";
import { salonConfig } from "@/config/salon";
import { Navbar } from "@/components/Navbar";
import { HeroSection } from "@/components/HeroSection";
import { ServicesSection } from "@/components/ServicesSection";
import { AboutSection } from "@/components/AboutSection";
import { FounderSection } from "@/components/FounderSection";
import {
  CutEditSection,
  WOMEN_CUT_EDIT_COLLECTION,
} from "@/components/CutEditSection";
import { ReviewsSection } from "@/components/ReviewsSection";
import { BookingWizard } from "@/components/BookingWizard";
import { ContactFooter } from "@/components/ContactFooter";
import { FloatingActions } from "@/components/FloatingActions";
import type { SalonService, ServiceCategory } from "@/types/booking";

export function SalonExperience() {
  const [services, setServices] = useState<SalonService[]>(() =>
    salonConfig.services.filter((s) => s.active !== false)
  );
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [preferredStylist, setPreferredStylist] = useState<string>("");
  const [activeCategory, setActiveCategory] = useState<ServiceCategory | "All">(
    salonConfig.serviceCategories[0] || "Men"
  );

  useEffect(() => {
    let cancelled = false;

    async function syncServices() {
      try {
        const res = await fetch("/api/services", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { services?: SalonService[] };
        if (
          !cancelled &&
          Array.isArray(data.services) &&
          data.services.length > 0
        ) {
          const live = data.services;
          setServices(live);
          setSelectedServiceIds((prev) =>
            prev.filter((id) => live.some((s) => s.id === id))
          );
        }
      } catch {
        // Keep fallback config services if offline
      }
    }

    void syncServices();

    const es = new EventSource("/api/events");
    const onUpdate = (ev: MessageEvent) => {
      try {
        const parsed = JSON.parse(ev.data) as { type?: string };
        if (parsed.type === "services_changed") {
          void syncServices();
        }
      } catch {
        // ignore malformed event
      }
    };
    es.addEventListener("update", onUpdate);
    return () => {
      cancelled = true;
      es.removeEventListener("update", onUpdate);
      es.close();
    };
  }, []);

  function toggleService(id: string) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  return (
    <>
      <Navbar />
      <main id="main-content">
        <HeroSection onSelectCategory={(cat) => setActiveCategory(cat)} />
        <ServicesSection
          services={services}
          selectedServiceIds={selectedServiceIds}
          onToggleService={toggleService}
          activeCategory={activeCategory}
          onChangeCategory={setActiveCategory}
        />
        <AboutSection />
        <FounderSection />
        <CutEditSection />
        <CutEditSection
          sectionId="womens-edit"
          items={WOMEN_CUT_EDIT_COLLECTION}
          eyebrow="WOMENS HAIR COLLECTION  VOL. 02"
          title="The Women's Edit"
          subtitle="Effortless volume, graceful layers and timeless elegance. Discover a hairstyle that complements your individuality and celebrates your natural beauty."
          collectionAriaLabel="Curated women's hairstyle collection"
          buildMessage={(hairstyleName) =>
            `Hi Vetri Signature Salon, Im interested in the ${hairstyleName} from your Women's Hair Collection. I would like to know the price and available appointment timings.`
          }
        />
        <ReviewsSection />
        <BookingWizard
          services={services}
          selectedServiceIds={selectedServiceIds}
          onToggleService={toggleService}
          onClearServices={() => setSelectedServiceIds([])}
          preferredStylist={preferredStylist}
          onChangePreferredStylist={setPreferredStylist}
        />
        <ContactFooter />
      </main>
      <FloatingActions />
    </>
  );
}
