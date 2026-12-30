import { salonConfig } from "@/config/salon";
import { Reveal } from "@/components/BrandMark";
import { buildWhatsAppUrl } from "@/lib/format";

export function ContactFooter() {
  const generalWaUrl = buildWhatsAppUrl(
    salonConfig.contact.whatsappDigits,
    `Hello ${salonConfig.brand.name}, I would like to enquire about an appointment.`
  );
  const weddingWaUrl = buildWhatsAppUrl(
    salonConfig.contact.whatsappDigits,
    "Hi Vetri, I’d like to ask about wedding styling and available dates."
  );

  return (
    <>
      {/* FAQ / BEFORE YOUR VISIT */}
      <section
        id="questions"
        className="bg-surface border-t border-rule px-5 sm:px-6 md:px-[6%] lg:px-[10%] py-14 lg:py-[6vw]"
      >
        <div className="mx-auto max-w-5xl">
          <Reveal>
            <small className="bloom-eyebrow">
              05 &nbsp;/&nbsp; Before your visit
            </small>
            <h2 className="font-display font-medium text-section text-ink my-6">
              Good to <em className="italic text-gold">Know.</em>
            </h2>
          </Reveal>

          <div className="mt-4">
            <details className="py-5 border-t border-rule">
              <summary className="cursor-pointer font-medium text-ink hover:text-gold transition-colors">
                Can I walk in today?
              </summary>
              <div className="pt-3 space-y-2 text-sm text-taupe leading-relaxed max-w-[54ch]">
                <p>
                  Walk-ins are welcome at our Vel Nagar salon. If you’re on a
                  lunch break or bringing the family, call ahead to check how
                  long the wait might be.
                </p>
                <a
                  href={`tel:${salonConfig.contact.phoneE164}`}
                  className="inline-flex items-center gap-1.5 text-gold underline underline-offset-4 hover:text-ink"
                >
                  Call the salon ↗
                </a>
              </div>
            </details>

            <details className="py-5 border-t border-rule">
              <summary className="cursor-pointer font-medium text-ink hover:text-gold transition-colors">
                What should I send for a wedding booking?
              </summary>
              <div className="pt-3 space-y-2 text-sm text-taupe leading-relaxed max-w-[54ch]">
                <p>
                  Start with the date, venue and the time you need to be ready.
                  Include the number of people who need styling and a photo of
                  your outfit if you have one.
                </p>
                <a
                  href={weddingWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-gold underline underline-offset-4 hover:text-ink"
                >
                  Ask about a wedding date ↗
                </a>
              </div>
            </details>

            <details className="py-5 border-t border-b border-rule">
              <summary className="cursor-pointer font-medium text-ink hover:text-gold transition-colors">
                Can I change my appointment?
              </summary>
              <div className="pt-3 text-sm text-taupe leading-relaxed max-w-[54ch]">
                Reply in the same WhatsApp chat with your original appointment
                time and a couple of alternatives. Wait for our confirmation
                before coming in at the new time.
              </div>
            </details>
          </div>
        </div>
      </section>

      {/* CONTACT & FOOTER */}
      <footer
        id="contact"
        className="bg-ivory border-t border-rule px-5 sm:px-6 md:px-[6%] lg:px-[10%] pt-14 pb-24 lg:py-[6vw]"
      >
        <div className="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-5">
            <small className="bloom-eyebrow">06 &nbsp;/&nbsp; Visit the studio</small>
            <h2 className="font-display font-medium text-section text-ink">
              Come <em className="italic text-gold">Find Us.</em>
            </h2>

            <a
              href={`tel:${salonConfig.contact.phoneE164}`}
              className="inline-block font-sans text-lg font-semibold tabular-nums text-ink hover:text-gold transition-colors"
            >
              {salonConfig.contact.phoneDisplay}
            </a>

            <p className="text-[length:var(--text-body)] text-taupe leading-[1.7] max-w-[60ch]">
              {salonConfig.contact.addressLine1}, {salonConfig.contact.addressLine2}
              <br />
              {salonConfig.hours.map((h) => `${h.days}: ${h.time}`).join(" · ")}
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-sm">
              <a
                href={generalWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gold underline underline-offset-4 hover:text-ink transition-colors"
              >
                WhatsApp Reception ↗
              </a>
              <a
                href={salonConfig.contact.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-ink hover:text-gold transition-colors"
              >
                Instagram ↗
              </a>
              <a
                href="/admin"
                className="text-muted hover:text-gold transition-colors"
              >
                Owner Portal
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-rule bg-surface aspect-[16/10]">
              <iframe
                title={`${salonConfig.brand.name} location map`}
                src={salonConfig.contact.googleMapsEmbedUrl}
                loading="lazy"
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-6xl mt-12 pt-6 border-t border-rule flex flex-wrap items-center justify-between gap-4 text-sm text-muted">
          <div className="flex flex-wrap items-center gap-6">
            <a href="#services" className="hover:text-gold transition-colors">
              Services
            </a>
            <a href="#story" className="hover:text-gold transition-colors">
              Our story
            </a>
            <a href="#founder" className="hover:text-gold transition-colors">
              Our Founder
            </a>
            <a href="#book" className="hover:text-gold transition-colors">
              Book Now
            </a>
          </div>
          <p className="text-xs">
            © {new Date().getFullYear()} {salonConfig.brand.name} ·{" "}
            {salonConfig.brand.established}
          </p>
        </div>
      </footer>
    </>
  );
}
