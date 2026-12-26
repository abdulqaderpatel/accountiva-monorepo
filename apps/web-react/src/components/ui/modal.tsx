import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ModalProps {
  open?: boolean;
  isOpen?: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "5xl";
  maxWidthClass?: string;
  zIndexClass?: string;
  bodyClass?: string;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  closeOnBackdrop?: boolean;
}

const maxWidthMap: Record<string, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
};

export function Modal({
  open,
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = "xl",
  maxWidthClass,
  zIndexClass = "z-50",
  bodyClass = "p-6",
  header,
  footer,
  closeOnBackdrop = false,
}: ModalProps) {
  const isVisible = open ?? isOpen ?? false;
  const resolvedMaxWidth =
    maxWidthClass || (maxWidth ? maxWidthMap[maxWidth] || maxWidth : "max-w-xl");

  return (
    <DialogPrimitive.Root
      open={isVisible}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            zIndexClass,
          )}
        />
        <DialogPrimitive.Content
          onInteractOutside={(e) => {
            if (!closeOnBackdrop) e.preventDefault();
          }}
          className={cn(
            "fixed left-1/2 top-1/2 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border bg-background text-foreground shadow-lg outline-none duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
            zIndexClass,
            resolvedMaxWidth,
          )}
        >
          {/* Header */}
          {header !== undefined ? (
            header
          ) : title || description ? (
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border bg-background px-6 py-4">
              <div className="min-w-0 space-y-1">
                {title && (
                  <DialogPrimitive.Title className="text-lg font-semibold leading-none tracking-tight text-foreground">
                    {title}
                  </DialogPrimitive.Title>
                )}
                {description ? (
                  <DialogPrimitive.Description className="text-sm text-muted-foreground">
                    {description}
                  </DialogPrimitive.Description>
                ) : (
                  <DialogPrimitive.Description className="sr-only">
                    Dialog content
                  </DialogPrimitive.Description>
                )}
              </div>
              <DialogPrimitive.Close
                aria-label="Close dialog"
                className="ring-offset-background focus:ring-ring rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden cursor-pointer"
              >
                <X className="size-4" />
              </DialogPrimitive.Close>
            </div>
          ) : (
            <DialogPrimitive.Title className="sr-only">Dialog</DialogPrimitive.Title>
          )}

          {/* Body */}
          <div
            data-slot="modal-body"
            className={cn("min-h-0 flex-1 overflow-y-auto custom-scrollbar", bodyClass)}
          >
            {children}
          </div>

          {/* Footer */}
          {footer && (
            <div
              data-slot="modal-footer"
              className="flex shrink-0 flex-col-reverse gap-2 border-t border-border bg-muted/30 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:gap-2.5 sm:px-6 sm:py-3.5"
            >
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export default Modal;
