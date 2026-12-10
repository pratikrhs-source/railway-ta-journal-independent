import {jsPDF} from 'jspdf';
import {
  CalculatedJourneyRow,
  EmployeeDetails,
  JournalSummary,
} from '../types/journal';
import {OFFICIAL_FORM_TEXT, TABLE_COL_WIDTHS_PCT} from './officialFormText';
import {
  buildJournalFilename,
  formatDateIndian,
  formatScaleWithLevel,
  getActiveLeaveLines,
  getActiveOptionalMetaLines,
} from './taCalculator';

export type PdfErrorCode =
  | 'PDF_LIBRARY_UNAVAILABLE'
  | 'PDF_GENERATION_FAILED'
  | 'BLOB_CREATION_FAILED'
  | 'INVALID_PDF_FILE'
  | 'DOWNLOAD_INITIATION_FAILED';

export class PdfPipelineError extends Error {
  public readonly code: PdfErrorCode;
  public readonly userMessage: string;

  constructor(code: PdfErrorCode, userMessage: string, technicalDetail?: string) {
    super(technicalDetail ? `${userMessage} (${technicalDetail})` : userMessage);
    this.name = 'PdfPipelineError';
    this.code = code;
    this.userMessage = userMessage;
  }
}

export interface DownloadEnvironmentInfo {
  isAndroid: boolean;
  isStandalonePwa: boolean;
  isInIframe: boolean;
  isAndroidWebView: boolean;
  supportsAnchorDownload: boolean;
  supportsFileShare: boolean;
  hasActiveServiceWorker: boolean;
}

export interface DownloadAttemptResult {
  method: 'anchor-blob' | 'web-share';
  filename: string;
  byteLength: number;
  mimeType: string;
  pageCount: number;
  hasValidPdfSignature: boolean;
  env: DownloadEnvironmentInfo;
}

export interface GeneratedPdfResult {
  blob: Blob;
  blobUrl: string;
  page1DataUrl: string;
  page2DataUrl: string;
  filename: string;
  pageCount: number;
  byteLength: number;
  isBlankForm: boolean;
  hasValidPdfSignature: boolean;
}

// A4 Landscape dimensions in mm
const PAGE_W_MM = 297;
const PAGE_H_MM = 210;

// 200 DPI canvas dimensions: razor-sharp A4 print quality with low Android Chrome RAM footprint
const CANVAS_W = 2338;
const CANVAS_H = 1654;
const PX_PER_MM = CANVAS_W / PAGE_W_MM;

const MARGIN_L = 10;
const MARGIN_R = 10;
const TABLE_X = MARGIN_L;
const TABLE_W = PAGE_W_MM - MARGIN_L - MARGIN_R; // 277 mm

const FONT_STACK = '"Noto Sans", "Noto Sans Devanagari", sans-serif';

let fontsWarmedUp = false;

function mm(v: number): number {
  return v * PX_PER_MM;
}

function pt(points: number): number {
  // 1 pt = 0.352778 mm
  return points * 0.352778 * PX_PER_MM;
}

function setFont(
  ctx: CanvasRenderingContext2D,
  sizePt: number,
  weight: 'normal' | 'bold' = 'normal'
) {
  ctx.font = `${weight === 'bold' ? '700' : '400'} ${pt(sizePt).toFixed(2)}px ${FONT_STACK}`;
}

/**
 * Ensures locally bundled Noto Sans & Noto Sans Devanagari fonts are loaded
 * before drawing to Canvas, with a fast cache + timeout so mobile download gestures never expire.
 */
export async function ensureBilingualFontsLoaded(): Promise<void> {
  if (fontsWarmedUp) return;
  if (typeof document === 'undefined' || !('fonts' in document)) {
    fontsWarmedUp = true;
    return;
  }
  try {
    const loadPromise = Promise.all([
      document.fonts.load('400 16px "Noto Sans"'),
      document.fonts.load('700 16px "Noto Sans"'),
      document.fonts.load('400 16px "Noto Sans Devanagari"'),
      document.fonts.load('700 16px "Noto Sans Devanagari"'),
    ]).then(() => document.fonts.ready);

    // Cap waiting at 450ms so transient user activation for PDF download never times out
    await Promise.race([
      loadPromise,
      new Promise<void>((resolve) => window.setTimeout(resolve, 450)),
    ]);
  } catch {
    // Proceed gracefully with available fonts
  }
  fontsWarmedUp = true;
}

/**
 * Compute x-coordinates and widths (in mm) for all 12 table columns.
 */
function getColumnGeometry(): Array<{x: number; w: number}> {
  const cols: Array<{x: number; w: number}> = [];
  let cursor = TABLE_X;
  for (let i = 0; i < TABLE_COL_WIDTHS_PCT.length; i++) {
    const w = (TABLE_W * TABLE_COL_WIDTHS_PCT[i]) / 100;
    cols.push({x: cursor, w});
    cursor += w;
  }
  return cols;
}

/**
 * Draw text centered horizontally inside a box, shrinking font slightly if needed
 * so text never clips or overflows column boundaries.
 */
function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  xMm: number,
  yMm: number,
  maxWidthMm: number,
  baseSizePt: number,
  weight: 'normal' | 'bold' = 'normal',
  align: CanvasTextAlign = 'center',
  minSizePt = 5.4
) {
  const trimmed = text.trim();
  if (!trimmed) return;

  let size = baseSizePt;
  setFont(ctx, size, weight);
  const maxPx = mm(maxWidthMm);
  while (size > minSizePt && ctx.measureText(trimmed).width > maxPx) {
    size -= 0.3;
    setFont(ctx, size, weight);
  }

  let output = trimmed;
  if (ctx.measureText(output).width > maxPx) {
    while (output.length > 1 && ctx.measureText(`${output}…`).width > maxPx) {
      output = output.slice(0, -1);
    }
    output = `${output}…`;
  }

  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(output, mm(xMm), mm(yMm));
}

/**
 * Wrap text into up to maxLines within maxWidthMm.
 */
function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidthMm: number,
  maxLines: number
): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const words = cleaned.split(' ');
  const maxPx = mm(maxWidthMm);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxPx) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        // Single long word: hard-slice
        let slice = word;
        while (slice.length > 1 && ctx.measureText(slice).width > maxPx) {
          slice = slice.slice(0, -1);
        }
        lines.push(slice);
        current = word.slice(slice.length);
      }
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

/**
 * Draw a sequence of inline segments (label + underlined dynamic value) across a single line
 * with automatic horizontal scale-down if user input is long.
 */
interface HeaderSegment {
  type: 'label' | 'field';
  text: string;
  minWidthMm?: number;
  bold?: boolean;
}

