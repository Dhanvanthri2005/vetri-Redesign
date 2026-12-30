import { salonConfig } from "@/config/salon";
import { Reveal } from "@/components/BrandMark";

export function ReviewsSection() {
  return (
    <section
      id="reviews"
      className="bg-surface border-t border-rule px-5 sm:px-6 md:px-[6%] lg:px-[10%] py-14 lg:py-[6vw]"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-rule">
            <div>
              <small className="bloom-eyebrow">Guest Stories</small>
              <h2 className="font-display font-medium text-section text-ink mt-5">
                Words From <em className="italic text-gold">Our Clients.</em>
              </h2>
            </div>

            <a
              href={salonConfig.contact.googleReviewsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="self-start md:self-auto inline-flex items-center gap-2.5 rounded-full border border-rule-dark bg-ivory px-5 py-2.5 text-[15px] font-medium text-ink transition-colors hover:border-gold hover:text-gold"
            >
              <span className="tabular-nums">Google Reviews · 4.5+ ★</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-14 gap-y-10">
          {salonConfig.reviews.map((review, index) => (
            <Reveal key={review.id} delayMs={index * 70}>
              <blockquote className="pt-6 border-t border-rule flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-xs uppercase tracking-wider text-gold">
                      {review.service}
                    </span>
                    <span
                      className="text-gold text-xs"
                      aria-label={`${review.rating} out of 5 stars`}
                    >
                      {"★".repeat(review.rating)}
                    </span>
                  </div>

                  <p className="mt-4 font-display text-xl sm:text-2xl leading-[1.4] text-ink font-normal max-w-[65ch]">
                    “{review.quote}”
                  </p>
                </div>

                <footer className="mt-6 pt-4 border-t border-rule/70 flex items-baseline justify-between gap-4">
                  <div>
                    <cite className="not-italic text-sm font-medium text-ink block">
                      {review.author}
                    </cite>
                    <span className="text-xs text-taupe">
                      {review.neighbourhood}
                    </span>
                  </div>
                  <span className="text-xs text-muted">{review.dateLabel}</span>
                </footer>
              </blockquote>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
