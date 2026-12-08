import { CircleCheck, Hourglass, TriangleAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type StatusKind = "stockout" | "waste" | "stable";

const STATUS: Record<StatusKind, { label: string; icon: LucideIcon; className: string }> = {
  stockout: {
    label: "Stockout risk",
    icon: TriangleAlert,
    className: "border-abyssal-ink bg-abyssal-ink text-paper",
  },
  waste: {
    label: "Waste risk",
    icon: Hourglass,
    className: "border-graphite bg-tissue text-abyssal-ink",
  },
  stable: {
    label: "Stable",
    icon: CircleCheck,
    className: "border-lichen bg-paper text-graphite",
  },
};

/**
 * Status never relies on colour alone: mono dot + lucide icon + text label.
 */
export function StatusBadge({ status }: { status: StatusKind }) {
  const { label, icon: Icon, className } = STATUS[status];

  return (
    <Badge data-status={status} className={cn("normal-case tracking-normal", className)}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-bioluminescent-lime" />
      <Icon aria-hidden="true" className="size-3" />
      {label}
    </Badge>
  );
}
