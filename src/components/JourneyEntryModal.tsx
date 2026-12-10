import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Calculator,
  Clock,
  Moon,
  Plus,
  TrainFront,
  X,
} from 'lucide-react';
import {
  DAYS_NIGHTS_PRESETS,
  DaysNightsMode,
  DEFAULT_TA_RATE,
  JourneyEntry,
} from '../types/journal';
import {
  calculateHqAbsenceTa,
  calculateJourneyRow,
  formatIndianCurrency,
} from '../utils/taCalculator';

interface JourneyEntryModalProps {
  open: boolean;
  editingEntry: JourneyEntry | null;
  defaultRate?: string;
  onSave: (entry: JourneyEntry, keepOpen?: boolean) => void;
  onClose: () => void;
}

function createBlankDraft(defaultRate = DEFAULT_TA_RATE): JourneyEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date: '',
    trainNo: '',
    timeLeft: '',
    timeArrived: '',
    stationFrom: '',
    stationTo: '',
    hasReturnLeg: false,
    returnTrainNo: '',
    returnTimeLeft: '',
    returnTimeArrived: '',
    returnStationFrom: '',
    returnStationTo: '',
    distanceKm: '',
    daysNights: '',
    hqDepartureDate: '',
    hqDepartureTime: '',
    hqReturnDate: '',
    hqReturnTime: '',
    nightHalt: false,
    daysNightsMode: 'AUTO',
    objectOfJourney: '',
    rate: defaultRate || DEFAULT_TA_RATE,
  };
}

function applyAutoCalculation(entry: JourneyEntry): JourneyEntry {
  if (entry.daysNightsMode !== 'AUTO') {
    return entry;
  }
  const calc = calculateHqAbsenceTa({
    departureDate: entry.hqDepartureDate,
    departureTime: entry.hqDepartureTime,
    returnDate: entry.hqReturnDate,
    returnTime: entry.hqReturnTime,
    nightHalt: entry.nightHalt,
  });
  return {
    ...entry,
    daysNights: calc.status === 'calculated' ? calc.calculatedUnit : '',
  };
}

const fieldCls =
  'w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15 transition';

const labelCls = 'block text-xs font-semibold text-slate-700 mb-1';

