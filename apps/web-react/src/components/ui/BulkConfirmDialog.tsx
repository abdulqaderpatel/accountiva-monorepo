import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Info, Loader2 } from "lucide-react";

export interface BulkConfirmDialogProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  onClose?: () => void;
  title?: string;
  description?: string;
  itemCount?: number;
  count?: number;
  itemLabel?: string;
  itemNames?: string[];
  actionLabel?: string;
  variant?: "destructive" | "default";
  loading?: boolean;
  isPending?: boolean;
  onConfirm: () => void | Promise<void>;
}

export const BulkConfirmDialog: React.FC<BulkConfirmDialogProps> = ({
  open,
  onOpenChange,
  onClose,
  title = "Confirm Bulk Action",
  description = "Are you sure you want to proceed with this bulk action?",
  itemCount,
  count,
  itemLabel = "items",
  itemNames = [],
  actionLabel = "Confirm",
  variant = "destructive",
  loading = false,
  isPending = false,
  onConfirm,
}) => {
  const effectiveCount = count ?? itemCount ?? 0;
  const effectiveLoading = loading || isPending;

  const handleCancel = () => {
    if (!effectiveLoading) {
      if (onClose) onClose();
      if (onOpenChange) onOpenChange(false);
    }
  };

  const formattedTitle = title.endsWith("?") ? title : `${title}?`;

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!val) handleCancel();
        else onOpenChange?.(val);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <div
              className={`flex size-9 shrink-0 items-center justify-center rounded-md border ${
                variant === "destructive"
                  ? "border-destructive/20 bg-destructive/10 text-destructive"
                  : "border-border bg-muted text-foreground"
              }`}
            >
              {variant === "destructive" ? (
                <AlertTriangle className="size-4" />
              ) : (
                <Info className="size-4" />
              )}
            </div>
            <div className="space-y-1 text-left">
              <DialogTitle>
                {formattedTitle}
              </DialogTitle>
              <DialogDescription>
                {description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Preview of items to be affected */}
        {itemNames && itemNames.length > 0 && (
          <div className="my-2 rounded-md border border-border bg-muted/50 p-3 text-xs">
            <p className="mb-1.5 font-medium text-muted-foreground">
              Selected {effectiveCount === 1 ? (itemLabel ? itemLabel.replace(/s$/, "") : "record") : (itemLabel || "records")} ({effectiveCount}):
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {itemNames.slice(0, 10).map((name, idx) => (
                <span
                  key={idx}
                  className="rounded-sm border border-border bg-background px-2 py-0.5 tabular-nums text-[11px] text-foreground"
                >
                  {name}
                </span>
              ))}
              {itemNames.length > 10 && (
                <span className="self-center text-[11px] text-muted-foreground">
                  +{itemNames.length - 10} more
                </span>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={effectiveLoading}
            onClick={handleCancel}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={variant === "destructive" ? "destructive" : "default"}
            size="sm"
            disabled={effectiveLoading}
            onClick={onConfirm}
          >
            {effectiveLoading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : null}
            <span>
              {actionLabel} {effectiveCount > 0 ? `(${effectiveCount})` : ""}
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BulkConfirmDialog;