function drawHeaderInlineRow(
  ctx: CanvasRenderingContext2D,
  segments: HeaderSegment[],
  startXMm: number,
  endXMm: number,
  baselineYMm: number,
  baseSizePt: number
) {
  const availPx = mm(endXMm - startXMm);
  let size = baseSizePt;

  const measureSegments = (fontSizePt: number) => {
    const gapPx = mm(1.3);
    let total = 0;
    const widths: number[] = [];
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      setFont(ctx, fontSizePt, seg.bold ? 'bold' : 'normal');
      const textW = ctx.measureText(seg.text).width;
      const minW = seg.type === 'field' ? mm(seg.minWidthMm ?? 14) : 0;
      const w = seg.type === 'field' ? Math.max(textW + mm(2.6), minW) : textW;
      widths.push(w);
      total += w;
      if (i < segments.length - 1) total += gapPx;
    }
    return {total, widths, gapPx};
  };

  let measured = measureSegments(size);
  while (size > 6.2 && measured.total > availPx) {
    size -= 0.25;
    measured = measureSegments(size);
  }

  // Distribute leftover space proportionally among field underlines so the line spans full width like the original printed form
  const fieldIndices = segments
    .map((s, idx) => (s.type === 'field' ? idx : -1))
    .filter((idx) => idx >= 0);

  const extraPx = Math.max(0, availPx - measured.total);
  const perFieldExtra = fieldIndices.length > 0 ? extraPx / fieldIndices.length : 0;

  let cursorPx = mm(startXMm);
  const yPx = mm(baselineYMm);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = mm(0.24);

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const w = measured.widths[i] + (seg.type === 'field' ? perFieldExtra : 0);
    setFont(ctx, size, seg.bold ? 'bold' : 'normal');

    if (seg.type === 'label') {
      ctx.textAlign = 'left';
      ctx.fillText(seg.text, cursorPx, yPx);
    } else {
      // Draw underline slightly below baseline
      ctx.beginPath();
      ctx.moveTo(cursorPx, yPx + mm(0.9));
      ctx.lineTo(cursorPx + w, yPx + mm(0.9));
      ctx.stroke();

      if (seg.text.trim()) {
        ctx.textAlign = 'center';
        const fitted = seg.text.trim();
        ctx.fillText(fitted, cursorPx + w / 2, yPx - mm(0.15), w - mm(1.2));
      }
    }

    cursorPx += w + measured.gapPx;
  }
}

/**
 * Draw the exact 12-column bilingual GA-31 table header (including spanned Station header).
 */
function drawBilingualTableHeader(
  ctx: CanvasRenderingContext2D,
  cols: Array<{x: number; w: number}>,
  topYMm: number,
  headerHeightMm: number
) {
  const bottomYMm = topYMm + headerHeightMm;
  const subSplitYMm = topYMm + headerHeightMm * 0.44;
  const c = OFFICIAL_FORM_TEXT.columns;

  ctx.strokeStyle = '#000000';
  ctx.fillStyle = '#000000';
  ctx.lineWidth = mm(0.32);

  // Top and bottom borders of header
  ctx.beginPath();
  ctx.moveTo(mm(TABLE_X), mm(topYMm));
  ctx.lineTo(mm(TABLE_X + TABLE_W), mm(topYMm));
  ctx.moveTo(mm(TABLE_X), mm(bottomYMm));
  ctx.lineTo(mm(TABLE_X + TABLE_W), mm(bottomYMm));
  ctx.stroke();

  // Horizontal split under "स्टेशन / Station" (spanning col 4 and col 5)
  ctx.lineWidth = mm(0.26);
  ctx.beginPath();
  ctx.moveTo(mm(cols[4].x), mm(subSplitYMm));
  ctx.lineTo(mm(cols[5].x + cols[5].w), mm(subSplitYMm));
  ctx.stroke();

  // Vertical borders inside header (note: line between col 4 and col 5 starts at subSplitYMm)
  for (let i = 0; i <= cols.length; i++) {
    const xMm = i === cols.length ? TABLE_X + TABLE_W : cols[i].x;
    const startY = i === 5 ? subSplitYMm : topYMm;
    ctx.beginPath();
    ctx.moveTo(mm(xMm), mm(startY));
    ctx.lineTo(mm(xMm), mm(bottomYMm));
    ctx.stroke();
  }

  // Helper to draw 2-line or 3-line bilingual header text
  const drawTwoLine = (colIdx: number, hi: string, en: string) => {
    const col = cols[colIdx];
    const cx = col.x + col.w / 2;
    drawFittedText(ctx, hi, cx, topYMm + headerHeightMm * 0.34, col.w - 1.4, 7.2, 'normal');
    drawFittedText(ctx, en, cx, topYMm + headerHeightMm * 0.68, col.w - 1.4, 7.2, 'normal');
  };

  drawTwoLine(0, c.monthDateHi, c.monthDateEn);

  // Col 1: 3 lines (गाड़ी न० / No. of Train/ / Steamer/Plane)
  {
    const col = cols[1];
    const cx = col.x + col.w / 2;
    drawFittedText(ctx, c.trainNoHi, cx, topYMm + headerHeightMm * 0.23, col.w - 1.4, 7.1, 'normal');
    drawFittedText(ctx, c.trainNoEn1, cx, topYMm + headerHeightMm * 0.52, col.w - 1.4, 6.9, 'normal');
    drawFittedText(ctx, c.trainNoEn2, cx, topYMm + headerHeightMm * 0.79, col.w - 1.4, 6.9, 'normal');
  }

  drawTwoLine(2, c.timeLeftHi, c.timeLeftEn);
  drawTwoLine(3, c.timeArrivedHi, c.timeArrivedEn);

  // Col 4 + 5 Spanned Header: स्टेशन / Station
  {
    const spanW = cols[4].w + cols[5].w;
    const spanCx = cols[4].x + spanW / 2;
    drawFittedText(
      ctx,
      c.stationTop,
      spanCx,
      topYMm + (subSplitYMm - topYMm) * 0.52,
      spanW - 1.4,
      7.2,
      'normal'
    );

    const subH = bottomYMm - subSplitYMm;
    drawFittedText(ctx, c.fromHi, cols[4].x + cols[4].w / 2, subSplitYMm + subH * 0.32, cols[4].w - 1.2, 7.0);
    drawFittedText(ctx, c.fromEn, cols[4].x + cols[4].w / 2, subSplitYMm + subH * 0.72, cols[4].w - 1.2, 7.0);
    drawFittedText(ctx, c.toHi, cols[5].x + cols[5].w / 2, subSplitYMm + subH * 0.32, cols[5].w - 1.2, 7.0);
    drawFittedText(ctx, c.toEn, cols[5].x + cols[5].w / 2, subSplitYMm + subH * 0.72, cols[5].w - 1.2, 7.0);
  }

  drawTwoLine(6, c.kmsHi, c.kmsEn);
  drawTwoLine(7, c.daysHi, c.daysEn);
  drawTwoLine(8, c.objectHi, c.objectEn);
  drawTwoLine(9, c.rateHi, c.rateEn);
  drawTwoLine(10, c.rsHi, c.rsEn);
  drawTwoLine(11, c.pHi, c.pEn);
}

/**
 * Draw the ruled table grid lines for N body rows.
 */
function drawTableBodyGrid(
  ctx: CanvasRenderingContext2D,
  cols: Array<{x: number; w: number}>,
  bodyTopYMm: number,
  rowHeightMm: number,
  rowCount: number
) {
  const bodyBottomYMm = bodyTopYMm + rowHeightMm * rowCount;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = mm(0.24);

  // Horizontal row dividers
  for (let r = 1; r <= rowCount; r++) {
    const y = bodyTopYMm + r * rowHeightMm;
    ctx.beginPath();
    ctx.moveTo(mm(TABLE_X), mm(y));
    ctx.lineTo(mm(TABLE_X + TABLE_W), mm(y));
    ctx.stroke();
  }

  // Vertical column dividers
  for (let i = 0; i <= cols.length; i++) {
    const xMm = i === cols.length ? TABLE_X + TABLE_W : cols[i].x;
    ctx.beginPath();
    ctx.moveTo(mm(xMm), mm(bodyTopYMm));
    ctx.lineTo(mm(xMm), mm(bodyBottomYMm));
    ctx.stroke();
  }
}

/**
 * Populate a single journey row inside the ruled grid.
 */
