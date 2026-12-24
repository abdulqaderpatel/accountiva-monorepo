import * as React from "react";
import { cn } from "@/lib/utils";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

const dotColorMap: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  info: "bg-info",
  neutral: "bg-muted-foreground/60",
};

export interface StatusDotProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: StatusTone;
  label?: React.ReactNode;
}

/**
 * Calm, understated status indicator (dot + neutral text) modeled after
 * official shadcn / Stripe / Mercury table styling.
 */
export function StatusDot({
  tone = "neutral",
  label,
  className,
  children,
  ...props
}: StatusDotProps) {
  return (
    <span
      data-slot="status-dot"
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-foreground",
        className
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 shrink-0 rounded-full", dotColorMap[tone])}
      />
      <span>{label ?? children}</span>
    </span>
  );
}

/**
 * Maps common Accountiva document status strings to a restrained semantic tone.
 */
export function getDocumentStatusTone(status?: string | null): StatusTone {
  switch ((status || "").toLowerCase().trim()) {
    case "paid":
    case "accepted":
    case "applied":
    case "closed":
    case "completed":
    case "active":
    case "invoiced":
    case "approved":
      return "success";
    case "outstanding":
    case "due":
    case "pending":
    case "sent":
    case "open":
    case "partial":
    case "partially paid":
      return "warning";
    case "overdue":
    case "declined":
    case "void":
    case "cancelled":
    case "rejected":
    case "unpaid":
      return "danger";
    case "viewed":
      return "info";
    case "draft":
    case "inactive":
    default:
      return "neutral";
  }
}
