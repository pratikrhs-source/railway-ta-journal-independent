import React, {useState} from 'react';
import {Download, Printer, RotateCcw, X, ZoomIn, ZoomOut} from 'lucide-react';
import {GeneratedPdfResult} from '../utils/pdfGenerator';

interface PdfPreviewModalProps {
  open: boolean;
  pdfResult: GeneratedPdfResult | null;
  overflowCount: number;
  onDownload: () => void;
  onPrint: () => void;
  onFillNew: () => void;
  onClose: () => void;
}

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  open,
  pdfResult,
  overflowCount,
  onDownload,
  onPrint,
  onFillNew,
  onClose,
}) => {
  const [zoomed, setZoomed] = useState(false);

  if (!open || !pdfResult) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/95"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
    >
      {/* Preview Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 bg-slate-900 px-4 py-3 text-white">
        <div className="min-w-0">
          <h2 id="pdf-preview-title" className="truncate text-sm font-bold">
            Official Two-Page A4 Landscape Preview
          </h2>
          <p className="truncate text-xs text-slate-300">
            {pdfResult.filename} · {pdfResult.pageCount} Pages · 297 mm × 210 mm
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 transition whitespace-nowrap"
          >
            {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
            {zoomed ? 'Fit Width' : 'Zoom 100%'}
          </button>

          <button
            type="button"
            onClick={onDownload}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            DOWNLOAD PDF
          </button>

          <button
            type="button"
            onClick={onPrint}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 transition whitespace-nowrap"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            PRINT JOURNAL
          </button>

          <button
            type="button"
            onClick={onFillNew}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            FILL NEW
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDF preview"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Overflow Notice if applicable */}
      {overflowCount > 0 && (
        <div className="bg-amber-600 px-4 py-2 text-center text-xs font-semibold text-white">
          Warning: {overflowCount} excess journey {overflowCount === 1 ? 'entry does' : 'entries do'}{' '}
          not fit within the official two-page A4 limit (26 rows max). Close preview to adjust entries.
        </div>
      )}

      {/* Two Official A4 Landscape Sheets */}
      <div className="flex-1 overflow-auto p-4 sm:p-6">
        <div
          className={`mx-auto space-y-6 ${zoomed ? 'w-[1120px]' : 'max-w-5xl w-full'}`}
        >
          {/* Page 1 */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
              <span className="font-semibold">Page 1 of 2 — Original Front Page (GA-31)</span>
              <span className="font-tabular">A4 Landscape · 297 × 210 mm</span>
            </div>
            <div className="overflow-hidden rounded bg-white shadow-2xl">
              <img
                src={pdfResult.page1DataUrl}
                alt="Official Indian Railways Travelling Allowance Journal Page 1 Front Page"
                className="block w-full h-auto"
              />
            </div>
          </div>

          {/* Page 2 */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
              <span className="font-semibold">
                Page 2 of 2 — Continuation, Declaration, Signatures &amp; Notes
              </span>
              <span className="font-tabular">A4 Landscape · 297 × 210 mm</span>
            </div>
            <div className="overflow-hidden rounded bg-white shadow-2xl">
              <img
                src={pdfResult.page2DataUrl}
                alt="Official Indian Railways Travelling Allowance Journal Page 2 Continuation and Declaration"
                className="block w-full h-auto"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