function drawJourneyRowContent(
  ctx: CanvasRenderingContext2D,
  cols: Array<{x: number; w: number}>,
  row: CalculatedJourneyRow,
  rowTopYMm: number,
  rowHeightMm: number
) {
  const cy = rowTopYMm + rowHeightMm / 2;
  const topLegY = rowTopYMm + rowHeightMm * 0.30;
  const botLegY = rowTopYMm + rowHeightMm * 0.72;
  const hasRet =
    row.hasReturnLeg &&
    Boolean(
      row.returnTrainNo.trim() ||
        row.returnTimeLeft.trim() ||
        row.returnTimeArrived.trim() ||
        row.returnStationFrom.trim() ||
        row.returnStationTo.trim()
    );

  ctx.fillStyle = '#000000';

  // Col 0: Month & Date
  drawFittedText(
    ctx,
    formatDateIndian(row.date),
    cols[0].x + cols[0].w / 2,
    cy,
    cols[0].w - 1.6,
    7.6,
    'normal'
  );

  // Col 1..5: Outward leg (and Return leg if present)
  const legFont = hasRet ? 6.6 : 7.5;
  const drawLeg = (
    yPos: number,
    train: string,
    left: string,
    arrived: string,
    from: string,
    to: string
  ) => {
    drawFittedText(ctx, train, cols[1].x + cols[1].w / 2, yPos, cols[1].w - 1.6, legFont);
    drawFittedText(ctx, left, cols[2].x + cols[2].w / 2, yPos, cols[2].w - 1.4, legFont);
    drawFittedText(ctx, arrived, cols[3].x + cols[3].w / 2, yPos, cols[3].w - 1.4, legFont);
    drawFittedText(ctx, from, cols[4].x + cols[4].w / 2, yPos, cols[4].w - 1.2, legFont);
    drawFittedText(ctx, to, cols[5].x + cols[5].w / 2, yPos, cols[5].w - 1.2, legFont);
  };

  if (hasRet) {
    drawLeg(topLegY, row.trainNo, row.timeLeft, row.timeArrived, row.stationFrom, row.stationTo);
    drawLeg(
      botLegY,
      row.returnTrainNo || row.trainNo,
      row.returnTimeLeft,
      row.returnTimeArrived,
      row.returnStationFrom,
      row.returnStationTo
    );
  } else {
    drawLeg(cy, row.trainNo, row.timeLeft, row.timeArrived, row.stationFrom, row.stationTo);
  }

  // Col 6: Distance in Kms
  drawFittedText(ctx, row.distanceKm, cols[6].x + cols[6].w / 2, cy, cols[6].w - 1.4, 7.2);

  // Col 7: Days / Nights
  const daysText = row.daysFormatted ? `${row.daysFormatted} DAY` : '';
  drawFittedText(ctx, daysText, cols[7].x + cols[7].w / 2, cy, cols[7].w - 1.6, 7.5);

  // Col 8: Object of Journey (supports clean 2-line wrap)
  {
    const col = cols[8];
    setFont(ctx, 7.0, 'normal');
    const lines = wrapTextLines(ctx, row.objectOfJourney, col.w - 2.4, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (lines.length === 1) {
      drawFittedText(ctx, lines[0], col.x + 1.4, cy, col.w - 2.6, 7.2, 'normal', 'left', 5.6);
    } else if (lines.length >= 2) {
      drawFittedText(
        ctx,
        lines[0],
        col.x + 1.4,
        rowTopYMm + rowHeightMm * 0.31,
        col.w - 2.6,
        6.7,
        'normal',
        'left',
        5.4
      );
      drawFittedText(
        ctx,
        lines[1],
        col.x + 1.4,
        rowTopYMm + rowHeightMm * 0.71,
        col.w - 2.6,
        6.7,
        'normal',
        'left',
        5.4
      );
    }
  }

  // Col 9: Rate
  drawFittedText(ctx, row.rateDisplay, cols[9].x + cols[9].w / 2, cy, cols[9].w - 1.6, 7.7);

  // Col 10: Rs.
  drawFittedText(ctx, row.rupeesDisplay, cols[10].x + cols[10].w / 2, cy, cols[10].w - 1.6, 7.8);

  // Col 11: P.
  drawFittedText(ctx, row.paiseDisplay, cols[11].x + cols[11].w / 2, cy, cols[11].w - 1.6, 7.6);
}

/**
 * Draw a Total / C/F row cleanly in the grid.
 */
function drawTotalRowContent(
  ctx: CanvasRenderingContext2D,
  cols: Array<{x: number; w: number}>,
  label: string,
  daysFormatted: string,
  rupees: number,
  paise: number,
  rowTopYMm: number,
  rowHeightMm: number
) {
  const cy = rowTopYMm + rowHeightMm / 2;
  ctx.fillStyle = '#000000';

  drawFittedText(ctx, label, cols[6].x + cols[6].w / 2, cy, cols[6].w - 1.0, 7.2, 'bold');
  drawFittedText(
    ctx,
    `${daysFormatted} DAYS`,
    cols[7].x + cols[7].w / 2,
    cy,
    cols[7].w - 1.4,
    7.6,
    'bold'
  );
  drawFittedText(ctx, label, cols[9].x + cols[9].w / 2, cy, cols[9].w - 1.2, 7.4, 'bold');
  drawFittedText(ctx, String(rupees), cols[10].x + cols[10].w / 2, cy, cols[10].w - 1.4, 8.0, 'bold');
  drawFittedText(
    ctx,
    `${String(paise).padStart(2, '0')}/-`,
    cols[11].x + cols[11].w / 2,
    cy,
    cols[11].w - 1.4,
    7.8,
    'bold'
  );
}

/**
 * Render PAGE 1 (Original Front Page — Form GA-31) onto an A4 Landscape Canvas.
 */
function renderPage1Canvas(employee: EmployeeDetails, summary: JournalSummary): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  // Pure white paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';

  const metaLines = getActiveOptionalMetaLines(employee);
  const leaveLines = getActiveLeaveLines(employee);
  const hasAnyEmployeeInput = Object.values(employee).some((v) => v.trim().length > 0);

  // Intelligent layout placement for Top-Right form codes + optional metadata + structured Leave Details:
  // If combined lines fit comfortably in the top-right (<= 5 lines below form codes), stack neatly on Top-Right.
  // Otherwise place structured Leave Details cleanly on Top-Left (open space left of centered title) so nothing ever collides.
  const placeLeaveOnLeft =
    leaveLines.length > 0 && metaLines.length + leaveLines.length + 1 > 5;

  // 1A. Top-Right Official Form Code + conditional P.F. / P&T / Ref (+ Leave if compact)
  {
    const rightEdge = PAGE_W_MM - MARGIN_R;
    drawFittedText(ctx, OFFICIAL_FORM_TEXT.formCodeLine1, rightEdge, 9.6, 65, 6.8, 'normal', 'right');
    drawFittedText(ctx, OFFICIAL_FORM_TEXT.formCodeLine2, rightEdge, 12.6, 65, 6.8, 'normal', 'right');

    const rightStack: Array<{text: string; bold: boolean}> = metaLines.map((m) => ({
      text: `${m.label} : ${m.value}`,
      bold: true,
    }));

    if (!placeLeaveOnLeft && leaveLines.length > 0) {
      rightStack.push({text: 'अवकाश विवरण / Leave Details:', bold: true});
      leaveLines.forEach((lv) => {
        rightStack.push({text: `${lv.label} : ${lv.value}`, bold: false});
      });
    }

    const lineStep = rightStack.length >= 5 ? 2.85 : 3.15;
    const startY = 15.8;
    rightStack.forEach((item, idx) => {
      drawFittedText(
        ctx,
        item.text,
        rightEdge,
        startY + idx * lineStep,
        82,
        rightStack.length >= 5 ? 6.5 : 6.9,
        item.bold ? 'bold' : 'normal',
        'right',
        5.3
      );
    });
  }

  // 1B. Top-Left Structured Leave Details block (when Top-Right also holds multiple metadata lines)
  if (placeLeaveOnLeft && leaveLines.length > 0) {
    const leftX = MARGIN_L;
    const labelColW = 24;
    const lineStep = leaveLines.length >= 5 ? 2.85 : 3.15;
    let curY = 10.0;

    drawFittedText(
      ctx,
      'अवकाश विवरण / Leave Details:',
      leftX,
      curY,
      78,
      6.7,
      'bold',
      'left',
      5.4
    );
    curY += lineStep;

    leaveLines.forEach((lv) => {
      drawFittedText(ctx, lv.label, leftX, curY, labelColW - 1.2, 6.6, 'bold', 'left', 5.2);
      drawFittedText(ctx, ':', leftX + labelColW, curY, 2.5, 6.6, 'bold', 'left', 5.4);
      drawFittedText(
        ctx,
        lv.value,
        leftX + labelColW + 2.2,
        curY,
        80 - labelColW - 2.2,
        6.6,
        'normal',
        'left',
        5.2
      );
      curY += lineStep;
    });
  }

  // 2. Top-Center Railway Heading & Journal Title
  const railwayHeading = employee.railway.trim() || OFFICIAL_FORM_TEXT.defaultRailwayHeader;
  drawFittedText(ctx, railwayHeading, PAGE_W_MM / 2, 15.4, 118, 10.0, 'bold', 'center', 7.4);
  drawFittedText(
    ctx,
    OFFICIAL_FORM_TEXT.journalTitle,
    PAGE_W_MM / 2,
    22.6,
    126,
    10.8,
    'bold',
    'center',
    8.0
  );

  // 3. Employee & Establishment Header Lines (Smart conditional handling of optional empty fields)
  // Line 1: Mandatory GA-31 opening line
  drawHeaderInlineRow(
    ctx,
    [
      {type: 'field', text: employee.branch.trim(), minWidthMm: 24, bold: true},
      {type: 'label', text: OFFICIAL_FORM_TEXT.branchLabel},
      {type: 'label', text: OFFICIAL_FORM_TEXT.divisionHqLabel},
      {type: 'field', text: employee.divisionHeadquarters.trim(), minWidthMm: 52, bold: true},
      {type: 'label', text: OFFICIAL_FORM_TEXT.journalDutiesLabel},
    ],
    TABLE_X,
    TABLE_X + TABLE_W,
    33.4,
    8.2
  );

  // Line 2: Core GA-31 claimant & period line; hide empty optional Designation/Pay when user entered partial info
  const line2Segments: HeaderSegment[] = [
    {type: 'label', text: OFFICIAL_FORM_TEXT.performedByPrefix},
    {type: 'field', text: employee.performedBy.trim(), minWidthMm: 44, bold: true},
    {type: 'label', text: OFFICIAL_FORM_TEXT.allowanceForLabel},
    {type: 'field', text: employee.claimMonth.trim(), minWidthMm: 22, bold: true},
    {type: 'label', text: '/'},
    {type: 'field', text: employee.claimYear.trim(), minWidthMm: 14, bold: true},
    {type: 'label', text: OFFICIAL_FORM_TEXT.isClaimedLabel},
  ];
  if (!hasAnyEmployeeInput || employee.designation.trim()) {
    line2Segments.push(
      {type: 'field', text: employee.designation.trim(), minWidthMm: 22, bold: true},
      {type: 'label', text: OFFICIAL_FORM_TEXT.designationLabel}
    );
  }
  if (!hasAnyEmployeeInput || employee.pay.trim()) {
    line2Segments.push(
      {type: 'field', text: employee.pay.trim(), minWidthMm: 20, bold: true},
      {type: 'label', text: OFFICIAL_FORM_TEXT.payLabel}
    );
  }

  drawHeaderInlineRow(ctx, line2Segments, TABLE_X, TABLE_X + TABLE_W, 39.4, 8.1);

  // Line 3: Scale of Pay (+ optional 7th CPC Level), Date of Appointment, Rule by which governed
  const scaleWithLevel = formatScaleWithLevel(employee.scaleOfPay, employee.payLevel);
  const line3Segments: HeaderSegment[] = [];
  if (!hasAnyEmployeeInput || scaleWithLevel) {
    line3Segments.push(
      {
        type: 'field',
        text: scaleWithLevel,
        minWidthMm: scaleWithLevel.length > 18 ? 48 : 38,
        bold: true,
      },
      {type: 'label', text: OFFICIAL_FORM_TEXT.scaleOfPayLabel}
    );
  }
  if (!hasAnyEmployeeInput || employee.dateOfAppointment.trim()) {
    line3Segments.push(
      {
        type: 'field',
        text: formatDateIndian(employee.dateOfAppointment),
        minWidthMm: 28,
        bold: true,
      },
      {type: 'label', text: OFFICIAL_FORM_TEXT.dateOfAppointmentLabel}
    );
  }
  if (!hasAnyEmployeeInput || employee.ruleByWhichGoverned.trim()) {
    line3Segments.push(
      {type: 'field', text: employee.ruleByWhichGoverned.trim(), minWidthMm: 22, bold: true},
      {type: 'label', text: OFFICIAL_FORM_TEXT.ruleGovernedLabel}
    );
  }

  const hasLine3 = line3Segments.length > 0;
  if (hasLine3) {
    drawHeaderInlineRow(ctx, line3Segments, TABLE_X, TABLE_X + TABLE_W, 45.4, 8.2);
  }

  // 4. 12-Column Bilingual Journey Table (15 ruled rows — intelligently adjusts top spacing if Line 3 is omitted)
  const cols = getColumnGeometry();
  const tableTopY = hasLine3 ? 48.2 : 43.0;
  const headerH = 16.0;
  const bodyTopY = tableTopY + headerH;
  const totalRowsP1 = 15;
  const rowH = hasLine3 ? 8.8 : 9.13; // Keeps bottom cleanly at ~196mm above P.T.O.

  drawBilingualTableHeader(ctx, cols, tableTopY, headerH);
  drawTableBodyGrid(ctx, cols, bodyTopY, rowH, totalRowsP1);

  // Populate Page 1 journey rows
  summary.page1Rows.forEach((row, idx) => {
    drawJourneyRowContent(ctx, cols, row, bodyTopY + idx * rowH, rowH);
  });

  // Page 1 Total / C/F Row
  if (summary.page1Rows.length > 0) {
    const totalRowIndex =
      summary.page1Rows.length <= 13 ? summary.page1Rows.length + 1 : 14;
    const label = summary.hasContinuationEntries ? 'C/F =' : 'TOTAL =';
    drawTotalRowContent(
      ctx,
      cols,
      label,
      summary.page1SubtotalDaysFormatted,
      summary.page1SubtotalRupees,
      summary.page1SubtotalP,
      bodyTopY + totalRowIndex * rowH,
      rowH
    );
  }

  // 5. Bottom-Right P.T.O.
  drawFittedText(
    ctx,
    OFFICIAL_FORM_TEXT.ptoLabel,
    TABLE_X + TABLE_W - 6,
    202.5,
    24,
    8.5,
    'bold',
    'right'
  );

  return canvas;
}

