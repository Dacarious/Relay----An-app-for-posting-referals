interface HeroSectionProps {
  activeDropsCount: number;
  totalOpenSlots: number;
}

export function HeroSection({
  activeDropsCount,
  totalOpenSlots,
}: HeroSectionProps) {
  return (
    <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-lg pb-gutter-lg border-b border-outline-variant">
      <div className="flex flex-col gap-gutter-sm max-w-2xl">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-surface text-balance">
          Anonymous referral drops from verified staff
        </h1>
        <p className="font-body text-body-lg text-on-surface-variant text-pretty">
          Claim a single-use referral link, read anonymous notes about the workspace,
          and apply directly through the company ATS.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-gutter-sm sm:gap-gutter-md shrink-0">
        <div className="bg-surface-container-low border border-outline-variant rounded-sm px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
          <span className="font-mono text-title-lg text-primary tabular-nums">
            {activeDropsCount}
          </span>
          <span className="font-label text-label-md text-on-surface-variant whitespace-nowrap">
            Active drops
          </span>
        </div>
        <div className="bg-surface-container-low border border-outline-variant rounded-sm px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
          <span className="font-mono text-title-lg text-on-surface tabular-nums whitespace-nowrap">
            0 PII
          </span>
          <span className="font-label text-label-md text-on-surface-variant whitespace-nowrap">
            Data stored
          </span>
        </div>
        <div className="bg-surface-container-low border border-outline-variant rounded-sm px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
          <span className="font-mono text-title-lg text-secondary tabular-nums">
            {totalOpenSlots}
          </span>
          <span className="font-label text-label-md text-on-surface-variant whitespace-nowrap">
            Open slots
          </span>
        </div>
      </div>
    </section>
  );
}
