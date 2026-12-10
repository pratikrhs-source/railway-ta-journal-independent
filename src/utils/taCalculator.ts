import {
  CalculatedJourneyRow,
  EmployeeDetails,
  JourneyEntry,
  JournalSummary,
  PAGE1_MAX_JOURNEYS,
  PAGE2_MAX_JOURNEYS,
  TOTAL_MAX_JOURNEYS,
} from '../types/journal';

/**
 * Parse a decimal string cleanly into a scaled integer without floating-point drift.
 * Example: parseScaled("0.3", 3) -> 300; parseScaled("625.50", 2) -> 62550
 */
export function parseScaledInt(raw: string, decimals: number): number {
  const cleaned = raw.replace(/[^0-9.]/g, '').trim();
  if (!cleaned) return 0;

  const parts = cleaned.split('.');
  const intPart = parts[0] ? parseInt(parts[0], 10) : 0;
  if (Number.isNaN(intPart)) return 0;

  const fracRaw = (parts[1] || '').slice(0, decimals).padEnd(decimals, '0');
  const fracPart = fracRaw ? parseInt(fracRaw, 10) : 0;
  const factor = Math.pow(10, decimals);

  return intPart * factor + (Number.isNaN(fracPart) ? 0 : fracPart);
}

/**
 * Format milli-days (days * 1000) cleanly:
 * 1000 -> "1.0", 700 -> "0.7", 300 -> "0.3", 4800 -> "4.8", 1250 -> "1.25", 0 -> "0.0"
 */
export function formatDaysMilli(milli: number): string {
  const safe = Math.max(0, Math.round(milli));
  const whole = Math.floor(safe / 1000);
  const rem = safe % 1000;

  if (rem === 0) {
    return `${whole}.0`;
  }
  if (rem % 100 === 0) {
    return `${whole}.${rem / 100}`;
  }
  if (rem % 10 === 0) {
    return `${whole}.${String(rem / 10).padStart(2, '0')}`;
  }
  return `${whole}.${String(rem).padStart(3, '0')}`;
}

/**
 * Format rate from integer paise for display on the official journal.
 * 62500 -> "625/-", 62550 -> "625.50"
 */
export function formatRateDisplay(ratePaise: number): string {
  if (ratePaise <= 0) return '';
  const rs = Math.floor(ratePaise / 100);
  const p = ratePaise % 100;
  if (p === 0) return `${rs}/-`;
  return `${rs}.${String(p).padStart(2, '0')}`;
}

/**
 * Format Indian currency with commas (e.g., 3000.00 -> "3,000.00", 125000.50 -> "1,25,000.50")
 */
export function formatIndianCurrency(totalPaise: number): string {
  const safe = Math.max(0, Math.round(totalPaise));
  const rupees = Math.floor(safe / 100);
  const paise = safe % 100;
  const rsFormatted = rupees.toLocaleString('en-IN');
  return `${rsFormatted}.${String(paise).padStart(2, '0')}`;
}

/**
 * Format YYYY-MM-DD into DD/MM/YYYY for official Railway forms.
 */