/**
 * Draw justified/wrapped bilingual paragraph with optional underlined inline employee name.
 */
function drawDeclarationParagraph1(
  ctx: CanvasRenderingContext2D,
  employeeName: string,
  xMm: number,
  startYMm: number,
  maxWidthMm: number
): number {
  const d = OFFICIAL_FORM_TEXT.declaration;
  const trimmedName = employeeName.trim();

  const fontSizePt = 7.25;
  const lineH = 3.9;
  setFont(ctx, fontSizePt, 'normal');

  // Split words while keeping employee name underlined via rich token rendering.
  // When blank, reserve a clean 42mm empty underlined space (no double-underscore glyphs).
  const tokens: Array<{text: string; bold?: boolean; underline?: boolean; blankWidthMm?: number}> = [
    ...d.p1HiPrefix.split(' ').map((w) => ({text: w})),
    {
      text: trimmedName,
      bold: Boolean(trimmedName),
      underline: true,
      blankWidthMm: 42,
    },
    ...d.p1HiSuffix.split(' ').map((w) => ({text: w})),
    ...d.p1EnPrefix.split(' ').map((w) => ({text: w})),
    {
      text: trimmedName,
      bold: Boolean(trimmedName),
      underline: true,
      blankWidthMm: 42,
    },
    ...d.p1EnSuffix.split(' ').map((w) => ({text: w})),
  ];

  const maxPx = mm(maxWidthMm);
  const firstIndentPx = mm(8);
  let cursorX = mm(xMm) + firstIndentPx;
  let cursorY = mm(startYMm);
  const spacePx = ctx.measureText(' ').width;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = mm(0.2);

  for (const tok of tokens) {
    setFont(ctx, fontSizePt, tok.bold ? 'bold' : 'normal');
    const padPx = tok.underline ? mm(2.2) : 0;
    const textW = tok.text ? ctx.measureText(tok.text).width : 0;
    const minBlankPx = tok.underline && !tok.text ? mm(tok.blankWidthMm ?? 42) : 0;
    const wordW = tok.underline && !tok.text ? minBlankPx : textW + padPx * 2;

    if (cursorX + wordW > mm(xMm) + maxPx) {
      cursorX = mm(xMm);
      cursorY += mm(lineH);
    }

    if (tok.underline) {
      const startU = cursorX;
      const endU = cursorX + wordW;
      if (tok.text) {
        ctx.fillText(tok.text, startU + padPx, cursorY);
      }
      ctx.beginPath();
      ctx.moveTo(startU, cursorY + mm(0.75));
      ctx.lineTo(endU, cursorY + mm(0.75));
      ctx.stroke();
    } else {
      ctx.fillText(tok.text, cursorX, cursorY);
    }

    cursorX += wordW + spacePx;
  }

  return cursorY / PX_PER_MM + lineH;
}

