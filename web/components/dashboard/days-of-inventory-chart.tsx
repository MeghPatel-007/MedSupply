import type { MedicineForecast } from "@/lib/types";

function barWidth(value: number, max: number) {
  return `${Math.max(2, (value / max) * 100)}%`;
}

export function DaysOfInventoryChart({ forecasts }: { forecasts: MedicineForecast[] }) {
  const max = Math.max(
    1,
    ...forecasts.flatMap((forecast) => [forecast.days_of_inventory, forecast.lead_time_days]),
  );

  return (
    <figure
      role="img"
      aria-label="Days of Inventory Remaining vs. lead time"
      className="rounded-card border border-lichen bg-paper p-6"
    >
      <figcaption className="label-mono text-abyssal-ink">Days of Inventory Remaining vs. Lead Time</figcaption>
      <ul className="mt-5 space-y-4" aria-label="Days of inventory by facility and medicine">
        {forecasts.map((forecast) => (
          <li key={`${forecast.facility_id}-${forecast.medicine_id}`}>
            <div className="mb-1 flex justify-between gap-4 text-caption text-graphite">
              <span>{forecast.facility_name} · {forecast.medicine_name}</span>
              <span className="font-mono text-abyssal-ink">
                {forecast.days_of_inventory.toFixed(1)}d / {forecast.lead_time_days.toFixed(1)}d
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-tissue" aria-hidden="true">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-abyssal-ink"
                style={{ width: barWidth(forecast.days_of_inventory, max) }}
              />
              <div
                className="absolute inset-y-0 w-px bg-graphite"
                style={{ left: barWidth(forecast.lead_time_days, max) }}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-caption text-graphite">
        <span aria-hidden="true" className="mr-2 inline-block h-2 w-2 rounded-full bg-abyssal-ink" />
        Days of Inventory Remaining <span aria-hidden="true">·</span> vertical marker: supplier lead time
      </p>
    </figure>
  );
}