export function formatDateIndian(isoDate: string): string {
  if (!isoDate) return '';
  const trimmed = isoDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Calculate a single journey entry using exact integer math.
 * Formula: Amount (paise) = round((daysMilli * ratePaise) / 1000)
 * Examples:
 * - 0.3 * 625 => (300 * 62500) / 1000 = 18750 paise => Rs 187, P 50
 * - 0.7 * 625 => (700 * 62500) / 1000 = 43750 paise => Rs 437, P 50
 * - 1.0 * 625 => (1000 * 62500) / 1000 = 62500 paise => Rs 625, P 00
 */
export function calculateJourneyRow(entry: JourneyEntry): CalculatedJourneyRow {
  const daysMilli = parseScaledInt(entry.daysNights, 3);
  const ratePaise = parseScaledInt(entry.rate, 2);
  const amountPaise = Math.round((daysMilli * ratePaise) / 1000);
  const rupees = Math.floor(amountPaise / 100);
  const paise = amountPaise % 100;

  return {
    ...entry,
    daysMilli,
    daysFormatted: daysMilli > 0 ? formatDaysMilli(daysMilli) : '',
    ratePaise,
    rateDisplay: formatRateDisplay(ratePaise),
    amountPaise,
    rupees,
    paise,
    rupeesDisplay: amountPaise > 0 ? String(rupees) : '',
    paiseDisplay: amountPaise > 0 ? `${String(paise).padStart(2, '0')}/-` : '',
  };
}

/**
 * Convert an integer amount (0 to 99,99,99,999) into uppercase Indian English words.
 */
const ONES = [
  '',
  'ONE',
  'TWO',
  'THREE',
  'FOUR',
  'FIVE',
  'SIX',
  'SEVEN',
  'EIGHT',
  'NINE',
  'TEN',
  'ELEVEN',
  'TWELVE',
  'THIRTEEN',
  'FOURTEEN',
  'FIFTEEN',
  'SIXTEEN',
  'SEVENTEEN',
  'EIGHTEEN',
  'NINETEEN',
];

const TENS = [
  '',
  '',
  'TWENTY',
  'THIRTY',
  'FORTY',
  'FIFTY',
  'SIXTY',
  'SEVENTY',
  'EIGHTY',
  'NINETY',
];

function twoDigitsToWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function threeDigitsToWords(n: number): string {
  if (n === 0) return '';
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h === 0) return twoDigitsToWords(rem);
  return rem ? `${ONES[h]} HUNDRED ${twoDigitsToWords(rem)}` : `${ONES[h]} HUNDRED`;
}

export function integerToIndianWords(num: number): string {
  const n = Math.floor(Math.max(0, num));
  if (n === 0) return 'ZERO';

  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  if (crore > 0) parts.push(`${integerToIndianWords(crore)} CRORE`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} LAKH`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} THOUSAND`);
  if (rest > 0) parts.push(threeDigitsToWords(rest));

  return parts.join(' ').trim();
}

/**
 * Convert exact integer paise into official Indian Railways TA amount in words.
 * Example: 300000 -> "THREE THOUSAND RUPEES ONLY"
 * Example: 318750 -> "THREE THOUSAND ONE HUNDRED EIGHTY SEVEN RUPEES AND FIFTY PAISE ONLY"
 */
export function amountPaiseToWords(totalPaise: number): string {
  const safe = Math.max(0, Math.round(totalPaise));
  const rupees = Math.floor(safe / 100);
  const paise = safe % 100;

  if (rupees === 0 && paise === 0) {
    return 'ZERO RUPEES ONLY';
  }

  const rsWords = integerToIndianWords(rupees);
  const rsUnit = rupees === 1 ? 'RUPEE' : 'RUPEES';

  if (paise === 0) {
    return `${rsWords} ${rsUnit} ONLY`;
  }

  const pWords = twoDigitsToWords(paise);
  const pUnit = paise === 1 ? 'PAISA' : 'PAISE';

  if (rupees === 0) {
    return `${pWords} ${pUnit} ONLY`;
  }

  return `${rsWords} ${rsUnit} AND ${pWords} ${pUnit} ONLY`;
}

/**
 * Compute full journal summary across both pages using exact integer arithmetic.
 * Totals always include EVERY journey entry entered by the user.
 */
