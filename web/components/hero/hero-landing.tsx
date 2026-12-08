import { ArrowRight } from "lucide-react";
import Link from "next/link";

const CAPABILITIES = [
  {
    index: "01",
    title: "Stockout intelligence",
    copy: "Days of Inventory Remaining measured against lead time for every facility and medicine.",
  },
  {
    index: "02",
    title: "Expiry prevention",
    copy: "Near-expiry batches surface as waste risk before they leave the usable window.",
  },
  {
    index: "03",
    title: "FEFO redistribution",
    copy: "Ranked lateral transfers move first-expired stock from surplus to deficit facilities.",
  },
  {
    index: "04",
    title: "Human approval",
    copy: "Every transfer and procurement order waits for an authorized staff decision.",
  },
] as const;

/**
 * Dark Abyssal Ink landing canvas. The single lime accent is rationed to the
 * 40x40 arrow square per DESIGN.md; everything else is size, hairlines and
 * negative space.
 */
export function HeroLanding() {
  return (
    <main className="band-dark flex-1 bg-abyssal-ink text-paper">
      <nav
        aria-label="Primary"
        className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-6 py-6"
      >
        <p className="label-mono text-paper">Project MedSupply</p>
        <Link
          href="/login"
          className="rounded-nav border border-graphite px-4 py-2 label-mono text-lichen transition-colors hover:border-lichen hover:text-paper"
        >
          Staff login
        </Link>
      </nav>

      <section className="mx-auto w-full max-w-[1200px] px-6 pt-20 pb-28 sm:pt-28">
        <div className="motion-hero-lead">
          <p className="label-mono text-graphite">Regional medicine supply intelligence</p>
          <h1 className="mt-8 max-w-[900px] text-[58px] leading-[1.02] tracking-[-0.02em] sm:text-[89px] lg:text-[111px]">
            Predict the stockout. Move the medicine.
          </h1>
        </div>

        <div className="motion-hero-support mt-24 flex flex-col gap-10 sm:mt-40 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-[520px] text-body text-paper/70">
            MedSupply watches Facilities A, B and C across Medicines X, Y and Z, then
            recommends the transfers and orders that protect patients first.
          </p>

          <Link
            href="/dashboard"
            className="hero-cta inline-flex items-center gap-3 self-start rounded-button bg-paper py-2 pr-2 pl-4 label-mono text-abyssal-ink"
          >
            ENTER WORKSPACE
            <span
              data-testid="cta-arrow"
              className="hero-cta-arrow flex size-10 items-center justify-center rounded-button bg-bioluminescent-lime"
            >
              <ArrowRight aria-hidden="true" className="size-4" />
            </span>
          </Link>
        </div>
      </section>

      <section aria-label="Platform capabilities" className="bg-abyssal-ink">
        <div className="mx-auto w-full max-w-[1200px] px-6 pb-24">
          <ul
            aria-label="Platform capabilities"
            className="grid grid-cols-1 gap-px overflow-hidden rounded-card border border-graphite bg-graphite sm:grid-cols-2 lg:grid-cols-4"
          >
            {CAPABILITIES.map((capability) => (
              <li key={capability.index} className="bg-abyssal-ink p-8">
                <p className="label-mono text-graphite">{capability.index}</p>
                <h2 className="mt-6 text-subheading text-paper">{capability.title}</h2>
                <p className="mt-3 text-caption leading-[1.4] text-paper/70">
                  {capability.copy}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
