import { ArrowRightLeft, ShoppingCart } from "lucide-react";

import type { AnalysisResponse, Explanation } from "@/lib/types";

function ExplanationFields({ explanation }: { explanation: Explanation | null }) {
  return (
    <dl className="mt-4 grid gap-3 text-caption sm:grid-cols-3">
      <div>
        <dt className="label-mono text-graphite">Why</dt>
        <dd className="mt-1 text-abyssal-ink">
          {explanation?.why ?? "Forecast indicates a supply risk."}
        </dd>
      </div>
      <div>
        <dt className="label-mono text-graphite">Affected</dt>
        <dd className="mt-1 text-abyssal-ink">
          {explanation
            ? `${explanation.affected_facilities.join(", ")} · ${explanation.affected_medicines.join(", ")}`
            : "Facility and medicine in this recommendation"}
        </dd>
      </div>
      <div>
        <dt className="label-mono text-graphite">Expected outcome</dt>
        <dd className="mt-1 text-abyssal-ink">
          {explanation?.expected_outcome ?? "Review recommendation before approval."}
        </dd>
      </div>
    </dl>
  );
}

export function Recommendations({
  analysis,
  onApproveTransfer,
  onApproveProcurement,
  transferRestriction,
  procurementRestriction,
}: {
  analysis: AnalysisResponse;
  onApproveTransfer: (transfer: AnalysisResponse["transfers"][number]) => void;
  onApproveProcurement: (order: AnalysisResponse["procurement_orders"][number]) => void;
  transferRestriction: (transfer: AnalysisResponse["transfers"][number]) => string | null;
  procurementRestriction: (order: AnalysisResponse["procurement_orders"][number]) => string | null;
}) {
  const recommendations = [
    ...analysis.transfers.map((transfer) => ({
      key: transfer.transfer_id,
      rank: transfer.rank,
      title: `Lateral transfer · ${transfer.donor_facility_name} → ${transfer.recipient_facility_name}`,
      detail: `${transfer.quantity.toFixed(1)} units · ${transfer.medicine_name}`,
      explanation: transfer.explanation,
      icon: ArrowRightLeft,
      buttonLabel: `Approve Transfer ${transfer.transfer_id}`,
      approve: () => onApproveTransfer(transfer),
      disabledReason: transferRestriction(transfer),
    })),
    ...analysis.procurement_orders.map((order, index) => ({
      key: order.order_id,
      rank: analysis.transfers.length + index + 1,
      title: `Procurement order · ${order.facility_name}`,
      detail: `${order.order_qty.toFixed(1)} units · ${order.medicine_name}`,
      explanation: order.explanation,
      icon: ShoppingCart,
      buttonLabel: `Approve Procurement ${order.order_id}`,
      approve: () => onApproveProcurement(order),
      disabledReason: procurementRestriction(order),
    })),
  ];

  return (
    <section
      aria-labelledby="recommendations-title"
      className="rounded-card border border-lichen bg-paper p-6"
    >
      <h2 id="recommendations-title" className="label-mono text-abyssal-ink">
        AI Recommendations &amp; Explanations
      </h2>
      {recommendations.length ? (
        <ol aria-label="Ranked AI recommendations" className="mt-5 space-y-3">
          {recommendations.map((recommendation) => {
            const Icon = recommendation.icon;
            return (
              <li
                key={recommendation.key}
                className="rounded-card border border-lichen bg-tissue p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-lichen bg-paper font-mono text-caption text-abyssal-ink">
                    {String(recommendation.rank).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="flex items-center gap-2 text-body text-abyssal-ink">
                      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                      {recommendation.title}
                    </h3>
                    <p className="mt-1 font-mono text-caption text-graphite">
                      {recommendation.detail}
                    </p>
                    <ExplanationFields explanation={recommendation.explanation} />
                    <button
                      type="button"
                      onClick={recommendation.approve}
                      aria-label={recommendation.buttonLabel}
                      aria-describedby={
                        recommendation.disabledReason
                          ? `${recommendation.key}-approval-restriction`
                          : undefined
                      }
                      disabled={Boolean(recommendation.disabledReason)}
                      className="mt-4 rounded-button border border-graphite bg-paper px-3 py-2 label-mono text-abyssal-ink transition-colors hover:bg-abyssal-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-abyssal-ink disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {recommendation.buttonLabel}
                    </button>
                    {recommendation.disabledReason ? (
                      <p
                        id={`${recommendation.key}-approval-restriction`}
                        className="mt-2 text-caption text-graphite"
                      >
                        {recommendation.disabledReason}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mt-5 text-body text-graphite">No transfer or procurement recommendations.</p>
      )}
    </section>
  );
}