export function calculateJournalSummary(entries: JourneyEntry[]): JournalSummary {
  const rows = entries.map(calculateJourneyRow);
  const page1Rows = rows.slice(0, PAGE1_MAX_JOURNEYS);
  const page2Rows = rows.slice(PAGE1_MAX_JOURNEYS, TOTAL_MAX_JOURNEYS);
  const overflowRows = rows.slice(TOTAL_MAX_JOURNEYS);

  const page1SubtotalDaysMilli = page1Rows.reduce((sum, r) => sum + r.daysMilli, 0);
  const page1SubtotalPaise = page1Rows.reduce((sum, r) => sum + r.amountPaise, 0);
  const page1SubtotalRupees = Math.floor(page1SubtotalPaise / 100);
  const page1SubtotalP = page1SubtotalPaise % 100;

  const totalDaysMilli = rows.reduce((sum, r) => sum + r.daysMilli, 0);
  const totalAmountPaise = rows.reduce((sum, r) => sum + r.amountPaise, 0);
  const totalRupees = Math.floor(totalAmountPaise / 100);
  const totalPaise = totalAmountPaise % 100;

  // Determine common rate if all rows share one rate (for Page 2 B/F row display)
  const distinctRates = new Set(rows.map((r) => r.ratePaise).filter((p) => p > 0));
  const commonRateDisplay =
    distinctRates.size === 1 ? formatRateDisplay(Array.from(distinctRates)[0]) : '';

  return {
    rows,
    page1Rows,
    page2Rows,
    overflowRows,
    overflowCount: overflowRows.length,
    hasContinuationEntries: page2Rows.length > 0,
    page1SubtotalDaysMilli,
    page1SubtotalDaysFormatted: formatDaysMilli(page1SubtotalDaysMilli),
    page1SubtotalPaise,
    page1SubtotalRupees,
    page1SubtotalP,
    totalDaysMilli,
    totalDaysFormatted: formatDaysMilli(totalDaysMilli),
    totalAmountPaise,
    totalRupees,
    totalPaise,
    grandTotalFormatted: formatIndianCurrency(totalAmountPaise),
    amountInWords: amountPaiseToWords(totalAmountPaise),
    commonRateDisplay,
  };
}

/**
 * Build standardized, filesystem-safe download filename:
 * - Full: TA_Journal_RAHUL_KUMAR_DECEMBER_2026.pdf
 * - Blank name: TA_Journal_DECEMBER_2026.pdf
 * - Completely blank form: TA_Journal_Blank_Format.pdf
 */
export function buildJournalFilename(employee: EmployeeDetails, isBlankForm = false): string {
  if (isBlankForm) {
    return 'TA_Journal_Blank_Format.pdf';
  }

  const sanitizeSegment = (raw: string): string =>
    raw
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

  const parts = [
    sanitizeSegment(employee.performedBy),
    sanitizeSegment(employee.claimMonth),
    sanitizeSegment(employee.claimYear),
  ].filter((part) => part.length > 0);

  if (parts.length === 0) {
    return 'TA_Journal.pdf';
  }

  const joined = `TA_Journal_${parts.join('_')}`.slice(0, 120);
  return `${joined}.pdf`;
}

export interface LabelValueLine {
  label: string;
  value: string;
}

/**
 * Returns only non-empty structured leave categories in official display order:
 * C.L., LAP, Special Leave (custom name), REST, N.H.
 * Empty categories are never returned.
 */
export function getActiveLeaveLines(employee: EmployeeDetails): LabelValueLine[] {
  const lines: LabelValueLine[] = [];

  if (employee.leaveCL.trim()) {
    lines.push({label: 'C.L.', value: employee.leaveCL.trim()});
  }
  if (employee.leaveLAP.trim()) {
    lines.push({label: 'LAP', value: employee.leaveLAP.trim()});
  }

  const spName = employee.leaveSpecialName.trim();
  const spDates = employee.leaveSpecialDates.trim();
  if (spDates) {
    lines.push({label: spName || 'SPECIAL LEAVE', value: spDates});
  } else if (spName) {
    lines.push({label: 'SPECIAL LEAVE', value: spName});
  }

  if (employee.leaveRest.trim()) {
    lines.push({label: 'REST', value: employee.leaveRest.trim()});
  }
  if (employee.leaveNH.trim()) {
    lines.push({label: 'N.H.', value: employee.leaveNH.trim()});
  }

  return lines;
}

