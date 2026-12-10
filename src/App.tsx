import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Download,
  Eraser,
  Eye,
  FileCheck2,
  FileDown,
  FilePlus2,
  Loader2,
  Printer,
  RotateCcw,
  Share2,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import {ConfirmDialog} from './components/ConfirmDialog';
import {EmployeeDetailsForm} from './components/EmployeeDetailsForm';
import {JourneyEntryModal} from './components/JourneyEntryModal';
import {JourneyTableSection} from './components/JourneyTableSection';
import {LeaveDetailsSection} from './components/LeaveDetailsSection';
import {OfficialJournalPrintView} from './components/OfficialJournalPrintView';
import {PdfPreviewModal} from './components/PdfPreviewModal';
import {PWAInstallButton} from './components/PWAInstallButton';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {
  CalculatedJourneyRow,
  DEFAULT_TA_RATE,
  EMPTY_EMPLOYEE_DETAILS,
  EmployeeDetails,
  JourneyEntry,
} from './types/journal';
import {
  areBilingualFontsReady,
  detectDownloadEnvironment,
  DownloadAttemptResult,
  ensureBilingualFontsLoaded,
  generateDiagnosticTestPdf,
  GeneratedPdfResult,
  generateOfficialJournalPdf,
  generateOfficialJournalPdfSync,
  PdfPipelineError,
  sharePdfFileFallback,
  triggerDirectPdfDownload,
} from './utils/pdfGenerator';
import {calculateJournalSummary} from './utils/taCalculator';

interface StatusNotice {
  type: 'info' | 'error';
  message: string;
  detail?: string;
}

type ConfirmAction =
  | null
  | 'fill-new'
  | 'new-journal'
  | 'clear-form'
  | 'clear-journeys';

