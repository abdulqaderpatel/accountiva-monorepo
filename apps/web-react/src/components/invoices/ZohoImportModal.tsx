import React, { useState, useRef } from "react";
import {
  X,
  UploadCloud,
  HelpCircle,
  Info,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import api from "@/lib/api";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

interface ZohoImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ZohoImportModal({
  isOpen,
  onClose,
  onSuccess,
}: ZohoImportModalProps) {
  const queryClient = useQueryClient();
  const [isDragOver, setIsDragOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const processImport = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".csv")) {
      toast.error("Invalid file format", {
        description: "Please upload a valid CSV file exported from Zoho Books.",
      });
      return;
    }

    setImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await api.post("/invoices/import/zoho", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      const stats = response.data?.stats || {};
      toast.success("Import completed successfully!", {
        description: `Imported ${stats.invoices ?? 0} invoices, ${stats.customers ?? 0} customers, and ${stats.items ?? 0} items.`,
      });

      // Invalidate relevant queries to refresh list
      await queryClient.invalidateQueries({ queryKey: ["invoices"] });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      await queryClient.invalidateQueries({ queryKey: ["items"] });

      if (fileInputRef.current) fileInputRef.current.value = "";
      onSuccess?.();
      onClose();
    } catch (err: any) {
      console.error("Zoho Import failed:", err);
      const backendError = err.response?.data;
      toast.error(backendError?.error || "Zoho Import Failed", {
        description:
          backendError?.description ||
          "An error occurred while parsing the Zoho Books CSV. Please ensure it is an itemized invoice export.",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processImport(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processImport(file);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title=""
      maxWidthClass="max-w-lg"
      bodyClass="p-0 overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-md bg-primary flex items-center justify-center text-primary-foreground font-semibold text-base">
            Z
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground leading-tight">Import from Zoho</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Zoho Books CSV importer
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 relative">
          <div className="relative">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setShowHowTo(!showHowTo)}
              aria-label="Import help"
            >
              <HelpCircle className="size-4" />
            </Button>

            {showHowTo && (
              <div className="absolute right-0 top-full mt-2 w-72 p-4 bg-popover text-popover-foreground border border-border rounded-md shadow-md z-50 animate-in fade-in zoom-in-95 text-left">
                <p className="text-xs font-semibold mb-2 text-foreground">
                  How to export from Zoho
                </p>
                <ol className="text-xs text-muted-foreground space-y-1.5 list-decimal ml-4 leading-relaxed">
                  <li>Log in to your Zoho Books account.</li>
                  <li>Go to <strong className="text-foreground font-medium">Sales &gt; Invoices</strong>.</li>
                  <li>Click <strong className="text-foreground font-medium">More (...)</strong> in the top right.</li>
                  <li>Select <strong className="text-foreground font-medium">Export Invoices</strong>.</li>
                  <li>Choose <strong className="text-foreground font-medium">CSV format</strong> and download.</li>
                </ol>
              </div>
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>

      <div className="p-6 space-y-4">
        {/* Drag and Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleFileDrop}
          onClick={() => !importing && fileInputRef.current?.click()}
          className={cn(
            "relative border border-dashed rounded-lg p-10 transition-colors flex flex-col items-center justify-center text-center gap-3 cursor-pointer",
            isDragOver
              ? "border-primary bg-accent/50"
              : "border-border bg-muted/20 hover:bg-muted/40 hover:border-ring"
          )}
        >
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".csv"
            onChange={handleFileChange}
          />

          <div className="size-12 rounded-lg bg-muted border border-border flex items-center justify-center text-foreground">
            <UploadCloud className="size-6" />
          </div>

          <div>
            <p className="text-sm font-medium text-foreground">
              Click to upload or drag &amp; drop
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Standard Zoho Books Invoice CSV supported
            </p>
          </div>

          {importing && (
            <div className="absolute inset-0 bg-background/85 backdrop-blur-xs flex items-center justify-center rounded-lg z-10">
              <div className="flex flex-col items-center gap-2.5">
                <Spinner size="lg" />
                <p className="text-xs font-medium text-foreground">
                  Processing Zoho data...
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Informative Tip */}
        <div className="p-3.5 bg-muted/40 rounded-md border border-border flex items-start gap-2.5">
          <Info className="size-4 text-muted-foreground shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong className="text-foreground font-medium">Tip:</strong> Ensure you export &quot;itemized&quot; invoices from Zoho Books to import all your services and products correctly.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            Select File
          </Button>
        </div>
      </div>
    </Modal>
  );
}

