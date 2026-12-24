import React, { useState, useEffect, useRef, useMemo } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { toast } from "sonner";
import api from "@/lib/api";
import { ENTITY_TEMPLATES, downloadSampleCsv } from "@accountiva/shared/csvTemplates";
import { parseAndValidateCsv, type CsvParseResult } from "@accountiva/shared/csvParser";
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Layers,
} from "lucide-react";

export interface BulkUploadModalProps {
  open: boolean;
  entity: string;
  title?: string;
  description?: string;
  onClose: () => void;
  onSuccess?: (data?: any) => void;
}

export function BulkUploadModal({
  open,
  entity,
  title,
  description,
  onClose,
  onSuccess,
}: BulkUploadModalProps) {
  // Steps: 1 = File Upload, 2 = Preview & Validation, 3 = Completed Results
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);
  const [duplicateStrategy, setDuplicateStrategy] = useState<"skip" | "update" | "error">("skip");
  const [isImporting, setIsImporting] = useState(false);
  const [importResults, setImportResults] = useState<{
    successCount: number;
    skippedCount: number;
    errorCount: number;
    message: string;
  } | null>(null);

  const templateConfig = useMemo(() => {
    return ENTITY_TEMPLATES[entity] || null;
  }, [entity]);

  const modalTitle = useMemo(() => {
    if (title) return title;
    const name = templateConfig?.displayName || entity;
    return `Import ${name}`;
  }, [title, templateConfig, entity]);

  const modalDescription = useMemo(() => {
    if (description) return description;
    return `Upload a CSV file to bulk import ${templateConfig?.displayName.toLowerCase() || entity} into your organization.`;
  }, [description, templateConfig, entity]);

  // Reset state whenever modal opens
  useEffect(() => {
    if (open) {
      setStep(1);
      setSelectedFile(null);
      setParseResult(null);
      setDuplicateStrategy("skip");
      setIsImporting(false);
      setImportResults(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [open]);

  const processFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      toast.error("Invalid file format", {
        description: "Please upload a comma-separated CSV (.csv) file.",
      });
      return;
    }

    setSelectedFile(file);
    try {
      const text = await file.text();
      const result = parseAndValidateCsv(text, entity);

      if (result.totalRows === 0) {
        toast.error("Empty CSV file", {
          description: "The uploaded file does not contain any data rows.",
        });
        return;
      }

      setParseResult(result);
      setStep(2); // Move to preview
    } catch (err: any) {
      console.error("CSV parse error:", err);
      toast.error("Failed to parse CSV", {
        description: err?.message || "Could not parse the uploaded file.",
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const handleDownloadTemplate = () => {
    downloadSampleCsv(entity);
  };

  // Preview columns to display in table (limit to first 4 relevant columns)
  const previewColumns = useMemo(() => {
    if (!parseResult?.rows.length) return [];
    const firstRow = parseResult.rows[0]?.mappedData || {};
    const keys = Object.keys(firstRow).filter((k) => k !== "items");
    return keys.slice(0, 4);
  }, [parseResult]);

  const formatHeaderKey = (key: string) => {
    return key
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (str) => str.toUpperCase());
  };

  const executeImport = async () => {
    if (!parseResult || parseResult.payload.length === 0) {
      toast.error("No valid data to import");
      return;
    }

    setIsImporting(true);
    try {
      const response = await api.post(`/${entity}/bulk-import`, {
        items: parseResult.payload,
        duplicateStrategy,
      });

      const data = response.data || {};
      const imported = data.importedCount ?? data.count ?? parseResult.validRows;
      const skipped = data.skippedCount ?? 0;
      const updated = data.updatedCount ?? 0;
      const errors = data.errorCount ?? 0;

      const parts = [
        `Successfully imported ${imported} ${templateConfig?.displayName || entity}.`,
      ];
      if (skipped > 0) parts.push(`${skipped} duplicate${skipped > 1 ? "s" : ""} skipped.`);
      if (updated > 0) parts.push(`${updated} existing record${updated > 1 ? "s" : ""} updated.`);
      if (errors > 0) parts.push(`${errors} error${errors > 1 ? "s" : ""}.`);

      const resObj = {
        successCount: imported,
        skippedCount: skipped,
        errorCount: errors,
        message: parts.join(" "),
      };

      setImportResults(resObj);
      setStep(3);
      onSuccess?.(data);
      toast.success("Import completed", {
        description: resObj.message,
      });
    } catch (err: any) {
      console.error("Bulk import error:", err);
      const serverErr =
        err.response?.data?.error || err.message || "An error occurred during import.";
      toast.error("Import Failed", {
        description: serverErr,
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={modalTitle}
      description={modalDescription}
      maxWidthClass={step === 2 ? "max-w-3xl" : "max-w-xl"}
      bodyClass="p-6 space-y-6"
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between w-full">
          <div>
            {step === 2 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep(1)}
                disabled={isImporting}
              >
                <ArrowLeft className="size-3.5" />
                Back
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step !== 3 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isImporting}
              >
                Cancel
              </Button>
            )}

            {step === 2 && (
              <Button
                type="button"
                size="sm"
                onClick={executeImport}
                loading={isImporting}
                disabled={isImporting || !parseResult || parseResult.validRows === 0}
              >
                {!isImporting && <ArrowRight className="size-3.5" />}
                {isImporting ? "Importing..." : `Import ${parseResult?.validRows || 0} Records`}
              </Button>
            )}

            {step === 3 && (
              <Button type="button" size="sm" onClick={onClose}>
                Done
              </Button>
            )}
          </div>
        </div>
      }
    >
      {/* STEP 1: Upload & Download Template */}
      {step === 1 && (
        <div className="space-y-5">
          {/* Drag & Drop Upload Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative border border-dashed rounded-lg p-8 transition-colors flex flex-col items-center justify-center text-center gap-3 cursor-pointer ${
              isDragOver
                ? "border-primary bg-accent/50"
                : "border-border bg-muted/20 hover:bg-muted/40 hover:border-ring"
            }`}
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
              <p className="text-sm font-medium text-foreground">Click to upload or drag and drop</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Standard CSV format (.csv) up to 10MB
              </p>
            </div>
          </div>

          {/* Sample Template Download & Instructions Card */}
          <div className="p-4 bg-muted/30 border border-border rounded-lg space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="size-4 text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">Need the correct CSV format?</span>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={handleDownloadTemplate}>
                <Download className="size-3.5" />
                Download Sample
              </Button>
            </div>

            {templateConfig?.instructions && templateConfig.instructions.length > 0 && (
              <div className="pt-3 border-t border-border">
                <p className="text-xs font-medium text-foreground mb-1.5">
                  Guidelines
                </p>
                <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                  {templateConfig.instructions.map((inst, i) => (
                    <li key={i}>{inst}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: Preview & Validation Table */}
      {step === 2 && (
        <div className="space-y-5">
          {/* File stats banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-muted/30 border border-border rounded-lg">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="size-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-foreground truncate max-w-[280px]">
                  {selectedFile?.name}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {((selectedFile?.size || 0) / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>

            {/* Counter Badges */}
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded-md bg-secondary text-secondary-foreground font-medium border border-border tabular-nums">
                {parseResult?.totalRows} Rows
              </span>
              <span className="px-2 py-0.5 rounded-md bg-success/12 text-success font-medium flex items-center gap-1 tabular-nums">
                <CheckCircle2 className="size-3" />
                {parseResult?.validRows} Valid
              </span>
              {(parseResult?.invalidRows || 0) > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-destructive/12 text-destructive font-medium flex items-center gap-1 tabular-nums">
                  <AlertCircle className="size-3" />
                  {parseResult?.invalidRows} Errors
                </span>
              )}
            </div>
          </div>

          {/* Preview Table Container */}
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="max-h-60 overflow-y-auto overflow-x-auto text-xs">
              <Table className="text-xs">
                <TableHeader className="bg-muted/50 sticky top-0 z-10">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-2 px-3 w-12 text-center">#</TableHead>
                    <TableHead className="py-2 px-3 w-24">Status</TableHead>
                    {previewColumns.map((col) => (
                      <TableHead key={col} className="py-2 px-3 whitespace-nowrap">
                        {formatHeaderKey(col)}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parseResult?.rows.slice(0, 10).map((row) => (
                    <TableRow
                      key={row.rowIndex}
                      className={row.isValid ? "" : "bg-destructive/5 hover:bg-destructive/10"}
                    >
                      <TableCell className="py-2 px-3 text-center text-muted-foreground tabular-nums">
                        {row.rowIndex}
                      </TableCell>
                      <TableCell className="py-2 px-3">
                        {row.isValid ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                            <CheckCircle2 className="size-3.5" />
                            Valid
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 text-xs font-medium text-destructive cursor-help"
                            title={row.errors.join(", ")}
                          >
                            <AlertCircle className="size-3.5" />
                            {row.errors[0] || "Error"}
                          </span>
                        )}
                      </TableCell>
                      {previewColumns.map((col) => (
                        <TableCell
                          key={col}
                          className="py-2 px-3 max-w-[180px] truncate text-foreground"
                        >
                          {row.mappedData[col] || "-"}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {(parseResult?.rows.length || 0) > 10 && (
              <div className="p-2 bg-muted/30 text-center border-t border-border">
                <span className="text-xs text-muted-foreground">
                  Showing first 10 of {parseResult?.rows.length} rows
                </span>
              </div>
            )}
          </div>

          {/* Duplicate Handling Strategy Selector */}
          <div className="p-4 bg-muted/30 border border-border rounded-lg space-y-2.5">
            <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
              <Layers className="size-3.5 text-muted-foreground" />
              If duplicate records are found:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label
                className={`flex items-center gap-2 p-2.5 rounded-md border text-xs cursor-pointer transition-colors ${
                  duplicateStrategy === "skip"
                    ? "border-primary bg-background text-foreground font-medium"
                    : "border-border bg-card hover:bg-accent/50 text-muted-foreground"
                }`}
              >
                <input
                  type="radio"
                  name="duplicateStrategy"
                  value="skip"
                  checked={duplicateStrategy === "skip"}
                  onChange={() => setDuplicateStrategy("skip")}
                  className="accent-primary h-3.5 w-3.5 cursor-pointer"
                />
                <span>Skip duplicate</span>
              </label>

              <label
                className={`flex items-center gap-2 p-2.5 rounded-md border text-xs cursor-pointer transition-colors ${
                  duplicateStrategy === "update"
                    ? "border-primary bg-background text-foreground font-medium"
                    : "border-border bg-card hover:bg-accent/50 text-muted-foreground"
                }`}
              >
                <input
                  type="radio"
                  name="duplicateStrategy"
                  value="update"
                  checked={duplicateStrategy === "update"}
                  onChange={() => setDuplicateStrategy("update")}
                  className="accent-primary h-3.5 w-3.5 cursor-pointer"
                />
                <span>Overwrite existing</span>
              </label>

              <label
                className={`flex items-center gap-2 p-2.5 rounded-md border text-xs cursor-pointer transition-colors ${
                  duplicateStrategy === "error"
                    ? "border-primary bg-background text-foreground font-medium"
                    : "border-border bg-card hover:bg-accent/50 text-muted-foreground"
                }`}
              >
                <input
                  type="radio"
                  name="duplicateStrategy"
                  value="error"
                  checked={duplicateStrategy === "error"}
                  onChange={() => setDuplicateStrategy("error")}
                  className="accent-primary h-3.5 w-3.5 cursor-pointer"
                />
                <span>Reject import</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: Results Summary Screen */}
      {step === 3 && (
        <div className="space-y-6 text-center py-4">
          <div className="size-14 rounded-full bg-success/12 text-success mx-auto flex items-center justify-center">
            <CheckCircle2 className="size-7" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-semibold text-foreground">Import Completed Successfully</h3>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              {importResults?.message}
            </p>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-3 p-4 bg-muted/30 border border-border rounded-lg">
            <div className="p-3 bg-background border border-border rounded-md">
              <p className="text-xs text-muted-foreground font-medium">Created</p>
              <p className="text-xl font-semibold text-success tabular-nums mt-0.5">{importResults?.successCount}</p>
            </div>
            <div className="p-3 bg-background border border-border rounded-md">
              <p className="text-xs text-muted-foreground font-medium">Skipped</p>
              <p className="text-xl font-semibold text-warning tabular-nums mt-0.5">{importResults?.skippedCount}</p>
            </div>
            <div className="p-3 bg-background border border-border rounded-md">
              <p className="text-xs text-muted-foreground font-medium">Errors</p>
              <p className="text-xl font-semibold text-destructive tabular-nums mt-0.5">{importResults?.errorCount}</p>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default BulkUploadModal;