/**
 * Draw a plain wrapped paragraph at xMm, startYMm and return next Y in mm.
 */
function drawWrappedParagraph(
  ctx: CanvasRenderingContext2D,
  text: string,
  xMm: number,
  startYMm: number,
  maxWidthMm: number,
  sizePt: number,
  lineHeightMm: number,
  firstLineIndentMm = 0
): number {
  setFont(ctx, sizePt, 'normal');
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const words = text.split(' ');
  let line = '';
  let y = startYMm;
  let isFirst = true;

  for (const word of words) {
    const indent = isFirst ? firstLineIndentMm : 0;
    const availPx = mm(maxWidthMm - indent);
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= availPx) {
      line = candidate;
    } else {
      if (line) {
        ctx.fillText(line, mm(xMm + indent), mm(y));
        y += lineHeightMm;
        isFirst = false;
      }
      line = word;
    }
  }
  if (line) {
    const indent = isFirst ? firstLineIndentMm : 0;
    ctx.fillText(line, mm(xMm + indent), mm(y));
    y += lineHeightMm;
  }
  return y;
}

/**
 * Render PAGE 2 (Original Continuation / Back Page — Form GA-31) onto an A4 Landscape Canvas.
 */
function renderPage2Canvas(employee: EmployeeDetails, summary: JournalSummary): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  // Pure white paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';

  const cols = getColumnGeometry();
  const tableTopY = 11.5;
  const headerH = 15.0;
  const bodyTopY = tableTopY + headerH; // 26.5 mm
  const totalRowsP2 = 15;
  const rowH = 7.9; // 15 * 7.9 = 118.5 mm -> ends cleanly at 145.0 mm

  drawBilingualTableHeader(ctx, cols, tableTopY, headerH);
  drawTableBodyGrid(ctx, cols, bodyTopY, rowH, totalRowsP2);

  // Row 0 on Page 2: B/F (Brought Forward from Page 1) if Page 1 has entries
  if (summary.page1Rows.length > 0) {
    const cy = bodyTopY + rowH / 2;
    drawFittedText(ctx, 'B/F', cols[3].x + cols[3].w / 2, cy, cols[3].w - 1.4, 7.6, 'bold');
    drawFittedText(
      ctx,
      `${summary.page1SubtotalDaysFormatted} DAYS`,
      cols[7].x + cols[7].w / 2,
      cy,
      cols[7].w - 1.4,
      7.4,
      'normal'
    );
    if (summary.commonRateDisplay) {
      drawFittedText(
        ctx,
        summary.commonRateDisplay,
        cols[9].x + cols[9].w / 2,
        cy,
        cols[9].w - 1.4,
        7.5,
        'normal'
      );
    }
    drawFittedText(
      ctx,
      String(summary.page1SubtotalRupees),
      cols[10].x + cols[10].w / 2,
      cy,
      cols[10].w - 1.4,
      7.6,
      'normal'
    );
    drawFittedText(
      ctx,
      `${String(summary.page1SubtotalP).padStart(2, '0')}/-`,
      cols[11].x + cols[11].w / 2,
      cy,
      cols[11].w - 1.4,
      7.5,
      'normal'
    );
  }

  // Rows 1 .. 12: Continuation Journey entries (up to 12 entries)
  summary.page2Rows.forEach((row, idx) => {
    const rowIdx = idx + 1; // Row 0 is B/F
    drawJourneyRowContent(ctx, cols, row, bodyTopY + rowIdx * rowH, rowH);
  });

  // Grand Total row + Amount in Words row on Page 2
  if (summary.rows.length > 0) {
    // If no continuation rows, place Grand Total nicely at Row 4 (leaving 3 clean rows after B/F like Reference Image 2);
    // Otherwise place immediately after the last continuation row (max index 13, leaving Row 14 for words)
    const grandTotalRowIdx =
      summary.page2Rows.length === 0 ? 4 : Math.min(summary.page2Rows.length + 1, 13);

    drawTotalRowContent(
      ctx,
      cols,
      'TOTAL =',
      summary.totalDaysFormatted,
      summary.totalRupees,
      summary.totalPaise,
      bodyTopY + grandTotalRowIdx * rowH,
      rowH
    );

    // Amount in words right beneath the Grand Total row (spanning cols 8..11 area cleanly)
    const wordsRowIdx = Math.min(grandTotalRowIdx + 1, 14);
    const wordsRowTop = bodyTopY + wordsRowIdx * rowH;
    const wordsBoxX = cols[8].x;
    const wordsBoxW = TABLE_X + TABLE_W - wordsBoxX;

    // White subtle mask over vertical grid dividers inside the words cell so words read cleanly like the official form
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(
      mm(wordsBoxX + 0.35),
      mm(wordsRowTop + 0.35),
      mm(wordsBoxW - 0.7),
      mm(rowH - 0.7)
    );
    ctx.fillStyle = '#000000';
    drawFittedText(
      ctx,
      `(${summary.amountInWords})`,
      wordsBoxX + wordsBoxW / 2,
      wordsRowTop + rowH / 2,
      wordsBoxW - 2.4,
      7.4,
      'bold',
      'center',
      5.5
    );
  }

  // 2. Declaration Paragraphs (Verbatim Bilingual Hindi + English from Reference Image 2)
  let nextY = drawDeclarationParagraph1(ctx, employee.performedBy, TABLE_X, 150.2, TABLE_W);
  nextY += 0.6;
  nextY = drawWrappedParagraph(
    ctx,
    OFFICIAL_FORM_TEXT.declaration.p2Hi,
    TABLE_X,
    nextY,
    TABLE_W,
    7.25,
    3.8,
    8
  );
  nextY = drawWrappedParagraph(
    ctx,
    OFFICIAL_FORM_TEXT.declaration.p2En,
    TABLE_X,
    nextY,
    TABLE_W,
    7.15,
    3.7,
    8
  );

  // 3. Official Signature Section (Generous space above 4 signature labels)
  const sigY = Math.max(nextY + 7.2, 181.5);
  const sigLabels = OFFICIAL_FORM_TEXT.signatures;
  const sigColPositions = [
    {x: TABLE_X, align: 'left' as CanvasTextAlign, maxW: 54},
    {x: TABLE_X + 64, align: 'left' as CanvasTextAlign, maxW: 62},
    {x: TABLE_X + 132, align: 'left' as CanvasTextAlign, maxW: 56},
    {x: TABLE_X + TABLE_W, align: 'right' as CanvasTextAlign, maxW: 90},
  ];

  sigLabels.forEach((label, idx) => {
    const pos = sigColPositions[idx];
    drawFittedText(ctx, label, pos.x, sigY, pos.maxW, 7.6, 'bold', pos.align, 6.2);
  });

  // 4. Official Bilingual Notes (Note-1 & Note-2, verbatim from Reference Image 2)
  let noteY = sigY + 5.2;
  noteY = drawWrappedParagraph(
    ctx,
    OFFICIAL_FORM_TEXT.notes.note1Hi,
    TABLE_X + 4,
    noteY,
    TABLE_W - 4,
    6.95,
    3.5
  );
  noteY = drawWrappedParagraph(
    ctx,
    OFFICIAL_FORM_TEXT.notes.note1En,
    TABLE_X + 4,
    noteY,
    TABLE_W - 4,
    6.85,
    3.45
  );
  noteY = drawWrappedParagraph(
    ctx,
    OFFICIAL_FORM_TEXT.notes.note2Hi,
    TABLE_X + 4,
    noteY,
    TABLE_W - 4,
    6.95,
    3.5
  );
  drawWrappedParagraph(
    ctx,
    OFFICIAL_FORM_TEXT.notes.note2En,
    TABLE_X + 4,
    noteY,
    TABLE_W - 4,
    6.85,
    3.45
  );

  return canvas;
}

