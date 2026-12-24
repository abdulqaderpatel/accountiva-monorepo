import React from "react";
import { FileSpreadsheet, ArrowRight, ExternalLink } from "lucide-react";
import { Modal } from "@/components/ui/modal";

interface ImportSourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAccountiva: () => void;
  onSelectZoho: () => void;
}

export function ImportSourceModal({
  isOpen,
  onClose,
  onSelectAccountiva,
  onSelectZoho,
}: ImportSourceModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Import Invoices"
      description="Select your source platform to migrate or bulk-create invoices."
      maxWidthClass="max-w-md"
      bodyClass="p-6 space-y-3"
    >
      {/* Accountiva CSV */}
      <button
        type="button"
        onClick={() => {
          onClose();
          onSelectAccountiva();
        }}
        className="w-full flex items-center justify-between p-4 bg-card border border-border rounded-lg hover:bg-accent/50 hover:border-ring transition-colors group text-left cursor-pointer"
      >
        <div className="flex items-center gap-3.5">
          <div className="size-10 rounded-md bg-muted border border-border flex items-center justify-center text-foreground shrink-0">
            <FileSpreadsheet className="size-5" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">Accountiva CSV</p>
            <p className="text-xs text-muted-foreground leading-snug">
              Standard template with live validation, preview &amp; batch import
            </p>
          </div>
        </div>
        <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0 ml-2" />
      </button>

      {/* Zoho Books */}
      <button
        type="button"
        onClick={() => {
          onClose();
          onSelectZoho();
        }}
        className="w-full flex items-center justify-between p-4 bg-card border border-border rounded-lg hover:bg-accent/50 hover:border-ring transition-colors group text-left cursor-pointer"
      >
        <div className="flex items-center gap-3.5">
          <div className="size-10 rounded-md bg-muted border border-border flex items-center justify-center text-foreground font-semibold text-base shrink-0">
            Z
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">Zoho Books</p>
            <p className="text-xs text-muted-foreground leading-snug">
              Import invoices, customers &amp; line items from Zoho CSV export
            </p>
          </div>
        </div>
        <ExternalLink className="size-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0 ml-2" />
      </button>

      {/* QuickBooks (Coming Soon) */}
      <div className="w-full flex items-center justify-between p-4 bg-muted/30 border border-border rounded-lg opacity-60 cursor-not-allowed text-left">
        <div className="flex items-center gap-3.5">
          <div className="size-10 rounded-md bg-muted border border-border flex items-center justify-center text-muted-foreground font-semibold text-base shrink-0">
            Q
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-foreground">QuickBooks</p>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-secondary text-secondary-foreground border border-border">
                Coming soon
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-snug">
              Direct QuickBooks Online sync &amp; multi-format parser
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