export default function App() {
  const isOnline = useOnlineStatus();

  // Strictly in-memory state — NO localStorage, sessionStorage, IndexedDB, or cookies
  const [employee, setEmployee] = useState<EmployeeDetails>(() => ({
    ...EMPTY_EMPLOYEE_DETAILS,
  }));
  const [journeys, setJourneys] = useState<JourneyEntry[]>([]);

  // Modal & PDF state
  const [journeyModalOpen, setJourneyModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JourneyEntry | null>(null);
  const [pdfResult, setPdfResult] = useState<GeneratedPdfResult | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfDirty, setPdfDirty] = useState(true);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [statusNotice, setStatusNotice] = useState<StatusNotice | null>(null);
  const [activeDownloadPdf, setActiveDownloadPdf] = useState<GeneratedPdfResult | null>(null);
  const [lastDownloadAttempt, setLastDownloadAttempt] = useState<DownloadAttemptResult | null>(null);

  const downloadEnv = useMemo(() => detectDownloadEnvironment(), []);
  const showDevDiagnostic = useMemo(() => {
    if (import.meta.env.DEV) return true;
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('debug') === '1';
    }
    return false;
  }, []);

  const employeeSectionRef = useRef<HTMLDivElement | null>(null);

  const summary = useMemo(() => calculateJournalSummary(journeys), [journeys]);

  const hasAnyData = useMemo(() => {
    const hasEmployeeValue = Object.values(employee).some((v) => v.trim().length > 0);
    return hasEmployeeValue || journeys.length > 0;
  }, [employee, journeys]);

  const lastUsedRate = useMemo(() => {
    if (journeys.length === 0) return DEFAULT_TA_RATE;
    return journeys[journeys.length - 1].rate || DEFAULT_TA_RATE;
  }, [journeys]);

  // Warm up locally bundled Noto Sans & Devanagari fonts immediately on app load
  // so clicking DOWNLOAD PDF or GENERATE JOURNAL stays fast inside mobile user-gesture windows
  useEffect(() => {
    void ensureBilingualFontsLoaded();
  }, []);

  // Clean up object URL when pdfResult changes or unmounts
  useEffect(() => {
    return () => {
      if (pdfResult?.blobUrl) {
        URL.revokeObjectURL(pdfResult.blobUrl);
      }
    };
  }, [pdfResult]);

  // Clean up object URL on standalone download results (e.g. blank/diagnostic) if distinct from preview pdfResult
  useEffect(() => {
    return () => {
      if (activeDownloadPdf?.blobUrl && activeDownloadPdf.blobUrl !== pdfResult?.blobUrl) {
        URL.revokeObjectURL(activeDownloadPdf.blobUrl);
      }
    };
  }, [activeDownloadPdf, pdfResult]);

  // Clear transient non-error notices after 12 seconds when no fallback action is needed
  useEffect(() => {
    if (!statusNotice || statusNotice.type === 'error' || activeDownloadPdf) return;
    const timer = window.setTimeout(() => setStatusNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [statusNotice, activeDownloadPdf]);

  const handleEmployeeChange = useCallback(
    <K extends keyof EmployeeDetails>(field: K, value: EmployeeDetails[K]) => {
      setEmployee((prev) => ({...prev, [field]: value}));
      setPdfDirty(true);
    },
    []
  );

  const handleOpenAddJourney = useCallback(() => {
    setEditingEntry(null);
    setJourneyModalOpen(true);
  }, []);

  const handleOpenEditJourney = useCallback((row: CalculatedJourneyRow) => {
    const rawEntry: JourneyEntry = {
      id: row.id,
      date: row.date,
      trainNo: row.trainNo,
      timeLeft: row.timeLeft,
      timeArrived: row.timeArrived,
      stationFrom: row.stationFrom,
      stationTo: row.stationTo,
      hasReturnLeg: row.hasReturnLeg,
      returnTrainNo: row.returnTrainNo,
      returnTimeLeft: row.returnTimeLeft,
      returnTimeArrived: row.returnTimeArrived,
      returnStationFrom: row.returnStationFrom,
      returnStationTo: row.returnStationTo,
      distanceKm: row.distanceKm,
      daysNights: row.daysNights,
      hqDepartureDate: row.hqDepartureDate ?? '',
      hqDepartureTime: row.hqDepartureTime ?? '',
      hqReturnDate: row.hqReturnDate ?? '',
      hqReturnTime: row.hqReturnTime ?? '',
      nightHalt: Boolean(row.nightHalt),
      daysNightsMode: row.daysNightsMode ?? 'AUTO',
      objectOfJourney: row.objectOfJourney,
      rate: row.rate,
    };
    setEditingEntry(rawEntry);
    setJourneyModalOpen(true);
  }, []);

  const handleSaveJourney = useCallback((entry: JourneyEntry, keepOpen = false) => {
    setJourneys((prev) => {
      const idx = prev.findIndex((item) => item.id === entry.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = entry;
        return next;
      }
      return [...prev, entry];
    });
    setPdfDirty(true);
    if (!keepOpen) {
      setJourneyModalOpen(false);
      setEditingEntry(null);
    }
  }, []);

  const handleDeleteJourney = useCallback((id: string) => {
    setJourneys((prev) => prev.filter((j) => j.id !== id));
    setPdfDirty(true);
  }, []);

  const emptySummary = useMemo(() => calculateJournalSummary([]), []);

  const reportPdfError = useCallback((err: unknown, fallbackMessage: string) => {
    setActiveDownloadPdf(null);
    if (err instanceof PdfPipelineError) {
      console.error('[TA-PDF] Pipeline error:', err.code, err.message);
      setStatusNotice({
        type: 'error',
        message: 'Download could not be initiated.',
        detail: err.userMessage,
      });
      return;
    }
    const detail = err instanceof Error ? err.message : 'Unexpected PDF error';
    console.error('[TA-PDF] Unexpected error:', detail);
    setStatusNotice({
      type: 'error',
      message: fallbackMessage,
    });
  }, []);

  /**
   * Single authoritative PDF generation helper (reuses the exact cached document if unchanged
   * so Preview and Download always produce the exact same validated PDF).
   */
  const getOrBuildPdfSync = useCallback((): GeneratedPdfResult => {
    if (pdfResult && !pdfDirty) {
      return pdfResult;
    }
    const generated = generateOfficialJournalPdfSync(employee, summary);
    setPdfResult(generated);
    setPdfDirty(false);
    return generated;
  }, [employee, summary, pdfResult, pdfDirty]);

  const getOrBuildPdfAsync = useCallback(async (): Promise<GeneratedPdfResult | null> => {
    if (pdfResult && !pdfDirty) {
      return pdfResult;
    }
    setIsGenerating(true);
    setStatusNotice({type: 'info', message: 'Generating PDF...'});
    try {
      const generated = await generateOfficialJournalPdf(employee, summary);
      setPdfResult(generated);
      setPdfDirty(false);
      return generated;
    } catch (err) {
      reportPdfError(err, 'PDF generation failed.');
      return null;
    } finally {
      setIsGenerating(false);
    }
  }, [employee, summary, pdfResult, pdfDirty, reportPdfError]);

  const submitValidatedPdfDownload = useCallback(
    (result: GeneratedPdfResult) => {
      setStatusNotice({type: 'info', message: 'Preparing download...'});
      const attempt = triggerDirectPdfDownload(result);
      setActiveDownloadPdf(result);
      setLastDownloadAttempt(attempt);

      const sizeKb = Math.max(1, Math.round(attempt.byteLength / 1024));
      let detail = `${attempt.filename} (${sizeKb} KB · ${attempt.pageCount} ${
        attempt.pageCount === 1 ? 'page' : 'pages'
      } · verified PDF). Browsers do not report Blob download completion — check your device Downloads folder.`;

      if (attempt.env.isInIframe) {
        detail = `${attempt.filename} (${sizeKb} KB). Embedded preview frames may block automatic downloads — open the app directly in Chrome or tap Save / Share below.`;
      } else if (attempt.env.isAndroidWebView) {
        detail = `${attempt.filename} (${sizeKb} KB). In-app WebViews often ignore Blob downloads — open in Chrome or use Share / Save below.`;
      }

      setStatusNotice({
        type: 'info',
        message: 'Download request submitted.',
        detail,
      });
    },
    []
  );

  const handleGenerateJournal = useCallback(async () => {
    try {
      setStatusNotice({type: 'info', message: 'Generating PDF...'});
      const result = areBilingualFontsReady()
        ? getOrBuildPdfSync()
        : await getOrBuildPdfAsync();
      if (!result) return;

      setPreviewOpen(true);
      setActiveDownloadPdf(null);
      setStatusNotice({
        type: 'info',
        message: `2-page A4 landscape PDF ready for preview (${result.filename}).`,
      });
    } catch (err) {
      reportPdfError(err, 'PDF generation failed.');
    }
  }, [getOrBuildPdfSync, getOrBuildPdfAsync, reportPdfError]);

  const handlePdfPreview = useCallback(async () => {
    try {
      const result = areBilingualFontsReady()
        ? getOrBuildPdfSync()
        : await getOrBuildPdfAsync();
      if (result) {
        setPreviewOpen(true);
      }
    } catch (err) {
      reportPdfError(err, 'PDF generation failed.');
    }
  }, [getOrBuildPdfSync, getOrBuildPdfAsync, reportPdfError]);

  /**
   * Single direct PDF download handler for DOWNLOAD PDF (top bar, bottom bar, and Preview modal).
   * Executes synchronously inside the user's click event so desktop & Android Chrome / installed PWAs
   * retain browser user activation during download submission.
   */
  const handleDownloadPdf = useCallback(() => {
    try {
      setStatusNotice({type: 'info', message: 'Generating PDF...'});
      const result = getOrBuildPdfSync();
      submitValidatedPdfDownload(result);
    } catch (err) {
      reportPdfError(err, 'Download could not be initiated.');
    }
  }, [getOrBuildPdfSync, submitValidatedPdfDownload, reportPdfError]);

  /**
   * Dedicated DOWNLOAD BLANK JOURNAL handler using the exact same single validated PDF engine.
   * Generates and submits a clean 2-page blank Form GA-31 PDF without altering current form inputs.
   */
  const handleDownloadBlankJournal = useCallback(() => {
    try {
      setStatusNotice({type: 'info', message: 'Generating PDF...'});
      const blankPdf = generateOfficialJournalPdfSync(EMPTY_EMPLOYEE_DETAILS, emptySummary);
      submitValidatedPdfDownload(blankPdf);
    } catch (err) {
      reportPdfError(err, 'Download could not be initiated.');
    }
  }, [emptySummary, submitValidatedPdfDownload, reportPdfError]);

  /**
   * Developer-only diagnostic test: generates a small valid PDF ("RAILWAY S&T PDF DOWNLOAD TEST")
   * and submits it through the exact same download pipeline.
   */
  const handleDiagnosticTestDownload = useCallback(() => {
    try {
      setStatusNotice({type: 'info', message: 'Generating PDF...'});
      const testPdf = generateDiagnosticTestPdf();
      submitValidatedPdfDownload(testPdf);
    } catch (err) {
      reportPdfError(err, 'Download could not be initiated.');
    }
  }, [submitValidatedPdfDownload, reportPdfError]);

  const handleSharePdfFallback = useCallback(async () => {
    if (!activeDownloadPdf) return;
    try {
      const shared = await sharePdfFileFallback(activeDownloadPdf);
      if (shared) {
        setStatusNotice({
          type: 'info',
          message: 'PDF handed to Android Save / Share sheet.',
          detail: activeDownloadPdf.filename,
        });
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      reportPdfError(err, 'Download could not be initiated.');
    }
  }, [activeDownloadPdf, reportPdfError]);

  const handlePrintJournal = useCallback(() => {
    // Close preview overlay if open so browser prints clean A4 landscape view immediately
    if (previewOpen) {
      setPreviewOpen(false);
      window.setTimeout(() => window.print(), 120);
    } else {
      window.print();
    }
  }, [previewOpen]);

  const resetEntireJournal = useCallback(() => {
    setEmployee({...EMPTY_EMPLOYEE_DETAILS});
    setJourneys([]);
    setPdfResult(null);
    setActiveDownloadPdf(null);
    setPdfDirty(true);
    setPreviewOpen(false);
    setJourneyModalOpen(false);
    setEditingEntry(null);
    setConfirmAction(null);
    window.scrollTo({top: 0, behavior: 'smooth'});
    setStatusNotice({
      type: 'info',
      message: 'Form cleared. Ready for a new employee TA Journal.',
    });
  }, []);

  const handleNewTaJournalClick = useCallback(() => {
    if (hasAnyData) {
      setConfirmAction('new-journal');
    } else {
      employeeSectionRef.current?.scrollIntoView({behavior: 'smooth'});
    }
  }, [hasAnyData]);

  const handleConfirmProceed = useCallback(() => {
    if (confirmAction === 'fill-new' || confirmAction === 'new-journal' || confirmAction === 'clear-form') {
      resetEntireJournal();
    } else if (confirmAction === 'clear-journeys') {
      setJourneys([]);
      setPdfDirty(true);
      setPdfResult(null);
      setConfirmAction(null);
      setStatusNotice({
        type: 'info',
        message: 'All journey entries cleared.',
      });
    }
  }, [confirmAction, resetEntireJournal]);

  const confirmDialogProps = useMemo(() => {
    switch (confirmAction) {
      case 'fill-new':
        return {
          title: 'Start New TA Journal',
          message:
            "Are you sure you want to clear the current employee's information and start a new TA Journal?",
          confirmLabel: 'Yes, Start New Journal',
          destructive: true,
        };
      case 'new-journal':
        return {
          title: 'Create New TA Journal',
          message:
            "Are you sure you want to clear the current employee's information and start a new TA Journal?",
          confirmLabel: 'Start Blank Journal',
          destructive: true,
        };
      case 'clear-form':
        return {
          title: 'Clear Entire Form',
          message:
            'This will erase all entered employee details, journey rows, calculations, and the PDF preview. Previously downloaded PDFs on your device remain unaffected.',
          confirmLabel: 'Clear Form',
          destructive: true,
        };
      case 'clear-journeys':
        return {
          title: 'Clear All Journey Entries',
          message:
            'Are you sure you want to remove all journey rows? Employee details will remain filled.',
          confirmLabel: 'Clear All Entries',
          destructive: true,
        };
      default:
        return null;
    }
  }, [confirmAction]);

  return (
    <>
      {/* ==================== DASHBOARD INTERFACE (HIDDEN ON PRINT) ==================== */}
      <div className="no-print min-h-screen bg-gradient-to-b from-slate-100 via-slate-50 to-sky-50/40 text-slate-900 flex flex-col">
        {/* Indian National Flag Tri-Colour Header with Official Railway Logo */}
        <header className="sticky top-0 z-30 border-t-[3px] border-t-[#FF9933] border-b-[3px] border-b-[#138808] bg-gradient-to-b from-[#FF9933]/35 via-white to-[#138808]/30 text-[#0B2340] shadow-sm backdrop-blur-md">
          <div className="mx-auto flex min-h-[64px] max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              {/* Exact Uploaded Indian Railways Logo — Original Proportions & Colours Preserved */}
              <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full bg-white p-0.5 shadow-sm ring-1 ring-slate-200 overflow-hidden">
                <img
                  src="/assets/aistudio/images__8__0518c32c.jpeg"
                  alt="Indian Railways Official Logo"
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-sm sm:text-lg font-bold tracking-tight text-[#000080] leading-tight">
                  INDIAN RAILWAYS
                </h1>
                <p className="truncate text-[11px] sm:text-xs font-semibold text-slate-700 leading-tight">
                  TRAVELLING ALLOWANCE JOURNAL GENERATOR
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Clear ONLINE / OFFLINE Status Indicator */}
              <div
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap bg-white/85 ${
                  isOnline
                    ? 'border-emerald-300 text-emerald-800'
                    : 'border-amber-300 text-amber-800'
                }`}
              >
                {isOnline ? (
                  <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                )}
                <span>{isOnline ? 'ONLINE' : 'OFFLINE'}</span>
              </div>

              <PWAInstallButton />
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6 space-y-5">
          {/* Action Toolbar — All 6 Core Workflow Buttons */}
          <section
            aria-label="Journal Actions"
            className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm"
          >
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <button
                type="button"
                onClick={handleNewTaJournalClick}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2.5 text-xs sm:text-sm font-semibold text-[#0F2F56] hover:bg-sky-100/80 active:scale-[0.98] transition whitespace-nowrap"
              >
                <FilePlus2 className="h-4 w-4 shrink-0 text-[#15467A]" aria-hidden="true" />
                NEW TA JOURNAL
              </button>

              <button
                type="button"
                onClick={handleGenerateJournal}
                disabled={isGenerating}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B2340] to-[#15467A] px-3 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:from-[#102f54] hover:to-[#1a5592] disabled:opacity-60 active:scale-[0.98] transition whitespace-nowrap"
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                GENERATE JOURNAL
              </button>

              <button
                type="button"
                onClick={handlePdfPreview}
                disabled={isGenerating}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-teal-800 disabled:opacity-60 active:scale-[0.98] transition whitespace-nowrap"
              >
                <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                PDF PREVIEW
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isGenerating}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-60 active:scale-[0.98] transition whitespace-nowrap"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                DOWNLOAD PDF
              </button>

              <button
                type="button"
                onClick={handlePrintJournal}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.98] transition whitespace-nowrap"
              >
                <Printer className="h-4 w-4 shrink-0 text-[#0F2F56]" aria-hidden="true" />
                PRINT JOURNAL
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction('fill-new')}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-amber-400/80 bg-amber-50 px-3 py-2.5 text-xs sm:text-sm font-semibold text-amber-950 hover:bg-amber-100 active:scale-[0.98] transition whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                FILL NEW
              </button>
            </div>

            {/* Dedicated Blank TA Journal Direct PDF Download Row + Clear Form */}
            <div className="mt-3 flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadBlankJournal}
                  disabled={isGenerating}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[#15467A]/30 bg-gradient-to-r from-sky-50 via-white to-emerald-50 px-4 py-2 text-xs sm:text-sm font-bold text-[#0B2340] shadow-xs hover:border-[#15467A]/60 hover:from-sky-100 hover:to-emerald-100 disabled:opacity-60 active:scale-[0.98] transition whitespace-nowrap"
                >
                  <FileDown className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  DOWNLOAD BLANK JOURNAL
                </button>
                <span className="text-xs text-slate-500">
                  Form GA-31 (SRC/G-1677) · Exact 2-Page A4 Landscape PDF · Offline Capable
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConfirmAction('clear-form')}
                className="inline-flex items-center gap-1.5 self-end sm:self-auto text-xs font-semibold text-slate-600 hover:text-red-700 transition whitespace-nowrap"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                CLEAR FORM
              </button>
            </div>
            {/* Developer-Only Temporary Download Diagnostic Bar (Hidden in normal production UI) */}
            {showDevDiagnostic && (
              <div className="mt-3 flex flex-col gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-700 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                    <Wrench className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                    Dev Diagnostic:
                  </span>
                  <span>
                    {downloadEnv.isAndroid ? 'Android' : 'Desktop'} ·{' '}
                    {downloadEnv.isStandalonePwa
                      ? 'Installed PWA'
                      : downloadEnv.isInIframe
                      ? 'Embedded Iframe'
                      : 'Normal Browser'}{' '}
                    · SW: {downloadEnv.hasActiveServiceWorker ? 'Active' : 'Off'}
                  </span>
                  {lastDownloadAttempt && (
                    <span className="font-tabular text-emerald-800 font-semibold">
                      Last PDF: {Math.max(1, Math.round(lastDownloadAttempt.byteLength / 1024))} KB ·{' '}
                      {lastDownloadAttempt.pageCount}p · %PDF- OK · {lastDownloadAttempt.method}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleDiagnosticTestDownload}
                  className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-slate-400 bg-white px-3 py-1 text-xs font-bold text-slate-900 hover:bg-slate-100 active:scale-[0.98] transition whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  TEST PDF DOWNLOAD
                </button>
              </div>
            )}
          </section>

          {/* Honest Status & Error Feedback Banner with Direct Android/Browser Fallbacks */}
          {statusNotice && (
            <div
              role={statusNotice.type === 'error' ? 'alert' : 'status'}
              className={`fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-3xl flex-col gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium text-white shadow-xl sm:flex-row sm:items-center sm:justify-between ${
                statusNotice.type === 'error'
                  ? 'border-red-300/40 bg-red-700'
                  : 'border-white/15 bg-gradient-to-r from-[#0B2340] to-[#0E5A6D]'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="font-bold">{statusNotice.message}</div>
                {statusNotice.detail && (
                  <div className="mt-0.5 text-[11px] text-white/85 leading-snug">
                    {statusNotice.detail}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {statusNotice.type === 'info' && activeDownloadPdf && (
                  <>
                    <a
                      href={activeDownloadPdf.blobUrl}
                      download={activeDownloadPdf.filename}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 transition whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Direct Save
                    </a>
                    {downloadEnv.supportsFileShare && (
                      <button
                        type="button"
                        onClick={handleSharePdfFallback}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white/15 border border-white/25 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25 transition whitespace-nowrap"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Save / Share File
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setStatusNotice(null)}
                  aria-label="Dismiss notice"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Live Automatic TA Calculation Summary Strip */}
          <section
            aria-label="Automatic TA Calculation Summary"
            className="rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden"
          >
            <div className="grid grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 sm:grid-cols-4">
              <div className="p-4 sm:p-5">
                <div className="text-xs font-medium text-slate-500">Total Days / Nights</div>
                <div className="mt-1 font-tabular text-xl sm:text-2xl font-bold text-[#0F2F56]">
                  {summary.totalDaysFormatted}{' '}
                  <span className="text-xs font-semibold text-slate-500">DAYS</span>
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="text-xs font-medium text-slate-500">Rupees / Paise</div>
                <div className="mt-1 font-tabular text-xl sm:text-2xl font-bold text-slate-900">
                  {summary.totalRupees}
                  <span className="text-sm font-medium text-slate-500">
                    .{String(summary.totalPaise).padStart(2, '0')}
                  </span>
                </div>
              </div>

              <div className="p-4 sm:p-5 bg-teal-50/40">
                <div className="text-xs font-medium text-teal-800">Grand Total</div>
                <div className="mt-1 font-tabular text-xl sm:text-2xl font-bold text-teal-900">
                  ₹{summary.grandTotalFormatted}
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="text-xs font-medium text-slate-500">Two-Page Distribution</div>
                <div className="mt-1 font-tabular text-sm font-bold text-slate-800 pt-1">
                  Page 1: {summary.page1Rows.length} · Page 2: {summary.page2Rows.length}
                </div>
                <div className="text-[11px] text-slate-500">
                  {summary.rows.length} total {summary.rows.length === 1 ? 'entry' : 'entries'}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-3 sm:px-5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <span className="text-xs font-medium text-slate-500">Total Amount in Words</span>
              <span className="text-xs sm:text-sm font-bold tracking-wide text-[#0B2340]">
                {summary.amountInWords}
              </span>
            </div>
          </section>

          {/* Section 1: Employee & Establishment Details */}
          <div ref={employeeSectionRef}>
            <EmployeeDetailsForm employee={employee} onChange={handleEmployeeChange} />
          </div>

          {/* Section 2: Structured Leave Details (C.L., LAP, Special Leave, REST, N.H.) */}
          <LeaveDetailsSection employee={employee} onChange={handleEmployeeChange} />

          {/* Section 3: Dynamic Journey Table */}
          <JourneyTableSection
            summary={summary}
            onAddJourney={handleOpenAddJourney}
            onEditJourney={handleOpenEditJourney}
            onDeleteJourney={handleDeleteJourney}
            onClearAllJourneys={() => setConfirmAction('clear-journeys')}
          />

          {/* Bottom Quick-Action Bar for Mobile & Desktop Convenience */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-slate-600">
                Ready to prepare the official bilingual two-page A4 landscape journal?
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePdfPreview}
                  disabled={isGenerating}
                  className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-800 disabled:opacity-60 transition whitespace-nowrap"
                >
                  {isGenerating ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                  PREVIEW &amp; GENERATE
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isGenerating}
                  className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-60 transition whitespace-nowrap"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  DOWNLOAD PDF
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBlankJournal}
                  disabled={isGenerating}
                  className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl border border-[#15467A]/35 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-[#0B2340] hover:bg-sky-100 disabled:opacity-60 active:scale-[0.98] transition whitespace-nowrap"
                >
                  <FileDown className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  DOWNLOAD BLANK JOURNAL
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('fill-new')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/80 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-950 hover:bg-amber-100 transition whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  FILL NEW
                </button>
              </div>
            </div>
          </section>
        </main>

        {/* Official Website Footer with Permanent Developer Credit & Copyright (Never in PDF) */}
        <footer className="mt-6 border-t border-slate-200 bg-gradient-to-r from-[#0B2340] via-[#123661] to-[#0E5A6D] px-4 py-5 text-center text-white">
          <div className="mx-auto max-w-7xl space-y-1.5">
            <p className="text-xs sm:text-sm font-semibold tracking-wide text-white">
              © 2026 PRATIK MUKHERJEE (SIM/ASN/ER)
            </p>
            <p className="text-xs font-medium text-amber-200">
              Developed by PRATIK MUKHERJEE (SIM/ASN/ER)
            </p>
            <p className="pt-1 text-[11px] text-sky-100/75">
              Indian Railways S&amp;T Office Utility · Temporary in-memory workspace only — no
              employee or journey information is stored.
            </p>
          </div>
        </footer>

        {/* Modals */}
        <JourneyEntryModal
          open={journeyModalOpen}
          editingEntry={editingEntry}
          defaultRate={lastUsedRate}
          onSave={handleSaveJourney}
          onClose={() => {
            setJourneyModalOpen(false);
            setEditingEntry(null);
          }}
        />

        <PdfPreviewModal
          open={previewOpen}
          pdfResult={pdfResult}
          overflowCount={summary.overflowCount}
          onDownload={handleDownloadPdf}
          onPrint={handlePrintJournal}
          onFillNew={() => setConfirmAction('fill-new')}
          onClose={() => setPreviewOpen(false)}
        />

        <ConfirmDialog
          open={Boolean(confirmAction && confirmDialogProps)}
          title={confirmDialogProps?.title ?? ''}
          message={confirmDialogProps?.message ?? ''}
          confirmLabel={confirmDialogProps?.confirmLabel ?? 'Confirm'}
          destructive={confirmDialogProps?.destructive}
          onConfirm={handleConfirmProceed}
          onCancel={() => setConfirmAction(null)}
        />
      </div>

      {/* ==================== NATIVE VECTOR PRINT VIEW (ONLY VISIBLE ON @media print) ==================== */}
      <OfficialJournalPrintView employee={employee} summary={summary} />
    </>
  );
}
