import React from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PaginationBarProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages?: number;
  label?: string;
  onPageChange: (newPage: number) => void;
}

export function PaginationBar({
  page,
  pageSize,
  total,
  totalPages: propTotalPages,
  label = "Items",
  onPageChange,
}: PaginationBarProps) {
  if (total <= 0) return null;

  const totalPages = propTotalPages ?? Math.max(1, Math.ceil(total / pageSize));
  const from = Math.min((page - 1) * pageSize + 1, total);
  const to = Math.min(page * pageSize, total);

  // Smart page numbers windowing
  const getPageNumbers = (): (number | string)[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (page <= 4) {
      return [1, 2, 3, 4, 5, "...", totalPages];
    }
    if (page >= totalPages - 3) {
      return [
        1,
        "...",
        totalPages - 4,
        totalPages - 3,
        totalPages - 2,
        totalPages - 1,
        totalPages,
      ];
    }
    return [1, "...", page - 1, page, page + 1, "...", totalPages];
  };

  const pages = getPageNumbers();

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border px-4 py-3">
      <div className="flex items-center gap-2">
        <p className="text-sm text-muted-foreground">
          Showing{" "}
          <span className="font-medium tabular-nums text-foreground">{from}</span>
          {"–"}
          <span className="font-medium tabular-nums text-foreground">{to}</span>
          {" of "}
          <span className="font-medium tabular-nums text-foreground">{total}</span>
          {" "}
          {label.toLowerCase()}
        </p>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" />
          </Button>

          <div className="flex items-center gap-1">
            {pages.map((p, idx) =>
              typeof p === "number" ? (
                <Button
                  key={p}
                  type="button"
                  variant={page === p ? "outline" : "ghost"}
                  size="icon-sm"
                  onClick={() => onPageChange(p)}
                  className={
                    page === p
                      ? "font-medium tabular-nums"
                      : "text-muted-foreground font-normal tabular-nums"
                  }
                >
                  {p}
                </Button>
              ) : (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-1.5 text-sm text-muted-foreground select-none"
                >
                  ...
                </span>
              )
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

export default PaginationBar;