/**
 * Returns only non-empty optional top-right official metadata entries
 * (P.F. Number, P&T Number, Journal Reference Number).
 */
export function getActiveOptionalMetaLines(employee: EmployeeDetails): LabelValueLine[] {
  const lines: LabelValueLine[] = [];
  if (employee.pfNumber.trim()) {
    lines.push({label: 'P.F. NO.', value: employee.pfNumber.trim()});
  }
  if (employee.ptNumber.trim()) {
    lines.push({label: 'P&T NO.', value: employee.ptNumber.trim()});
  }
  if (employee.journalRefNo.trim()) {
    lines.push({label: 'REF. NO.', value: employee.journalRefNo.trim()});
  }
  return lines;
}

/**
 * Format Scale of Pay alongside 7th CPC Pay Level for the official PDF and Print View:
 * - Both entered: "[Entered Scale] (Level: [Entered Level])"
 *   (normalizes "Level 2" or "2" -> "2" so it never renders "(Level: Level 2)")
 * - Only Scale entered (Level blank): "[Entered Scale]" (no Level label or empty brackets)
 * - Only Level entered (Scale blank): "Level: [Entered Level]"
 * - Both blank: ""
 */
export function formatScaleWithLevel(scaleOfPay: string, payLevel: string): string {
  const scale = scaleOfPay.trim();
  const rawLevel = payLevel.trim();
  const normalizedLevel = rawLevel.replace(/^level\s*[:\-]?\s*/i, '').trim();

  if (scale && normalizedLevel) {
    return `${scale} (Level: ${normalizedLevel})`;
  }
  if (scale) {
    return scale;
  }
  if (normalizedLevel) {
    return `Level: ${normalizedLevel}`;
  }
  return '';
}

export type HqAbsenceStatus = 'calculated' | 'incomplete' | 'invalid';

export type HqAbsenceSlabCode =
  | 'NONE'
  | 'UP_TO_6H'
  | 'OVER_6H_TO_12H'
  | 'OVER_12H'
  | 'NIGHT_HALT';

export interface HqAbsenceCalculationInput {
  departureDate: string; // YYYY-MM-DD
  departureTime: string; // HH:mm
  returnDate: string; // YYYY-MM-DD
  returnTime: string; // HH:mm
  nightHalt: boolean;
}

export interface HqAbsenceCalculationResult {
  status: HqAbsenceStatus;
  calculatedUnit: '' | '0.3' | '0.7' | '1.0';
  slabCode: HqAbsenceSlabCode;
  slabLabel: string;
  nightHaltApplied: boolean;
  elapsedMinutes: number | null;
  durationLabel: string;
  departureDisplay: string;
  returnDisplay: string;
  isMultiDay: boolean;
  multiDayWarning: string | null;
  validationMessage: string | null;
}

interface ParsedDateTimeParts {
  utcMs: number;
  dayUtcMs: number;
  display: string;
}

function parseDateAndTimeStrict(dateStr: string, timeStr: string): ParsedDateTimeParts | null {
  const dMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const tMatch = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!dMatch || !tMatch) return null;

  const year = parseInt(dMatch[1], 10);
  const month = parseInt(dMatch[2], 10);
  const day = parseInt(dMatch[3], 10);
  const hour = parseInt(tMatch[1], 10);
  const minute = parseInt(tMatch[2], 10);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }

  // Use UTC calendar timestamps so DST transitions never alter elapsed minutes
  const check = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  const dayUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  const display = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  return {
    utcMs: check.getTime(),
    dayUtcMs,
    display,
  };
}

export function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  const hrLabel = hrs === 1 ? 'hr' : 'hrs';
  return `${hrs} ${hrLabel} ${mins} min`;
}

