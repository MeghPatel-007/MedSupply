import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1.5 rounded-tag border px-2.5 py-1 text-caption whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-lichen bg-paper text-abyssal-ink",
        muted: "border-lichen bg-tissue text-graphite",
        ink: "border-abyssal-ink bg-abyssal-ink text-paper",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn("label-mono", badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
