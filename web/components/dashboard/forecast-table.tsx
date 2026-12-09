import { StatusBadge, type StatusKind } from "@/components/dashboard/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMetric } from "@/lib/format";
import type { InventoryRecord, MedicineForecast } from "@/lib/types";
import { inventoryKey } from "@/lib/workspace/forecast-view";

function statuses(row: MedicineForecast): StatusKind[] {
  const kinds: StatusKind[] = [];
  if (row.stockout_risk) kinds.push("stockout");
  if (row.waste_risk) kinds.push("waste");
  if (kinds.length === 0) kinds.push("stable");
  return kinds;
}

export function ForecastTable({
  forecasts,
  inventory,
}: {
  forecasts: MedicineForecast[];
  inventory: InventoryRecord[];
}) {
  const pipelineInventory = new Map(
    inventory.map((record) => [
      inventoryKey(record.facility_id, record.medicine_id),
      record.pipeline_inventory,
    ]),
  );

  return (
    <div className="rounded-card border border-lichen bg-paper p-6 sm:p-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono text-graphite">02 / Network</p>
          <h2 className="mt-3 text-subheading">Inventory &amp; forecast</h2>
        </div>
        <p className="text-caption text-graphite">
          DOI is projected days of inventory at predicted daily demand.
        </p>
      </div>

      <div className="mt-8">
        <Table>
          <caption className="sr-only">
            Network Inventory &amp; Stockout Forecast
          </caption>
          <TableHeader>
            <TableRow>
              <TableHead>Facility</TableHead>
              <TableHead>Medicine</TableHead>
              <TableHead className="text-right">On hand</TableHead>
              <TableHead className="text-right">Pipeline Inventory</TableHead>
              <TableHead className="text-right">Predicted daily demand</TableHead>
              <TableHead className="text-right">Days of inventory</TableHead>
              <TableHead className="text-right">Lead time</TableHead>
              <TableHead>Batch projections</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {forecasts.map((row) => (
              <TableRow key={`${row.facility_id}-${row.medicine_id}`}>
                <TableCell className="text-body">{row.facility_name}</TableCell>
                <TableCell>
                  <span className="text-body">{row.medicine_name}</span>
                  {row.requires_cold_chain ? (
                    <span className="label-mono ml-2 text-graphite">Cold chain</span>
                  ) : null}
                </TableCell>
                <TableCell className="metric-mono text-right text-body">
                  {formatMetric(row.on_hand, 0)}
                </TableCell>
                <TableCell className="metric-mono text-right text-body">
                  {formatMetric(
                    pipelineInventory.get(
                      inventoryKey(row.facility_id, row.medicine_id),
                    ) ?? 0,
                    1,
                  )}
                </TableCell>
                <TableCell className="metric-mono text-right text-body">
                  {formatMetric(row.predicted_daily_demand, 2)}
                </TableCell>
                <TableCell className="metric-mono text-right text-body">
                  {formatMetric(row.days_of_inventory, 1)} d
                </TableCell>
                <TableCell className="metric-mono text-right text-body">
                  {formatMetric(row.lead_time_days, 0)} d
                </TableCell>
                <TableCell className="min-w-60 whitespace-normal">
                  {row.batch_projections.length === 0 ? (
                    <span className="text-caption text-graphite">No batch data</span>
                  ) : (
                    <details>
                      <summary
                        aria-label={`Batch details for ${row.facility_name} ${row.medicine_name}`}
                        className="cursor-pointer text-caption text-abyssal-ink"
                      >
                        {row.batch_projections.length} batch{row.batch_projections.length === 1 ? "" : "es"}
                      </summary>
                      <ul aria-label={`${row.facility_name} ${row.medicine_name} batch projections`} className="mt-2 space-y-2">
                        {row.batch_projections.map((batch) => (
                          <li key={batch.batch_id} className="min-w-60 rounded-button border border-lichen bg-tissue p-2 text-caption">
                            <p className="font-mono text-abyssal-ink">{batch.batch_id}</p>
                            <p className="mt-1 text-graphite">
                              {formatMetric(batch.usable_units, 1)} units usable ·{" "}
                              {formatMetric(batch.waste_units, 1)} units projected waste
                            </p>
                            <div className="mt-2">
                              <StatusBadge status={batch.waste_risk ? "waste" : "stable"} />
                            </div>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-2">
                    {statuses(row).map((status) => (
                      <StatusBadge key={status} status={status} />
                    ))}
                    {row.waste_risk ? (
                      <span className="metric-mono text-caption text-graphite">
                        <span>{formatMetric(row.projected_waste_units, 1)}</span> units at expiry risk
                      </span>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
