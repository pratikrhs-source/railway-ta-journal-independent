export interface EmployeeDetails {
  railway: string;
  branch: string;
  divisionHeadquarters: string;
  performedBy: string;
  designation: string;
  claimMonth: string;
  claimYear: string;
  pay: string;
  scaleOfPay: string;
  payLevel: string;
  dateOfAppointment: string;
  pfNumber: string;
  ptNumber: string;
  leaveCL: string;
  leaveLAP: string;
  leaveSpecialName: string;
  leaveSpecialDates: string;
  leaveRest: string;
  leaveNH: string;
  journalRefNo: string;
  ruleByWhichGoverned: string;
}

export type DaysNightsMode = 'AUTO' | 'MANUAL';

export interface JourneyEntry {
  id: string;
  date: string; // YYYY-MM-DD
  trainNo: string;
  timeLeft: string; // HH:mm
  timeArrived: string; // HH:mm
  stationFrom: string;
  stationTo: string;
  hasReturnLeg: boolean;
  returnTrainNo: string;
  returnTimeLeft: string;
  returnTimeArrived: string;
  returnStationFrom: string;
  returnStationTo: string;
  distanceKm: string;
  daysNights: string;
  hqDepartureDate: string; // YYYY-MM-DD
  hqDepartureTime: string; // HH:mm
  hqReturnDate: string; // YYYY-MM-DD
  hqReturnTime: string; // HH:mm
  nightHalt: boolean;
  daysNightsMode: DaysNightsMode;
  objectOfJourney: string;
  rate: string;
}

export interface CalculatedJourneyRow extends JourneyEntry {
  daysMilli: number; // days * 1000 for exact integer arithmetic
  daysFormatted: string;
  ratePaise: number; // rate * 100
  rateDisplay: string;
  amountPaise: number; // exact integer paise
  rupees: number;
  paise: number;
  rupeesDisplay: string;
  paiseDisplay: string;
}

export interface JournalSummary {
  rows: CalculatedJourneyRow[];
  page1Rows: CalculatedJourneyRow[];
  page2Rows: CalculatedJourneyRow[];
  overflowRows: CalculatedJourneyRow[];
  overflowCount: number;
  hasContinuationEntries: boolean;
  page1SubtotalDaysMilli: number;
  page1SubtotalDaysFormatted: string;
  page1SubtotalPaise: number;
  page1SubtotalRupees: number;
  page1SubtotalP: number;
  totalDaysMilli: number;
  totalDaysFormatted: string;
  totalAmountPaise: number;
  totalRupees: number;
  totalPaise: number;
  grandTotalFormatted: string;
  amountInWords: string;
  commonRateDisplay: string;
}

export const DEFAULT_TA_RATE = '625';
export const PAGE1_MAX_JOURNEYS = 14;
export const PAGE2_MAX_JOURNEYS = 12;
export const TOTAL_MAX_JOURNEYS = PAGE1_MAX_JOURNEYS + PAGE2_MAX_JOURNEYS; // 26

export const EMPTY_EMPLOYEE_DETAILS: EmployeeDetails = {
  railway: '',
  branch: '',
  divisionHeadquarters: '',
  performedBy: '',
  designation: '',
  claimMonth: '',
  claimYear: '',
  pay: '',
  scaleOfPay: '',
  payLevel: '',
  dateOfAppointment: '',
  pfNumber: '',
  ptNumber: '',
  leaveCL: '',
  leaveLAP: '',
  leaveSpecialName: '',
  leaveSpecialDates: '',
  leaveRest: '',
  leaveNH: '',
  journalRefNo: '',
  ruleByWhichGoverned: '',
};

export const PAY_LEVEL_OPTIONS = [
  'Level 1',
  'Level 2',
  'Level 3',
  'Level 4',
  'Level 5',
  'Level 6',
  'Level 7',
  'Level 8',
  'Level 9',
  'Level 10',
  'Level 11',
  'Level 12',
  'Level 13',
  'Level 13A',
  'Level 14',
  'Level 15',
  'Level 16',
  'Level 17',
  'Level 18',
] as const;

export const MONTHS = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
] as const;

export const RAILWAY_PRESETS = [
  'पूर्व रेलवे / E. Rly. / पूर्व मध्य रेलवे / E. C. Rly.',
  'पूर्व रेलवे / E. Rly.',
  'पूर्व मध्य रेलवे / E. C. Rly.',
  'दक्षिण पूर्व रेलवे / S. E. Rly.',
  'उत्तर रेलवे / N. Rly.',
  'मध्य रेलवे / C. Rly.',
  'पश्चिम रेलवे / W. Rly.',
  'दक्षिण रेलवे / S. Rly.',
  'उत्तर मध्य रेलवे / N. C. Rly.',
  'पूर्वोत्तर सीमांत रेलवे / N. F. Rly.',
] as const;

export const DAYS_NIGHTS_PRESETS = ['0.3', '0.7', '1.0'] as const;
