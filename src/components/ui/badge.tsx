import type { ComponentProps } from "react";

import type { ProgressionStatus } from "@/domain/types";
import { STATUS_META } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset",
        "bg-surface-2 text-muted ring-border",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Status nunca depende só da cor: emoji + texto acompanham sempre.
 */
export function StatusBadge({
  status,
  label,
  className,
}: {
  status: ProgressionStatus;
  label?: string;
  className?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <Badge className={cn(meta.className, className)}>
      <span aria-hidden>{meta.emoji}</span>
      <span>{label ?? meta.label}</span>
    </Badge>
  );
}
