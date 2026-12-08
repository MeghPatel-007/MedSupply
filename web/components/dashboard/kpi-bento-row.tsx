import { formatMetric } from "@/lib/format";
import type { NetworkKpis } from "@/lib/types";

type Kpi = {
  label: string;
  value: string;
  unit: string;
};

function toKpis(kpis: NetworkKpis): Kpi[] {
  return [
    { label: "Stockout risks", value: formatMetric(kpis.stockout_risks), unit: "facility / medicine pairs" },
    { label: "Waste risk batches", value: formatMetric(kpis.waste_risk_batches), unit: "batches expiring first" },
    { label: "Units on hand", value: formatMetric(kpis.units_on_hand), unit: "across the network" },
    {
      label: "Projected waste",
      value: formatMetric(kpis.projected_waste_units),
      unit: "units at expiry risk",
    },
  ];
}

/**
 * Four-column KPI band on Abyssal Ink. Hairlines come from the graphite grid
 * gap, keeping the system shadow-free.
 */
export function KpiBentoRow({ kpis }: { kpis: NetworkKpis }) {
  return (
    <ul
      aria-label="Network key indicators"
      className="grid grid-cols-1 gap-px overflow-hidden rounded-card border border-graphite bg-graphite sm:grid-cols-2 lg:grid-cols-4"
    >
      {toKpis(kpis).map((kpi) => (
        <li key={kpi.label} className="bg-abyssal-ink p-6">
          <p className="label-mono text-paper/70">{kpi.label}</p>
          <p className="metric-mono mt-4 text-[36px] leading-none text-paper">{kpi.value}</p>
          <p className="mt-2 text-caption text-paper/70">{kpi.unit}</p>
        </li>
      ))}
    </ul>
  );
}
