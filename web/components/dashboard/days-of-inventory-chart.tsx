import type { BaselineResponse, MedicineForecast } from "@/lib/types";

function percent(value: number, max: number) {
  return `${(value / max) * 100}%`;
}

export function DaysOfInventoryChart({
  forecasts,
  snapshot,
}: {
  forecasts: MedicineForecast[];
  snapshot: BaselineResponse;
}) {
  function projectedDays(forecast: MedicineForecast) {
    const record = snapshot.inventory.find(
      (candidate) =>
        candidate.facility_id === forecast.facility_id &&
        candidate.medicine_id === forecast.medicine_id,
    );
    const demand = Math.max(
      forecast.predicted_daily_demand,
      snapshot.parameters.epsilon,
    );
    return (forecast.on_hand + (record?.pipeline_inventory ?? 0)) / demand;
  }

  const max = Math.max(
    1,
    ...forecasts.flatMap((forecast) => [
      forecast.days_of_inventory,
      forecast.lead_time_days,
      projectedDays(forecast),
    ]),
  );

  return (
    <figure
      role="img"
      aria-label="Current Days of Inventory Remaining and coverage after Pipeline Inventory vs. lead time"
      className="rounded-card border border-lichen bg-paper p-6"
    >
      <figcaption className="label-mono text-abyssal-ink">
        Days of Inventory Remaining vs. Lead Time
      </figcaption>
      <ul className="mt-5 space-y-4" aria-label="Days of inventory by facility and medicine">
        {forecasts.map((forecast) => {
          const afterPipeline = projectedDays(forecast);
          const pipelineWidth = Math.max(
            0,
            ((afterPipeline - forecast.days_of_inventory) / max) * 100,
          );
          return (
            <li key={`${forecast.facility_id}-${forecast.medicine_id}`}>
              <div className="mb-1 flex flex-col gap-1 text-caption text-graphite sm:flex-row sm:justify-between">
                <span>{forecast.facility_name} · {forecast.medicine_name}</span>
                <span className="font-mono text-abyssal-ink">
                  {forecast.days_of_inventory.toFixed(1)}d current · {afterPipeline.toFixed(1)}d after pipeline · {forecast.lead_time_days.toFixed(1)}d lead
                </span>
              </div>
              <div className="relative h-2 rounded-full bg-tissue" aria-hidden="true">
                <div
                  className="absolute inset-y-0 left-0 rounded-l-full bg-abyssal-ink"
                  style={{ width: percent(forecast.days_of_inventory, max) }}
                />
                {pipelineWidth > 0 ? (
                  <div
                    className="absolute inset-y-0 bg-bioluminescent-lime"
                    style={{
                      left: percent(forecast.days_of_inventory, max),
                      width: `${pipelineWidth}%`,
                    }}
                  />
                ) : null}
                <div
                  className="absolute inset-y-0 w-px bg-graphite"
                  style={{ left: percent(forecast.lead_time_days, max) }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-caption text-graphite">
        <span>
          <span aria-hidden="true" className="mr-2 inline-block h-2 w-2 rounded-full bg-abyssal-ink" />
          Current on-hand DOI
        </span>
        <span>
          <span aria-hidden="true" className="mr-2 inline-block h-2 w-2 rounded-full bg-bioluminescent-lime" />
          Additional cover from Pipeline Inventory
        </span>
        <span>Vertical marker: supplier lead time</span>
      </div>
    </figure>
  );
}
