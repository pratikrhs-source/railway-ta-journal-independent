import React, {useRef} from 'react';
import {CalendarDays, CalendarPlus} from 'lucide-react';
import {EmployeeDetails} from '../types/journal';
import {formatDateIndian, getActiveLeaveLines} from '../utils/taCalculator';

interface LeaveDetailsSectionProps {
  employee: EmployeeDetails;
  onChange: <K extends keyof EmployeeDetails>(field: K, value: EmployeeDetails[K]) => void;
}

const inputBase =
  'w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E5A6D] focus:outline-none focus:ring-2 focus:ring-[#0E5A6D]/15 transition';

const labelBase = 'block text-xs font-semibold text-slate-700 mb-1.5';

interface DateAppenderProps {
  ariaLabel: string;
  onAppend: (formattedDate: string) => void;
}

/**
 * Compact touch-friendly date picker button that appends a chosen DD/MM/YYYY date
 * into any leave category input without restricting manual ranges or multiple dates.
 */
const DateAppenderButton: React.FC<DateAppenderProps> = ({ariaLabel, onAppend}) => {
  const pickerRef = useRef<HTMLInputElement | null>(null);

  const openPicker = () => {
    const input = pickerRef.current;
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
        return;
      } catch {
        // Fallback to focus/click on browsers without showPicker support
      }
    }
    input.focus();
    input.click();
  };

  return (
    <div className="relative shrink-0">
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          if (e.target.value) {
            onAppend(formatDateIndian(e.target.value));
            e.target.value = '';
          }
        }}
        className="sr-only"
      />
      <button
        type="button"
        onClick={openPicker}
        aria-label={ariaLabel}
        title="Pick and add date"
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/80 px-3 text-xs font-semibold text-teal-800 hover:bg-teal-100 active:scale-[0.98] transition whitespace-nowrap"
      >
        <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Add Date</span>
      </button>
    </div>
  );
};

export const LeaveDetailsSection: React.FC<LeaveDetailsSectionProps> = ({
  employee,
  onChange,
}) => {
  const appendDateToField = (
    field: 'leaveCL' | 'leaveLAP' | 'leaveSpecialDates' | 'leaveRest' | 'leaveNH',
    formattedDate: string
  ) => {
    const current = employee[field].trim();
    const next = current ? `${current}, ${formattedDate}` : formattedDate;
    onChange(field, next);
  };

  const activeLines = getActiveLeaveLines(employee);

  return (
    <section
      id="leave-details"
      aria-labelledby="leave-details-heading"
      className="rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden"
    >
      {/* Distinct Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-teal-50/90 via-white to-white px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 id="leave-details-heading" className="text-base font-bold text-slate-900">
              Leave Details <span className="text-xs font-medium text-teal-800">(अवकाश विवरण)</span>
            </h2>
            <p className="text-xs text-slate-500">
              Optional · Leave blank any unused category — empty categories are omitted from the PDF.
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {activeLines.length === 0
            ? 'No leave lines added'
            : `${activeLines.length} ${activeLines.length === 1 ? 'line' : 'lines'} will print in PDF`}
        </span>
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        {/* Leave Categories: C.L., LAP, Special Leave */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* 1. C.L. – Casual Leave */}
          <div>
            <label htmlFor="leave-cl" className={labelBase}>
              1. C.L. – Casual Leave
            </label>
            <div className="flex items-center gap-2">
              <input
                id="leave-cl"
                type="text"
                value={employee.leaveCL}
                onChange={(e) => onChange('leaveCL', e.target.value)}
                placeholder="Enter C.L. date(s) or date range"
                autoComplete="off"
                className={inputBase}
              />
              <DateAppenderButton
                ariaLabel="Add C.L. date"
                onAppend={(d) => appendDateToField('leaveCL', d)}
              />
            </div>
          </div>

          {/* 2. LAP – Leave on Average Pay */}
          <div>
            <label htmlFor="leave-lap" className={labelBase}>
              2. LAP – Leave on Average Pay
            </label>
            <div className="flex items-center gap-2">
              <input
                id="leave-lap"
                type="text"
                value={employee.leaveLAP}
                onChange={(e) => onChange('leaveLAP', e.target.value)}
                placeholder="Enter LAP date(s) or date range"
                autoComplete="off"
                className={inputBase}
              />
              <DateAppenderButton
                ariaLabel="Add LAP date"
                onAppend={(d) => appendDateToField('leaveLAP', d)}
              />
            </div>
          </div>

          {/* 3. SPECIAL LEAVE (Editable Leave Name + Dates) */}
          <div className="md:col-span-2">
            <label className={labelBase}>
              3. SPECIAL LEAVE <span className="font-normal text-slate-500">(Editable leave type &amp; dates)</span>
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
              <div className="sm:col-span-2">
                <input
                  id="leave-special-name"
                  type="text"
                  aria-label="Special Leave Type Name"
                  value={employee.leaveSpecialName}
                  onChange={(e) => onChange('leaveSpecialName', e.target.value)}
                  placeholder="Enter Special Leave Type"
                  autoComplete="off"
                  className={inputBase}
                />
              </div>
              <div className="sm:col-span-3 flex items-center gap-2">
                <input
                  id="leave-special-dates"
                  type="text"
                  aria-label="Special Leave Dates"
                  value={employee.leaveSpecialDates}
                  onChange={(e) => onChange('leaveSpecialDates', e.target.value)}
                  placeholder="Enter Special Leave date(s) or date range"
                  autoComplete="off"
                  className={inputBase}
                />
                <DateAppenderButton
                  ariaLabel="Add Special Leave date"
                  onAppend={(d) => appendDateToField('leaveSpecialDates', d)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Separate Rows Below Leave Entries: 4. REST and 5. N.H. */}
        <div className="border-t border-slate-100 pt-4 space-y-4">
          {/* 4. REST */}
          <div>
            <label htmlFor="leave-rest" className={labelBase}>
              4. REST <span className="font-normal text-slate-500">(Printed on a separate line below leaves)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="leave-rest"
                type="text"
                value={employee.leaveRest}
                onChange={(e) => onChange('leaveRest', e.target.value)}
                placeholder="Enter REST date(s)"
                autoComplete="off"
                className={inputBase}
              />
              <DateAppenderButton
                ariaLabel="Add REST date"
                onAppend={(d) => appendDateToField('leaveRest', d)}
              />
            </div>
          </div>

          {/* 5. N.H. – National Holiday */}
          <div>
            <label htmlFor="leave-nh" className={labelBase}>
              5. N.H. – National Holiday <span className="font-normal text-slate-500">(Printed on a separate line)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="leave-nh"
                type="text"
                value={employee.leaveNH}
                onChange={(e) => onChange('leaveNH', e.target.value)}
                placeholder="Enter National Holiday date(s)"
                autoComplete="off"
                className={inputBase}
              />
              <DateAppenderButton
                ariaLabel="Add National Holiday date"
                onAppend={(d) => appendDateToField('leaveNH', d)}
              />
            </div>
          </div>
        </div>

        {/* Quiet live summary of PDF leave lines when any are active */}
        {activeLines.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs text-slate-700">
            <div className="font-semibold text-slate-900 mb-1.5">
              PDF Leave Lines Preview (Only non-empty lines are printed):
            </div>
            <div className="space-y-1 font-tabular">
              {activeLines.map((line, idx) => (
                <div key={idx} className="flex gap-2">
                  <span className="min-w-[110px] font-semibold text-slate-900">{line.label}</span>
                  <span>:</span>
                  <span className="text-slate-700">{line.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
