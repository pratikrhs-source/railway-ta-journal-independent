/**
 * Verbatim bilingual English + Hindi official Indian Railways
 * Travelling Allowance Journal (Form GA-31 / SRC/G-1677) text constants,
 * faithfully transcribed from the authoritative reference images.
 */
export const OFFICIAL_FORM_TEXT = {
  formCodeLine1: 'जीए-31/GA-31',
  formCodeLine2: 'एस आर सि / जी-1677/ SRC/G-1677',
  defaultRailwayHeader: 'पूर्व रेलवे / E. Rly. / पूर्व मध्य रेलवे / E. C. Rly.',
  journalTitle: 'यात्रा-भत्ता विवरण / TRAVELLING ALLOWANCE JOURNAL',

  // Page 1 header line labels (verbatim from Image 1)
  branchLabel: 'शाखा / Branch',
  divisionHqLabel: 'डिवीजन का सदर मुकाम / Division Headquarters at',
  journalDutiesLabel: 'काम का विवरण जिसके लिए श्री / Journal of duties',
  performedByPrefix: 'performed by Sri',
  allowanceForLabel: 'ने / for which allowance for',
  isClaimedLabel: 'में भत्ता मांगा है / is claimed.',
  designationLabel: 'पद / Designation',
  payLabel: 'वेतन / Pay',
  scaleOfPayLabel: 'वेतन मान / Scale of Pay',
  dateOfAppointmentLabel: 'नियुक्ति की तारीख / Date of appointment',
  ruleGovernedLabel: 'किस नियम से शासित / Rule by which governed',
  ptoLabel: 'P.T.O.',

  // 12-Column Journey Table bilingual headers (verbatim from Image 1 & Image 2)
  columns: {
    monthDateHi: 'महीना और तारीख',
    monthDateEn: 'Month & date',
    trainNoHi: 'गाड़ी न०',
    trainNoEn1: 'No. of Train/',
    trainNoEn2: 'Steamer/Plane',
    timeLeftHi: 'प्रस्थान का समय',
    timeLeftEn: 'Time left',
    timeArrivedHi: 'पहुंचने का समय',
    timeArrivedEn: 'Time arrived',
    stationTop: 'स्टेशन / Station',
    fromHi: 'से',
    fromEn: 'From',
    toHi: 'तक',
    toEn: 'To',
    kmsHi: 'किलोमीटर',
    kmsEn: 'Kms',
    daysHi: 'दिन / रात',
    daysEn: 'Days/Nights',
    objectHi: 'यात्रा का उद्देश्य',
    objectEn: 'Object of Journey',
    rateHi: 'दर',
    rateEn: 'Rate',
    rsHi: 'रुपया',
    rsEn: 'Rs.',
    pHi: 'पै०',
    pEn: 'P.',
  },

  // Page 2 Declaration (verbatim from Image 2)
  declaration: {
    p1HiPrefix: 'मैं प्रमाणित करता हूँ कि श्री',
    p1HiSuffix:
      'बिल में दिये गये समय के लिए रेलवे के काम में सदर मुकाम स्टेशन से बाहर गये थे उन्होंने रेल / सड़क / जहाज / हवाई जहाज से जो यात्रा की है उसके लिए उन्हें सरकारी स्थानीय निधि से मुफ्त टिकट या मुफ्त सवारी दी गयी / नहीं दी गयी /',
    p1EnPrefix: 'I hereby certify that the abovementioned',
    p1EnSuffix:
      "was absent on duty from his headquarters' station during the period charged for in the bill on railway business and that the officer performed the journey by Rail / Air / Sea / Road and was allowed / not allowed free pass or locomotion at the expenses of Government local fund or Indian State.",
    p2Hi:
      'ड्यूटी पास पर की गयी यात्राओं तथा ठहरावों के लिए / जिनके लिए इस बिल में यात्रा भत्ते / दैनिक भत्ते के दावे पेश किये गये हैं, किसी अन्य माध्यम से यात्रा भत्ता / दैनिक भत्ता तथा अन्य पारिश्रमिक नहीं लिया गया है ।',
    p2En:
      'No T.A./D.A. or any other remuneration has been drawn from any other source in respect of the journey performed on Duty Pass and also for the halts for which T.A./D.A. has been claimed in this bill.',
  },

  // Page 2 Signature labels (verbatim from Image 2)
  signatures: [
    'प्रति हस्ताक्षरित / Countersigned',
    'नियंत्रक अफसर / Controlling Officer',
    'कार्यालय के प्रधान / Head of Office',
    'यात्रा-भत्ता लेनेवाले अफसर के हस्ताक्षर / Signature of Officer claiming T. A.',
  ],

  // Page 2 Notes (verbatim from Image 2)
  notes: {
    note1Hi:
      'नोट-1. एक रेलवे से दूसरी रेलवे में बदली होने पर जो यात्रा-भत्ता मांगा जाय उस बिल में यह स्पष्ट लिख देना चाहिए कि सरकार की ओर से यात्रा के लिए मुफ्त टिकट या मुफ्त सवारी दी गयी या नहीं दी गयी ।',
    note1En:
      'Note-1. On T.A. Bills of transfer from one Railway to another a certificate whether or not a free pass or locomotion at Government expense was allowed should be recorded.',
    note2Hi:
      'नोट-2. यात्रा-भत्ता लेनेवाला अफसर यदि हिन्दी या प्रादेशिक भाषा में फार्म भर कर दे तो सम्बन्धित कार्यालय उसका अंग्रेजी में भाषान्तरित कर ले ।',
    note2En:
      'Note-2. Entries made by the claimant in Hindi/Regional language should be transliterated in English by the office concerned.',
  },
} as const;

/**
 * Column width percentages summing to 100.0%, matching the exact proportions
 * measured from the official GA-31 landscape reference images.
 */
export const TABLE_COL_WIDTHS_PCT = [
  8.4, // 0: Month & date
  9.6, // 1: No. of Train/Steamer/Plane
  7.2, // 2: Time left
  7.4, // 3: Time arrived
  6.4, // 4: Station From
  6.4, // 5: Station To
  5.8, // 6: Kms
  8.8, // 7: Days/Nights
  19.8, // 8: Object of Journey
  7.4, // 9: Rate
  7.2, // 10: Rs.
  5.6, // 11: P.
] as const;
