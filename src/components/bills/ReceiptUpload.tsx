import {
  ArrowsClockwiseIcon,
  CameraIcon,
  ImageIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { OCRBillDraft } from "@/domain/schemas";
import { formatOcrErrorMessage, isOcrError } from "@/effect/errors";
import { runScanReceipt } from "@/effect/runtime";

interface UploadVariables {
  readonly file: File;
  readonly signal: AbortSignal;
}

export interface ReceiptUploadProps {
  readonly onDraftReady: (draft: OCRBillDraft) => void;
}

const isAbortOrInterruptError = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  if ("_tag" in error && error._tag === "InterruptError") {
    return true;
  }
  if ("name" in error && error.name === "AbortError") {
    return true;
  }
  return false;
};

export const ReceiptUpload = ({ onDraftReady }: ReceiptUploadProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const onDraftReadyRef = useRef(onDraftReady);
  const dragDepthRef = useRef(0);

  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string | null>(null);

  useEffect(() => {
    onDraftReadyRef.current = onDraftReady;
  }, [onDraftReady]);

  useEffect(
    () => () => {
      if (previewUrl !== null) {
        URL.revokeObjectURL(previewUrl);
      }
    },
    [previewUrl]
  );

  useEffect(
    () => () => {
      abortControllerRef.current?.abort();
    },
    []
  );

  const { isPending, mutate } = useMutation({
    mutationFn: async ({ file, signal }: UploadVariables) =>
      await runScanReceipt(file, signal),
    networkMode: "always",
    onError: (error, variables) => {
      if (variables.signal.aborted || isAbortOrInterruptError(error)) {
        return;
      }

      if (isOcrError(error)) {
        toast.error(formatOcrErrorMessage(error));
        return;
      }

      toast.error(
        "Could not scan receipt. Try again or enter details manually."
      );
    },
    onSuccess: ({ draft, previewFile }, variables) => {
      if (variables.signal.aborted) {
        return;
      }

      const nextUrl = URL.createObjectURL(previewFile);
      setPreviewUrl(nextUrl);
      setPreviewFileName(variables.file.name || "pasted-receipt");
      onDraftReadyRef.current(draft);
      toast.success("receipt scanned");
    },
    retry: 0,
  });

  const startScan = useCallback(
    (file: File): void => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      mutate({ file, signal: controller.signal });
    },
    [mutate]
  );

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent): void => {
      const items = event.clipboardData?.items;
      if (!items) {
        return;
      }

      for (const item of items) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const pastedFile = item.getAsFile();
          if (pastedFile) {
            event.preventDefault();
            startScan(pastedFile);
            return;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => {
      window.removeEventListener("paste", handlePaste);
    };
  }, [startScan]);

  const resetFileInputs = (): void => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = "";
    }
  };

  const handleFileInputChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ): void => {
    const selectedFile = event.target.files?.[0];
    resetFileInputs();
    if (selectedFile) {
      startScan(selectedFile);
    }
  };

  const handleClear = (): void => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    resetFileInputs();
    setPreviewUrl(null);
    setPreviewFileName(null);
  };

  const handleCancelScan = (): void => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  };

  const renderDropzoneBody = () => {
    if (isPending) {
      return (
        <output className="block space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-foreground text-sm font-medium">
              scanning receipt...
            </p>
            <Button
              onClick={handleCancelScan}
              size="sm"
              type="button"
              variant="ghost"
            >
              cancel
            </Button>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </output>
      );
    }

    if (previewUrl === null) {
      return (
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-full">
            <ImageIcon aria-hidden="true" className="size-5" />
          </div>
          <div className="space-y-1">
            <p className="text-foreground text-sm font-medium">
              scan a receipt to pre-fill items and totals
            </p>
            <p className="text-muted-foreground text-xs">
              Drop an image here, choose a photo, or press Ctrl/Cmd+V to paste.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              onClick={() => {
                fileInputRef.current?.click();
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              <UploadSimpleIcon aria-hidden="true" />
              <span>scan receipt</span>
            </Button>
            <Button
              onClick={() => {
                cameraInputRef.current?.click();
              }}
              size="sm"
              type="button"
              variant="ghost"
            >
              <CameraIcon aria-hidden="true" />
              <span>camera</span>
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <img
          alt="Scanned receipt preview"
          className="border-border bg-muted h-24 w-20 shrink-0 rounded-md border object-cover"
          src={previewUrl}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-foreground truncate text-sm font-medium">
            {previewFileName ?? "receipt image"}
          </p>
          <p className="text-muted-foreground text-xs">
            Fields pre-filled from receipt. Review and adjust below.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => {
              fileInputRef.current?.click();
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            <ArrowsClockwiseIcon aria-hidden="true" />
            <span>replace</span>
          </Button>
          <Button
            aria-label="Clear receipt preview"
            onClick={handleClear}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <XIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <section aria-label="Receipt scanner" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-muted-foreground text-[11px] font-medium tracking-widest uppercase">
          RECEIPT SCAN
        </h2>
        <span className="text-muted-foreground text-xs">optional</span>
      </div>

      <input
        accept="image/*"
        aria-hidden="true"
        className="sr-only"
        onChange={handleFileInputChange}
        ref={fileInputRef}
        tabIndex={-1}
        type="file"
      />
      <input
        accept="image/*"
        aria-hidden="true"
        capture="environment"
        className="sr-only"
        onChange={handleFileInputChange}
        ref={cameraInputRef}
        tabIndex={-1}
        type="file"
      />

      <Card
        className={
          isDragging
            ? "border-primary bg-muted/50 border-dashed transition-colors"
            : "border-dashed transition-colors"
        }
        onDragEnter={(event) => {
          event.preventDefault();
          dragDepthRef.current += 1;
          setIsDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          dragDepthRef.current -= 1;
          if (dragDepthRef.current <= 0) {
            dragDepthRef.current = 0;
            setIsDragging(false);
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!isDragging) {
            setIsDragging(true);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          dragDepthRef.current = 0;
          setIsDragging(false);
          const [droppedFile] = event.dataTransfer.files;
          if (droppedFile !== undefined) {
            startScan(droppedFile);
          }
        }}
      >
        <CardContent className="py-5">{renderDropzoneBody()}</CardContent>
      </Card>
    </section>
  );
};