/**
 * Add an invisible searchable/selectable text layer to the jsPDF document
 * so PDF viewers can select and copy key text alongside the flawless 260-DPI HarfBuzz Devanagari artwork.
 */
function addInvisibleSelectableTextLayer(
  doc: jsPDF,
  pageNum: 1 | 2,
  employee: EmployeeDetails,
  summary: JournalSummary
) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  const put = (text: string, xMm: number, yMm: number) => {
    if (!text.trim()) return;
    // Strip non-Latin characters for built-in helvetica invisible text to avoid PDF encoding garbage
    const ascii = text.replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!ascii) return;
    doc.text(ascii, xMm, yMm, {renderingMode: 'invisible'});
  };

  if (pageNum === 1) {
    put('TRAVELLING ALLOWANCE JOURNAL GA-31 SRC/G-1677', 95, 23);

    const line1Parts: string[] = [];
    if (employee.branch.trim()) line1Parts.push(`Branch: ${employee.branch.trim()}`);
    if (employee.divisionHeadquarters.trim()) {
      line1Parts.push(`Division Headquarters: ${employee.divisionHeadquarters.trim()}`);
    }
    if (line1Parts.length > 0) put(line1Parts.join(' '), 12, 33);

    const line2Parts: string[] = [];
    if (employee.performedBy.trim()) line2Parts.push(`Performed by Sri ${employee.performedBy.trim()}`);
    if (employee.claimMonth.trim() || employee.claimYear.trim()) {
      line2Parts.push(`Allowance for ${employee.claimMonth.trim()} ${employee.claimYear.trim()}`.trim());
    }
    if (employee.designation.trim()) line2Parts.push(`Designation: ${employee.designation.trim()}`);
    if (employee.pay.trim()) line2Parts.push(`Pay: ${employee.pay.trim()}`);
    if (line2Parts.length > 0) put(line2Parts.join(' '), 12, 39);

    const line3Parts: string[] = [];
    const scaleWithLevel = formatScaleWithLevel(employee.scaleOfPay, employee.payLevel);
    if (scaleWithLevel) line3Parts.push(`Scale of Pay: ${scaleWithLevel}`);
    if (employee.dateOfAppointment.trim()) {
      line3Parts.push(`Date of appointment: ${formatDateIndian(employee.dateOfAppointment)}`);
    }
    if (employee.ruleByWhichGoverned.trim()) {
      line3Parts.push(`Rule: ${employee.ruleByWhichGoverned.trim()}`);
    }
    getActiveOptionalMetaLines(employee).forEach((m) => line3Parts.push(`${m.label}: ${m.value}`));
    getActiveLeaveLines(employee).forEach((lv) => line3Parts.push(`${lv.label}: ${lv.value}`));
    if (line3Parts.length > 0) put(line3Parts.join(' '), 12, 45);

    summary.page1Rows.forEach((r, i) => {
      const y = 68 + i * 8.8;
      put(
        `${formatDateIndian(r.date)} ${r.trainNo} ${r.timeLeft}-${r.timeArrived} ${r.stationFrom} to ${r.stationTo} ${r.distanceKm} ${r.daysFormatted} DAY ${r.objectOfJourney} Rate ${r.rateDisplay} Rs ${r.rupeesDisplay}.${r.paiseDisplay}`,
        12,
        y
      );
    });

    if (summary.page1Rows.length > 0) {
      put(
        `Page 1 Total: ${summary.page1SubtotalDaysFormatted} DAYS Rs ${summary.page1SubtotalRupees}.${String(summary.page1SubtotalP).padStart(2, '0')}`,
        120,
        192
      );
    }
  } else {
    summary.page2Rows.forEach((r, i) => {
      const y = 39 + i * 7.9;
      put(
        `${formatDateIndian(r.date)} ${r.trainNo} ${r.timeLeft}-${r.timeArrived} ${r.stationFrom} to ${r.stationTo} ${r.distanceKm} ${r.daysFormatted} DAY ${r.objectOfJourney} Rate ${r.rateDisplay} Rs ${r.rupeesDisplay}.${r.paiseDisplay}`,
        12,
        y
      );
    });

    if (summary.rows.length > 0) {
      put(
        `GRAND TOTAL: ${summary.totalDaysFormatted} DAYS Rs ${summary.totalRupees}.${String(summary.totalPaise).padStart(2, '0')} (${summary.amountInWords})`,
        110,
        138
      );
    }
    put(
      `I hereby certify that the abovementioned ${employee.performedBy} was absent on duty from his headquarters station during the period charged for in the bill on railway business.`,
      12,
      158
    );
    put(
      'Countersigned | Controlling Officer | Head of Office | Signature of Officer claiming T.A.',
      12,
      184
    );
  }
}