/**
 * Automatic TA Days/Nights Calculation Engine (Headquarters Absence Duration):
 *
 * Exact User-Supplied Slabs:
 * - Up to 6 hours (<= 360 min, exact 6 hrs included): 30% => 0.3 unit
 * - Over 6 hours and up to 12 hours (> 360 min && <= 720 min, exact 12 hrs included): 70% => 0.7 unit
 * - Over 12 hours (> 720 min) OR qualifying Night Halt (YES): 100% => 1.0 unit
 *
 * Rules:
 * - Always computes duration from both Date and Time (never time alone).
 * - Crossing midnight NEVER automatically enables Night Halt; Night Halt is explicit YES/NO.
 * - Return Date/Time earlier than Departure Date/Time is rejected as invalid.
 * - Missing Date or Time never produces a false duration calculation.
 * - Multi-calendar-day absences (> 24 hrs or spanning >= 2 calendar days) apply the supplied
 *   1.0 unit slab without inventing/multiplying allowances and flag for manual verification.
 */
export function calculateHqAbsenceTa(input: HqAbsenceCalculationInput): HqAbsenceCalculationResult {
  const depDate = input.departureDate.trim();
  const depTime = input.departureTime.trim();
  const retDate = input.returnDate.trim();
  const retTime = input.returnTime.trim();
  const nightHalt = Boolean(input.nightHalt);

  const depParsed = parseDateAndTimeStrict(depDate, depTime);
  const retParsed = parseDateAndTimeStrict(retDate, retTime);

  const partialDisplay = (d: string, t: string): string => {
    const parts = [d ? formatDateIndian(d) : '', t].filter(Boolean);
    return parts.join(' ') || '—';
  };

  // Case 1: Both Departure and Return Date+Time are completely and validly entered
  if (depParsed && retParsed) {
    const elapsedMinutes = Math.round((retParsed.utcMs - depParsed.utcMs) / 60000);

    if (elapsedMinutes < 0) {
      return {
        status: 'invalid',
        calculatedUnit: '',
        slabCode: 'NONE',
        slabLabel: 'Invalid Date/Time Range',
        nightHaltApplied: false,
        elapsedMinutes: null,
        durationLabel: '—',
        departureDisplay: depParsed.display,
        returnDisplay: retParsed.display,
        isMultiDay: false,
        multiDayWarning: null,
        validationMessage:
          'Headquarter Return Date & Time cannot be earlier than Headquarter Departure Date & Time.',
      };
    }

    if (elapsedMinutes === 0 && !nightHalt) {
      return {
        status: 'invalid',
        calculatedUnit: '',
        slabCode: 'NONE',
        slabLabel: 'Zero Absence Duration',
        nightHaltApplied: false,
        elapsedMinutes: 0,
        durationLabel: '0 hrs 0 min',
        departureDisplay: depParsed.display,
        returnDisplay: retParsed.display,
        isMultiDay: false,
        multiDayWarning: null,
        validationMessage:
          'Headquarter Return Date & Time must be later than Departure Date & Time (or switch to MANUAL mode).',
      };
    }

    const calendarDaysDiff = Math.round((retParsed.dayUtcMs - depParsed.dayUtcMs) / 86400000);
    const isMultiDay = elapsedMinutes > 1440 || calendarDaysDiff >= 2;
    const multiDayWarning = isMultiDay
      ? `Absence spans ${formatDurationMinutes(elapsedMinutes)} across multiple calendar days. The supplied single-day slab assigns 1.0 unit (no extra units invented) — verify manually or switch to MANUAL mode if multiple days apply.`
      : null;

    if (nightHalt) {
      return {
        status: 'calculated',
        calculatedUnit: '1.0',
        slabCode: 'NIGHT_HALT',
        slabLabel: 'Night Halt Applied (100% = 1.0 unit)',
        nightHaltApplied: true,
        elapsedMinutes,
        durationLabel: formatDurationMinutes(elapsedMinutes),
        departureDisplay: depParsed.display,
        returnDisplay: retParsed.display,
        isMultiDay,
        multiDayWarning,
        validationMessage: null,
      };
    }

    if (elapsedMinutes <= 360) {
      return {
        status: 'calculated',
        calculatedUnit: '0.3',
        slabCode: 'UP_TO_6H',
        slabLabel: 'Up to 6 hours (30% = 0.3 unit)',
        nightHaltApplied: false,
        elapsedMinutes,
        durationLabel: formatDurationMinutes(elapsedMinutes),
        departureDisplay: depParsed.display,
        returnDisplay: retParsed.display,
        isMultiDay: false,
        multiDayWarning: null,
        validationMessage: null,
      };
    }

    if (elapsedMinutes <= 720) {
      return {
        status: 'calculated',
        calculatedUnit: '0.7',
        slabCode: 'OVER_6H_TO_12H',
        slabLabel: 'More than 6 hrs up to 12 hrs (70% = 0.7 unit)',
        nightHaltApplied: false,
        elapsedMinutes,
        durationLabel: formatDurationMinutes(elapsedMinutes),
        departureDisplay: depParsed.display,
        returnDisplay: retParsed.display,
        isMultiDay: false,
        multiDayWarning: null,
        validationMessage: null,
      };
    }

    return {
      status: 'calculated',
      calculatedUnit: '1.0',
      slabCode: 'OVER_12H',
      slabLabel: 'Over 12 hours (100% = 1.0 unit)',
      nightHaltApplied: false,
      elapsedMinutes,
      durationLabel: formatDurationMinutes(elapsedMinutes),
      departureDisplay: depParsed.display,
      returnDisplay: retParsed.display,
      isMultiDay,
      multiDayWarning,
      validationMessage: null,
    };
  }

  // Case 2: Incomplete date/time fields
  const anyDateTimeFilled = Boolean(depDate || depTime || retDate || retTime);

  // If Night Halt is explicitly YES, the qualifying night halt rule assigns 1.0 unit
  // while transparently noting that elapsed duration is not calculated until all 4 date/time fields are provided.
  if (nightHalt) {
    return {
      status: 'calculated',
      calculatedUnit: '1.0',
      slabCode: 'NIGHT_HALT',
      slabLabel: 'Night Halt Applied (100% = 1.0 unit)',
      nightHaltApplied: true,
      elapsedMinutes: null,
      durationLabel: anyDateTimeFilled ? 'Incomplete Date/Time' : 'Not entered (Night Halt = YES)',
      departureDisplay: depParsed ? depParsed.display : partialDisplay(depDate, depTime),
      returnDisplay: retParsed ? retParsed.display : partialDisplay(retDate, retTime),
      isMultiDay: false,
      multiDayWarning: null,
      validationMessage: anyDateTimeFilled
        ? 'Enter all 4 HQ Departure & Return Date/Time fields if you also want total absence duration calculated.'
        : null,
    };
  }

  return {
    status: 'incomplete',
    calculatedUnit: '',
    slabCode: 'NONE',
    slabLabel: 'Awaiting HQ Departure & Return Date/Time',
    nightHaltApplied: false,
    elapsedMinutes: null,
    durationLabel: '—',
    departureDisplay: depParsed ? depParsed.display : partialDisplay(depDate, depTime),
    returnDisplay: retParsed ? retParsed.display : partialDisplay(retDate, retTime),
    isMultiDay: false,
    multiDayWarning: null,
    validationMessage: anyDateTimeFilled
      ? 'Please enter all 4 fields (HQ Departure Date, Departure Time, Return Date, Return Time) for automatic calculation, or switch to MANUAL mode.'
      : 'Enter HQ Departure & Return Date/Time (or set Night Halt = YES) to auto-calculate Days/Nights, or switch to MANUAL mode.',
  };
}


