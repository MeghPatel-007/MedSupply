import { ForecastWorkspace } from "@/components/dashboard/forecast-workspace";

export default function DashboardPage() {
  return (
    <main className="flex-1">
      <header className="band-dark bg-abyssal-ink text-paper">
        <div className="mx-auto w-full max-w-[1200px] px-6 pt-12 pb-8">
          <p className="label-mono text-paper/70">Project MedSupply</p>
          <h1 className="mt-4 text-[42px] leading-[1.2] tracking-[-0.006em]">
            Network forecast.
          </h1>
          <p className="mt-3 max-w-[560px] text-body text-paper/70">
            Stockout and expiry intelligence for Facilities A, B and C across Medicines X, Y
            and Z.
          </p>
        </div>
      </header>

      <ForecastWorkspace />
    </main>
  );
}