/**
 * Returns true once locally bundled bilingual fonts have completed initial warmup.
 */
export function areBilingualFontsReady(): boolean {
  return fontsWarmedUp;
}

/**
 * Detects runtime download capabilities across Desktop Chrome, Android Chrome,
 * Installed Android PWA (standalone), Android WebViews, and embedded iframes.
 */
export function detectDownloadEnvironment(): DownloadEnvironmentInfo {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isAndroid = /Android/i.test(ua);
  const isAndroidWebView = isAndroid && (/; wv\)/i.test(ua) || /Version\/\d+\.\d+/i.test(ua));

  let isStandalonePwa = false;
  if (typeof window !== 'undefined') {
    try {
      isStandalonePwa =
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(display-mode: standalone)').matches) ||
        Boolean((navigator as Navigator & {standalone?: boolean}).standalone);
    } catch {
      isStandalonePwa = false;
    }
  }

  let isInIframe = false;
  if (typeof window !== 'undefined') {
    try {
      isInIframe = window.self !== window.top;
    } catch {
      isInIframe = true;
    }
  }

  let supportsAnchorDownload = false;
  if (typeof document !== 'undefined') {
    try {
      supportsAnchorDownload = typeof document.createElement('a').download === 'string';
    } catch {
      supportsAnchorDownload = false;
    }
  }

  let supportsFileShare = false;
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    typeof File !== 'undefined'
  ) {
    try {
      const probe = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], 'probe.pdf', {
        type: 'application/pdf',
      });
      supportsFileShare = navigator.canShare({files: [probe]});
    } catch {
      supportsFileShare = false;
    }
  }

  const hasActiveServiceWorker =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(navigator.serviceWorker?.controller);

  return {
    isAndroid,
    isStandalonePwa,
    isInIframe,
    isAndroidWebView,
    supportsAnchorDownload,
    supportsFileShare,
    hasActiveServiceWorker,
  };
}

/**
 * Validates that the generated PDF binary buffer and Blob represent a genuine,
 * uncorrupted PDF document with MIME type application/pdf and expected page count.
 */
export function validatePdfPayload(
  bytes: Uint8Array,
  blob: Blob,
  pageCount: number,
  filename: string,
  expectedPages = 2
): void {
  if (!blob || !(blob instanceof Blob)) {
    throw new PdfPipelineError('BLOB_CREATION_FAILED', 'PDF Blob creation failed.');
  }
  if (blob.type !== 'application/pdf') {
    throw new PdfPipelineError(
      'BLOB_CREATION_FAILED',
      'PDF Blob creation failed.',
      `Unexpected MIME type: ${blob.type || 'empty'}`
    );
  }
  if (blob.size <= 0 || bytes.byteLength <= 0 || blob.size !== bytes.byteLength) {
    throw new PdfPipelineError(
      'INVALID_PDF_FILE',
      'Invalid PDF file.',
      `Empty or mismatched byte length: blob=${blob.size}, bytes=${bytes.byteLength}`
    );
  }
  if (pageCount !== expectedPages) {
    throw new PdfPipelineError(
      'INVALID_PDF_FILE',
      'Invalid PDF file.',
      `Expected ${expectedPages} page(s), got ${pageCount}`
    );
  }

  // Verify %PDF- binary magic header (0x25 0x50 0x44 0x46 0x2D)
  const hasPdfHeader =
    bytes.byteLength >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d;

  if (!hasPdfHeader) {
    throw new PdfPipelineError(
      'INVALID_PDF_FILE',
      'Invalid PDF file.',
      'Missing %PDF- file header signature'
    );
  }

  // Verify %%EOF trailer marker in the trailing 1024 bytes (proves file is not truncated)
  const tailStart = Math.max(0, bytes.byteLength - 1024);
  let tailText = '';
  for (let i = tailStart; i < bytes.byteLength; i++) {
    tailText += String.fromCharCode(bytes[i]);
  }
  if (!tailText.includes('%%EOF')) {
    throw new PdfPipelineError(
      'INVALID_PDF_FILE',
      'Invalid PDF file.',
      'Missing %%EOF trailer marker'
    );
  }

  if (!filename || !filename.toLowerCase().endsWith('.pdf')) {
    throw new PdfPipelineError(
      'INVALID_PDF_FILE',
      'Invalid PDF file.',
      'Filename missing .pdf extension'
    );
  }
}

/**
 * Single authoritative synchronous PDF builder for Preview, Download PDF, and Blank Journal.
 * Calling this synchronously inside a user click handler preserves browser & Android Chrome
 * user-gesture activation so automatic direct file download is never blocked.
 */