export const JourneyEntryModal: React.FC<JourneyEntryModalProps> = ({
  open,
  editingEntry,
  defaultRate = DEFAULT_TA_RATE,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<JourneyEntry>(() => createBlankDraft(defaultRate));
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    if (editingEntry) {
      setDraft({
        ...createBlankDraft(defaultRate),
        ...editingEntry,
        hqDepartureDate: editingEntry.hqDepartureDate ?? '',
        hqDepartureTime: editingEntry.hqDepartureTime ?? '',
        hqReturnDate: editingEntry.hqReturnDate ?? '',
        hqReturnTime: editingEntry.hqReturnTime ?? '',
        nightHalt: Boolean(editingEntry.nightHalt),
        daysNightsMode: editingEntry.daysNightsMode ?? 'AUTO',
      });
    } else {
      setDraft(createBlankDraft(defaultRate));
    }
  }, [open, editingEntry, defaultRate]);

  const hqCalc = useMemo(
    () =>
      calculateHqAbsenceTa({
        departureDate: draft.hqDepartureDate,
        departureTime: draft.hqDepartureTime,
        returnDate: draft.hqReturnDate,
        returnTime: draft.hqReturnTime,
        nightHalt: draft.nightHalt,
      }),
    [
      draft.hqDepartureDate,
      draft.hqDepartureTime,
      draft.hqReturnDate,
      draft.hqReturnTime,
      draft.nightHalt,
    ]
  );

  const liveCalc = useMemo(() => calculateJourneyRow(draft), [draft]);

  if (!open) return null;

  const updateField = <K extends keyof JourneyEntry>(key: K, val: JourneyEntry[K]) => {
    setSubmitError(null);
    setDraft((prev) => ({...prev, [key]: val}));
  };

  /**
   * Update any HQ absence input (departure/return date/time or Night Halt).
   * - In AUTO mode: immediately recalculates Days/Nights from HQ absence inputs.
   * - In MANUAL mode: strictly preserves the user's manually entered Days/Nights value.
   */
  const updateHqField = <
    K extends 'hqDepartureDate' | 'hqDepartureTime' | 'hqReturnDate' | 'hqReturnTime' | 'nightHalt'
  >(
    key: K,
    val: JourneyEntry[K]
  ) => {
    setSubmitError(null);
    setDraft((prev) => {
      const updated: JourneyEntry = {...prev, [key]: val};
      return updated.daysNightsMode === 'AUTO' ? applyAutoCalculation(updated) : updated;
    });
  };

  const handleModeChange = (nextMode: DaysNightsMode) => {
    setSubmitError(null);
    setDraft((prev) => {
      if (nextMode === 'AUTO') {
        return applyAutoCalculation({...prev, daysNightsMode: 'AUTO'});
      }
      return {...prev, daysNightsMode: 'MANUAL'};
    });
  };

  const handleManualDaysInput = (rawValue: string) => {
    setSubmitError(null);
    const cleaned = rawValue.replace(/[^0-9.]/g, '');
    setDraft((prev) => ({
      ...prev,
      daysNightsMode: 'MANUAL',
      daysNights: cleaned,
    }));
  };

  const handlePresetDaysClick = (preset: string) => {
    setSubmitError(null);
    setDraft((prev) => ({
      ...prev,
      daysNightsMode: 'MANUAL',
      daysNights: preset,
    }));
  };

  const handleToggleReturnLeg = () => {
    setDraft((prev) => {
      const next = !prev.hasReturnLeg;
      if (next && !prev.returnStationFrom && !prev.returnStationTo) {
        return {
          ...prev,
          hasReturnLeg: true,
          returnTrainNo: prev.returnTrainNo || prev.trainNo,
          returnStationFrom: prev.stationTo,
          returnStationTo: prev.stationFrom,
        };
      }
      return {...prev, hasReturnLeg: next};
    });
  };

  const handleSubmit = (e: React.FormEvent, keepOpen = false) => {
    e.preventDefault();

    // Prevent saving if HQ Departure/Return Date & Time form an invalid reversed range
    if (hqCalc.status === 'invalid') {
      setSubmitError(
        hqCalc.validationMessage ||
          'Headquarter Return Date & Time cannot be earlier than Departure Date & Time.'
      );
      return;
    }

    onSave(draft, keepOpen);
    if (keepOpen && !editingEntry) {
      setDraft(createBlankDraft(draft.rate || defaultRate));
      setSubmitError(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="journey-modal-title"
    >
      <div className="flex max-h-[94vh] w-full flex-col rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl sm:max-w-3xl">
        {/* Grab handle on mobile */}
        <div className="pt-2.5 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 id="journey-modal-title" className="text-base font-bold text-slate-900">
              {editingEntry ? 'Edit Journey Entry' : 'Add Journey Entry'}
            </h3>
            <p className="text-xs text-slate-500">
              Official GA-31 journey columns + automatic HQ absence TA Days/Nights calculator
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close journey editor"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={(e) => handleSubmit(e, false)} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {/* ==================== GROUP A: JOURNEY DETAILS ==================== */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                <TrainFront className="h-4 w-4 text-[#0F2942]" aria-hidden="true" />
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F2942]">
                  A. Journey Details
                </h4>
              </div>

              <div className="p-4 space-y-4">
                {/* Row 1: Date + Train / Mode */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="j-date" className={labelCls}>
                      1. Month &amp; Date{' '}
                      <span className="font-normal text-slate-500">(महीना और तारीख)</span>
                    </label>
                    <input
                      id="j-date"
                      type="date"
                      value={draft.date}
                      onChange={(e) => updateField('date', e.target.value)}
                      className={`${fieldCls} font-tabular`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="j-train" className="text-xs font-semibold text-slate-700">
                        2. No. of Train / Steamer / Plane
                      </label>
                      <button
                        type="button"
                        onClick={() => updateField('trainNo', 'BY ROAD')}
                        className="text-[11px] font-semibold text-[#0F2942] hover:underline"
                      >
                        Set BY ROAD
                      </button>
                    </div>
                    <input
                      id="j-train"
                      type="text"
                      value={draft.trainNo}
                      onChange={(e) => updateField('trainNo', e.target.value)}
                      placeholder="Enter Train No. / Mode"
                      autoComplete="off"
                      className={fieldCls}
                    />
                  </div>
                </div>

                {/* Row 2: Times + Stations */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label htmlFor="j-time-left" className={labelCls}>
                      3. Time Left
                    </label>
                    <input
                      id="j-time-left"
                      type="time"
                      value={draft.timeLeft}
                      onChange={(e) => updateField('timeLeft', e.target.value)}
                      className={`${fieldCls} font-tabular`}
                    />
                  </div>
                  <div>
                    <label htmlFor="j-time-arrived" className={labelCls}>
                      4. Time Arrived
                    </label>
                    <input
                      id="j-time-arrived"
                      type="time"
                      value={draft.timeArrived}
                      onChange={(e) => updateField('timeArrived', e.target.value)}
                      className={`${fieldCls} font-tabular`}
                    />
                  </div>
                  <div>
                    <label htmlFor="j-from" className={labelCls}>
                      5. Station – From
                    </label>
                    <input
                      id="j-from"
                      type="text"
                      value={draft.stationFrom}
                      onChange={(e) => updateField('stationFrom', e.target.value)}
                      placeholder="Enter From Station"
                      autoComplete="off"
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="j-to" className={labelCls}>
                      6. Station – To
                    </label>
                    <input
                      id="j-to"
                      type="text"
                      value={draft.stationTo}
                      onChange={(e) => updateField('stationTo', e.target.value)}
                      placeholder="Enter To Station"
                      autoComplete="off"
                      className={fieldCls}
                    />
                  </div>
                </div>

                {/* Optional Same-Day Return Leg */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ArrowLeftRight className="h-4 w-4 text-slate-600" aria-hidden="true" />
                      <span className="text-xs font-semibold text-slate-800">
                        Same-Day Return Journey Leg (Optional)
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={draft.hasReturnLeg}
                      onClick={handleToggleReturnLeg}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        draft.hasReturnLeg ? 'bg-[#0F2942]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                          draft.hasReturnLeg ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {draft.hasReturnLeg && (
                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                      <div className="col-span-2 sm:col-span-1">
                        <label htmlFor="j-ret-train" className={labelCls}>
                          Return Mode
                        </label>
                        <input
                          id="j-ret-train"
                          type="text"
                          value={draft.returnTrainNo}
                          onChange={(e) => updateField('returnTrainNo', e.target.value)}
                          placeholder="Enter Return Mode"
                          className={fieldCls}
                        />
                      </div>
                      <div>
                        <label htmlFor="j-ret-left" className={labelCls}>
                          Ret. Left
                        </label>
                        <input
                          id="j-ret-left"
                          type="time"
                          value={draft.returnTimeLeft}
                          onChange={(e) => updateField('returnTimeLeft', e.target.value)}
                          className={`${fieldCls} font-tabular`}
                        />
                      </div>
                      <div>
                        <label htmlFor="j-ret-arr" className={labelCls}>
                          Ret. Arrived
                        </label>
                        <input
                          id="j-ret-arr"
                          type="time"
                          value={draft.returnTimeArrived}
                          onChange={(e) => updateField('returnTimeArrived', e.target.value)}
                          className={`${fieldCls} font-tabular`}
                        />
                      </div>
                      <div>
                        <label htmlFor="j-ret-from" className={labelCls}>
                          Ret. From
                        </label>
                        <input
                          id="j-ret-from"
                          type="text"
                          value={draft.returnStationFrom}
                          onChange={(e) => updateField('returnStationFrom', e.target.value)}
                          placeholder="Return From"
                          className={fieldCls}
                        />
                      </div>
                      <div>
                        <label htmlFor="j-ret-to" className={labelCls}>
                          Ret. To
                        </label>
                        <input
                          id="j-ret-to"
                          type="text"
                          value={draft.returnStationTo}
                          onChange={(e) => updateField('returnStationTo', e.target.value)}
                          placeholder="Return To"
                          className={fieldCls}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Distance + Object of Journey */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="j-kms" className="text-xs font-semibold text-slate-700">
                        7. Distance in KMs
                      </label>
                      <button
                        type="button"
                        onClick={() => updateField('distanceKm', '> 8 KM')}
                        className="text-[11px] font-semibold text-[#0F2942] hover:underline"
                      >
                        &gt; 8 KM
                      </button>
                    </div>
                    <input
                      id="j-kms"
                      type="text"
                      inputMode="text"
                      value={draft.distanceKm}
                      onChange={(e) => updateField('distanceKm', e.target.value)}
                      placeholder="Enter Distance in KMs"
                      autoComplete="off"
                      className={fieldCls}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="j-object" className={labelCls}>
                      9. Object of Journey{' '}
                      <span className="font-normal text-slate-500">(यात्रा का उद्देश्य)</span>
                    </label>
                    <input
                      id="j-object"
                      type="text"
                      value={draft.objectOfJourney}
                      onChange={(e) => updateField('objectOfJourney', e.target.value)}
                      placeholder="Enter Object of Journey"
                      autoComplete="off"
                      className={fieldCls}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ==================== GROUP B: HEADQUARTERS ABSENCE & TA CALCULATION ==================== */}
            <div className="rounded-xl border border-teal-200/90 bg-teal-50/25 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-100 bg-teal-50/70 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-teal-800" aria-hidden="true" />
                  <h4 className="text-xs font-bold uppercase tracking-wide text-teal-950">
                    B. Headquarters Absence &amp; TA Calculation
                  </h4>
                </div>
                <span className="text-[11px] font-medium text-teal-800">
                  ≤ 6h: 0.3 · &gt; 6h–12h: 0.7 · &gt; 12h or Night Halt: 1.0
                </span>
              </div>

              <div className="p-4 space-y-4">
                {/* 4 HQ Date/Time Inputs */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label htmlFor="hq-dep-date" className={labelCls}>
                      HQ Departure Date
                    </label>
                    <input
                      id="hq-dep-date"
                      type="date"
                      value={draft.hqDepartureDate}
                      onChange={(e) => updateHqField('hqDepartureDate', e.target.value)}
                      className={`${fieldCls} font-tabular`}
                    />
                  </div>
                  <div>
                    <label htmlFor="hq-dep-time" className={labelCls}>
                      HQ Departure Time
                    </label>
                    <input
                      id="hq-dep-time"
                      type="time"
                      value={draft.hqDepartureTime}
                      onChange={(e) => updateHqField('hqDepartureTime', e.target.value)}
                      className={`${fieldCls} font-tabular`}
                    />
                  </div>
                  <div>
                    <label htmlFor="hq-ret-date" className={labelCls}>
                      HQ Return Date
                    </label>
                    <input
                      id="hq-ret-date"
                      type="date"
                      value={draft.hqReturnDate}
                      onChange={(e) => updateHqField('hqReturnDate', e.target.value)}
                      className={`${fieldCls} font-tabular`}
                    />
                  </div>
                  <div>
                    <label htmlFor="hq-ret-time" className={labelCls}>
                      HQ Return Time
                    </label>
                    <input
                      id="hq-ret-time"
                      type="time"
                      value={draft.hqReturnTime}
                      onChange={(e) => updateHqField('hqReturnTime', e.target.value)}
                      className={`${fieldCls} font-tabular`}
                    />
                  </div>
                </div>

                {/* Explicit Night Halt Selector (YES / NO) */}
                <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2">
                    <Moon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        Night Halt (Qualifying Night Halt = 1.0 unit)
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Crossing midnight does not auto-enable Night Halt. Choose YES only when a
                        qualifying night halt applies.
                      </p>
                    </div>
                  </div>
                  <div
                    role="group"
                    aria-label="Night Halt"
                    className="inline-flex shrink-0 rounded-lg border border-slate-300 bg-slate-100 p-0.5 self-start sm:self-center"
                  >
                    <button
                      type="button"
                      onClick={() => updateHqField('nightHalt', false)}
                      aria-pressed={!draft.nightHalt}
                      className={`min-h-[34px] rounded-md px-3.5 text-xs font-bold transition ${
                        !draft.nightHalt
                          ? 'bg-[#0F2942] text-white shadow-xs'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      NO
                    </button>
                    <button
                      type="button"
                      onClick={() => updateHqField('nightHalt', true)}
                      aria-pressed={draft.nightHalt}
                      className={`min-h-[34px] rounded-md px-3.5 text-xs font-bold transition ${
                        draft.nightHalt
                          ? 'bg-indigo-700 text-white shadow-xs'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      YES
                    </button>
                  </div>
                </div>

                {/* Validation Errors & Multi-Day Flag */}
                {hqCalc.status === 'invalid' && hqCalc.validationMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                    <span className="font-semibold">{hqCalc.validationMessage}</span>
                  </div>
                )}

                {hqCalc.multiDayWarning && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <span>{hqCalc.multiDayWarning}</span>
                  </div>
                )}

                {hqCalc.status === 'incomplete' &&
                  hqCalc.validationMessage &&
                  draft.daysNightsMode === 'AUTO' && (
                    <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[11px] text-slate-600">
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                      <span>{hqCalc.validationMessage}</span>
                    </div>
                  )}

                {/* Live Calculated Summary Card */}
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
                    <div>
                      <div className="text-[11px] text-slate-500">Departure Date &amp; Time</div>
                      <div className="font-tabular font-semibold text-slate-800">
                        {hqCalc.departureDisplay}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Return Date &amp; Time</div>
                      <div className="font-tabular font-semibold text-slate-800">
                        {hqCalc.returnDisplay}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Total Absence Duration</div>
                      <div className="font-tabular font-bold text-[#0F2942]">
                        {hqCalc.durationLabel}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Night Halt Status</div>
                      <div
                        className={`font-semibold ${
                          draft.nightHalt ? 'text-indigo-700' : 'text-slate-700'
                        }`}
                      >
                        {draft.nightHalt ? 'YES (Night Halt Rule Applied)' : 'NO'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Applicable TA Slab</div>
                      <div className="font-semibold text-teal-800">{hqCalc.slabLabel}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Auto-Calculated Unit</div>
                      <div className="font-tabular font-bold text-teal-900">
                        {hqCalc.calculatedUnit ? `${hqCalc.calculatedUnit} DAY` : '—'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Days / Nights (AUTO / MANUAL) + Rate */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                  <div className="sm:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <label htmlFor="j-days" className="text-xs font-semibold text-slate-700">
                          8. Days / Nights
                        </label>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                            draft.daysNightsMode === 'AUTO'
                              ? 'bg-teal-100 text-teal-900'
                              : 'bg-amber-100 text-amber-950'
                          }`}
                        >
                          {draft.daysNightsMode === 'AUTO'
                            ? 'AUTO CALCULATED'
                            : 'MANUALLY ENTERED'}
                        </span>
                      </div>

                      {/* AUTO / MANUAL Mode Toggle */}
                      <div
                        role="group"
                        aria-label="Days and Nights Calculation Mode"
                        className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => handleModeChange('AUTO')}
                          aria-pressed={draft.daysNightsMode === 'AUTO'}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                            draft.daysNightsMode === 'AUTO'
                              ? 'bg-teal-700 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          AUTO
                        </button>
                        <button
                          type="button"
                          onClick={() => handleModeChange('MANUAL')}
                          aria-pressed={draft.daysNightsMode === 'MANUAL'}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                            draft.daysNightsMode === 'MANUAL'
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          MANUAL
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id="j-days"
                        type="text"
                        inputMode="decimal"
                        value={draft.daysNights}
                        onChange={(e) => handleManualDaysInput(e.target.value)}
                        placeholder={
                          draft.daysNightsMode === 'AUTO'
                            ? 'Auto-calculated (or type to override)'
                            : 'Enter Days / Nights (e.g. 0.3, 0.7, 1.0)'
                        }
                        autoComplete="off"
                        className={`${fieldCls} font-tabular flex-1 min-w-[140px] ${
                          draft.daysNightsMode === 'AUTO' ? 'bg-teal-50/50 border-teal-300' : ''
                        }`}
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        {DAYS_NIGHTS_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handlePresetDaysClick(preset)}
                            title={`Manually set ${preset}`}
                            className={`min-h-[38px] rounded-lg px-2.5 text-xs font-bold font-tabular border transition ${
                              draft.daysNights === preset && draft.daysNightsMode === 'MANUAL'
                                ? 'border-amber-600 bg-amber-600 text-white'
                                : draft.daysNights === preset
                                ? 'border-[#0F2942] bg-[#0F2942] text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-4">
                    <label htmlFor="j-rate" className={labelCls}>
                      10. Rate (Rs.){' '}
                      <span className="font-normal text-slate-500">(Editable)</span>
                    </label>
                    <input
                      id="j-rate"
                      type="text"
                      inputMode="decimal"
                      value={draft.rate}
                      onChange={(e) => updateField('rate', e.target.value.replace(/[^0-9.]/g, ''))}
                      placeholder="Enter Rate"
                      autoComplete="off"
                      className={`${fieldCls} font-tabular`}
                    />
                  </div>
                </div>
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Live Automatic Calculation Preview */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="text-xs text-slate-600">
                Automatic Amount:{' '}
                <span className="font-tabular font-semibold text-slate-900">
                  {liveCalc.daysFormatted || '0.0'} × ₹{draft.rate || '0'}
                </span>
              </div>
              <div className="font-tabular text-base font-bold text-[#0F2942]">
                ₹{formatIndianCurrency(liveCalc.amountPaise)}
                <span className="ml-2 text-xs font-normal text-slate-500">
                  ({liveCalc.rupees} Rs. {String(liveCalc.paise).padStart(2, '0')} P.)
                </span>
              </div>
            </div>
          </div>

          {/* Sticky Footer Actions */}
          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            {!editingEntry && (
              <button
                type="button"
                onClick={(e) => handleSubmit(e, true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#0F2942] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F2942] hover:bg-slate-50 transition"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Save &amp; Add Another
              </button>
            )}
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-[#0F2942] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#163a5c] active:scale-[0.99] transition"
            >
              {editingEntry ? 'Update Journey' : 'Save Journey'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
