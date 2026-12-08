import { formatMetric } from "@/lib/format";
import type { NetworkKpis } from "@/lib/types";

type Kpi = {
  label: string;
  value: string;
  unit: string;
  secondary?: { label: string; value: string };
};

function toKpis(
  kpis: NetworkKpis,
  pendingActions: number,
  pipelineInventory: number,
): Kpi[] {
  return [
    { label: "Stockout risks", value: formatMetric(kpis.stockout_risks), unit: "facility / medicine pairs" },
    {
      label: "Expiry waste risk",
      value: formatMetric(kpis.projected_waste_units),
      unit: "projected units at expiry risk",
    },
    {
      label: "Units on hand",
      value: formatMetric(kpis.units_on_hand),
      unit: "across the network",
      secondary: { label: "Pipeline Inventory", value: `${formatMetric(pipelineInventory)} units` },
    },
    {
      label: "Pending actions",
      value: formatMetric(pendingActions, 0),
      unit: "recommendations awaiting approval",
    },
  ];
}

/**
 * Four-column KPI band on Abyssal Ink. Hairlines come from the graphite grid
 * gap, keeping the system shadow-free.
 */
export function KpiBentoRow({
  kpis,
  pendingActions,
  pipelineInventory,
}: {
  kpis: NetworkKpis;
  pendingActions: number;
  pipelineInventory: number;
}) {
  return (
    <ul
      aria-label="Network key indicators"
      className="grid grid-cols-1 gap-px overflow-hidden rounded-card border border-graphite bg-graphite sm:grid-cols-2 lg:grid-cols-4"
    >
      {toKpis(kpis, pendingActions, pipelineInventory).map((kpi) => (
        <li key={kpi.label} className="bg-abyssal-ink p-6">
          <p className="label-mono text-paper/70">{kpi.label}</p>
          <p className="metric-mono mt-4 text-[36px] leading-none text-paper">{kpi.value}</p>
          <p className="mt-2 text-caption text-paper/70">{kpi.unit}</p>
          {kpi.secondary ? (
            <p className="mt-2 border-t border-graphite pt-2 text-caption text-paper/70">
              {kpi.secondary.label}: <span className="font-mono text-paper">{kpi.secondary.value}</span>
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