export function generateOfficialJournalPdfSync(
  employee: EmployeeDetails,
  summary: JournalSummary
): GeneratedPdfResult {
  if (typeof jsPDF !== 'function') {
    throw new PdfPipelineError(
      'PDF_LIBRARY_UNAVAILABLE',
      'Required PDF library unavailable.'
    );
  }

  let page1DataUrl = '';
  let page2DataUrl = '';

  try {
    const page1Canvas = renderPage1Canvas(employee, summary);
    page1DataUrl = page1Canvas.toDataURL('image/jpeg', 0.95);
    // Release large backing bitmap immediately to keep peak RAM low on mobile Chrome
    page1Canvas.width = 0;
    page1Canvas.height = 0;

    const page2Canvas = renderPage2Canvas(employee, summary);
    page2DataUrl = page2Canvas.toDataURL('image/jpeg', 0.95);
    page2Canvas.width = 0;
    page2Canvas.height = 0;
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Canvas rendering error';
    console.error('[TA-PDF] Canvas render failure:', detail);
    throw new PdfPipelineError('PDF_GENERATION_FAILED', 'PDF generation failed.', detail);
  }

  let doc: jsPDF;
  let arrayBuffer: ArrayBuffer;
  let bytes: Uint8Array;
  let pageCount: number;

  try {
    doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    // Page 1 — Original Front Page (A4 Landscape 297mm × 210mm)
    doc.addImage(page1DataUrl, 'JPEG', 0, 0, PAGE_W_MM, PAGE_H_MM, 'page1', 'FAST');
    addInvisibleSelectableTextLayer(doc, 1, employee, summary);

    // Page 2 — Original Continuation / Back Page (A4 Landscape 297mm × 210mm)
    doc.addPage('a4', 'landscape');
    doc.addImage(page2DataUrl, 'JPEG', 0, 0, PAGE_W_MM, PAGE_H_MM, 'page2', 'FAST');
    addInvisibleSelectableTextLayer(doc, 2, employee, summary);

    pageCount = doc.getNumberOfPages();
    arrayBuffer = doc.output('arraybuffer');
    bytes = new Uint8Array(arrayBuffer);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'jsPDF export error';
    console.error('[TA-PDF] jsPDF build failure:', detail);
    throw new PdfPipelineError('PDF_GENERATION_FAILED', 'PDF generation failed.', detail);
  }

  const isBlankForm =
    summary.rows.length === 0 && Object.values(employee).every((v) => v.trim().length === 0);
  const filename = buildJournalFilename(employee, isBlankForm);

  let blob: Blob;
  try {
    blob = new Blob([arrayBuffer], {type: 'application/pdf'});
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Blob constructor failed';
    console.error('[TA-PDF] Blob creation failure:', detail);
    throw new PdfPipelineError('BLOB_CREATION_FAILED', 'PDF Blob creation failed.', detail);
  }

  validatePdfPayload(bytes, blob, pageCount, filename, 2);

  let blobUrl: string;
  try {
    blobUrl = URL.createObjectURL(blob);
    if (!blobUrl || !blobUrl.startsWith('blob:')) {
      throw new Error('URL.createObjectURL returned invalid URL');
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Object URL creation failed';
    console.error('[TA-PDF] Object URL failure:', detail);
    throw new PdfPipelineError('BLOB_CREATION_FAILED', 'PDF Blob creation failed.', detail);
  }

  console.info('[TA-PDF] PDF generated and validated', {
    pageCount,
    byteLength: blob.size,
    mimeType: blob.type,
    isBlankForm,
  });

  return {
    blob,
    blobUrl,
    page1DataUrl,
    page2DataUrl,
    filename,
    pageCount,
    byteLength: blob.size,
    isBlankForm,
    hasValidPdfSignature: true,
  };
}

/**
 * Developer-only diagnostic PDF generator (tiny 1-page PDF containing "RAILWAY S&T PDF DOWNLOAD TEST").
 * Isolates browser download behavior from full two-page canvas generation.
 */
export function generateDiagnosticTestPdf(): GeneratedPdfResult {
  if (typeof jsPDF !== 'function') {
    throw new PdfPipelineError(
      'PDF_LIBRARY_UNAVAILABLE',
      'Required PDF library unavailable.'
    );
  }

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('RAILWAY S&T PDF DOWNLOAD TEST', 20, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Diagnostic verification PDF generated directly in browser memory.', 20, 55);

  const pageCount = doc.getNumberOfPages();
  const arrayBuffer = doc.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuffer);
  const filename = 'RAILWAY_ST_PDF_DOWNLOAD_TEST.pdf';
  const blob = new Blob([arrayBuffer], {type: 'application/pdf'});

  validatePdfPayload(bytes, blob, pageCount, filename, 1);

  const blobUrl = URL.createObjectURL(blob);
  if (!blobUrl || !blobUrl.startsWith('blob:')) {
    throw new PdfPipelineError('BLOB_CREATION_FAILED', 'PDF Blob creation failed.');
  }

  console.info('[TA-PDF] Diagnostic test PDF generated and validated', {
    pageCount,
    byteLength: blob.size,
    mimeType: blob.type,
  });

  return {
    blob,
    blobUrl,
    page1DataUrl: '',
    page2DataUrl: '',
    filename,
    pageCount,
    byteLength: blob.size,
    isBlankForm: false,
    hasValidPdfSignature: true,
  };
}

/**
 * Async wrapper ensuring locally bundled bilingual fonts have loaded before rendering.
 */
export async function generateOfficialJournalPdf(
  employee: EmployeeDetails,
  summary: JournalSummary
): Promise<GeneratedPdfResult> {
  await ensureBilingualFontsLoaded();
  return generateOfficialJournalPdfSync(employee, summary);
}

/**
 * Android / mobile fallback that hands the validated PDF File directly to the OS Save/Share sheet
 * (works even in Android installed PWAs or WebViews where programmatic blob downloads are suppressed).
 */
export async function sharePdfFileFallback(result: GeneratedPdfResult): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }

  const pdfFile = new File([result.blob], result.filename, {type: 'application/pdf'});
  if (!navigator.canShare({files: [pdfFile]})) {
    return false;
  }

  await navigator.share({
    files: [pdfFile],
    title: result.filename,
  });
  return true;
}

/**
 * Submits a browser file download of a validated PDF Blob synchronously from the user's click event.
 * - Uses a clean temporary <a> download element without rel="noopener", target="_blank",
 *   display:none, or pointer-events:none (all known to interfere with Android Chrome / PWA downloads).
 * - Keeps the temporary anchor mounted for 2 seconds and the Object URL alive for 120 seconds
 *   so Android Chrome's Download Manager completes streaming the PDF safely.
 * - Never claims "Download Completed" because browsers do not expose Blob download completion events.
 */
export function triggerDirectPdfDownload(result: GeneratedPdfResult): DownloadAttemptResult {
  if (!result || !result.blob || result.blob.size <= 0 || result.blob.type !== 'application/pdf') {
    throw new PdfPipelineError(
      'INVALID_PDF_FILE',
      'Invalid PDF file.',
      'Attempted to download an empty or non-PDF Blob'
    );
  }

  const env = detectDownloadEnvironment();
  let downloadUrl = '';

  try {
    downloadUrl = URL.createObjectURL(result.blob);
    if (!downloadUrl || !downloadUrl.startsWith('blob:')) {
      throw new Error('URL.createObjectURL did not return a valid blob URL');
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Object URL failure';
    console.error('[TA-PDF] Download URL creation failed:', detail);
    throw new PdfPipelineError(
      'DOWNLOAD_INITIATION_FAILED',
      'Download could not be initiated.',
      detail
    );
  }

  try {
    if (env.supportsAnchorDownload) {
      const anchor = document.createElement('a');
      anchor.href = downloadUrl;
      anchor.download = result.filename;
      anchor.setAttribute('download', result.filename);
      anchor.style.position = 'fixed';
      anchor.style.left = '-9999px';
      anchor.style.top = '-9999px';
      anchor.style.opacity = '0';

      document.body.appendChild(anchor);
      anchor.click();

      // Remove temporary anchor cleanly after browser registers download intent
      window.setTimeout(() => {
        if (anchor.parentNode) {
          anchor.parentNode.removeChild(anchor);
        }
      }, 2000);

      // Keep Object URL alive for 2 minutes so Android Download Manager finishes reading the Blob
      window.setTimeout(() => {
        URL.revokeObjectURL(downloadUrl);
      }, 120000);

      console.info('[TA-PDF] Download request submitted via anchor-blob', {
        byteLength: result.blob.size,
        mimeType: result.blob.type,
        pageCount: result.pageCount,
        env,
      });

      return {
        method: 'anchor-blob',
        filename: result.filename,
        byteLength: result.blob.size,
        mimeType: result.blob.type,
        pageCount: result.pageCount,
        hasValidPdfSignature: result.hasValidPdfSignature,
        env,
      };
    }

    // Fallback when browser lacks HTMLAnchorElement.download
    if (env.supportsFileShare) {
      void sharePdfFileFallback(result).catch((err) => {
        console.error('[TA-PDF] Web Share fallback failed:', err instanceof Error ? err.message : err);
      });
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 120000);

      return {
        method: 'web-share',
        filename: result.filename,
        byteLength: result.blob.size,
        mimeType: result.blob.type,
        pageCount: result.pageCount,
        hasValidPdfSignature: result.hasValidPdfSignature,
        env,
      };
    }

    URL.revokeObjectURL(downloadUrl);
    throw new PdfPipelineError(
      'DOWNLOAD_INITIATION_FAILED',
      'Download could not be initiated.',
      'Browser does not support direct file downloads'
    );
  } catch (err) {
    if (err instanceof PdfPipelineError) {
      throw err;
    }
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
    }
    const detail = err instanceof Error ? err.message : 'Anchor click failure';
    console.error('[TA-PDF] Download initiation failed:', detail);
    throw new PdfPipelineError(
      'DOWNLOAD_INITIATION_FAILED',
      'Download could not be initiated.',
      detail
    );
  }
}
