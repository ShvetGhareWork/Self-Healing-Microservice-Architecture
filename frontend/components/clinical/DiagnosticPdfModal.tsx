"use client";

import React, { useEffect, useRef, useState } from "react";
import { fetchDiagnosticPdfBlobUrl } from "@/lib/api/clinicalApi";
import { Download, FileText, Printer, RefreshCw, X } from "lucide-react";

interface DiagnosticPdfModalProps {
  documentId: string | null;
  fileName?: string | null;
  onClose: () => void;
}

export default function DiagnosticPdfModal({
  documentId,
  fileName,
  onClose,
}: DiagnosticPdfModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (!documentId) return;
    let active = true;
    let createdUrl: string | null = null;

    setIsLoading(true);
    setError(null);
    fetchDiagnosticPdfBlobUrl(documentId)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load PDF document");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
      setBlobUrl(null);
    };
  }, [documentId]);

  if (!documentId) return null;

  const handlePrint = () => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    } else if (blobUrl) {
      window.open(blobUrl, "_blank");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[85vh] bg-white border border-[#D1D5DB] rounded-[3px] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#D1D5DB] bg-[#F9FAFB] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#1D4ED8]" />
            <span className="font-bold text-slate-900 uppercase tracking-tight">
              {fileName || "Diagnostic Report PDF"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {blobUrl && (
              <>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#D1D5DB] bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Print Hard Copy</span>
                </button>
                <a
                  href={blobUrl}
                  download={fileName || "diagnostic-report.pdf"}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Soft Copy</span>
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              aria-label="Close PDF viewer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-[#F3F4F6] flex items-center justify-center overflow-hidden">
          {isLoading ? (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <RefreshCw className="w-4 h-4 animate-spin text-[#1D4ED8]" />
              <span>Loading diagnostic PDF...</span>
            </div>
          ) : error ? (
            <div className="p-4 bg-red-50 border border-red-300 rounded-[3px] text-xs text-[#DC2626]">
              {error}
            </div>
          ) : blobUrl ? (
            <iframe
              ref={iframeRef}
              src={blobUrl}
              title={fileName || "Diagnostic Report PDF"}
              className="w-full h-full border-0 bg-white"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
